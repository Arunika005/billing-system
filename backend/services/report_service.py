"""Reporting queries for daily sales, payment breakdown, purchases, history, and low stock."""

from __future__ import annotations

import csv
import io
import sqlite3
from typing import Any

from backend.errors import ValidationError


def _date_clause(
    column_expr: str, date_from: str | None, date_to: str | None
) -> tuple[str, list[Any]]:
    clauses: list[str] = ["1=1"]
    params: list[Any] = []
    if date_from:
        clauses.append(f"{column_expr} >= ?")
        params.append(date_from)
    if date_to:
        clauses.append(f"{column_expr} <= ?")
        params.append(date_to)
    return " AND ".join(clauses), params


class ReportService:
    """Aggregates sales, cash/debit/credit summaries, purchases, and low-stock reports."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def get_daily_sales_report(
        self, date_from: str | None = None, date_to: str | None = None
    ) -> dict[str, Any]:
        """Aggregate daily sales totals, GST, and bill counts."""
        where_sql, params = _date_clause("substr(created_at, 1, 10)", date_from, date_to)
        rows = self.conn.execute(
            f"""
            SELECT
                substr(created_at, 1, 10) AS sale_date,
                COUNT(*) AS bill_count,
                ROUND(COALESCE(SUM(subtotal), 0), 2) AS subtotal,
                ROUND(COALESCE(SUM(tax_amount), 0), 2) AS tax_amount,
                ROUND(COALESCE(SUM(total_amount), 0), 2) AS total_sales
            FROM sales
            WHERE {where_sql}
            GROUP BY substr(created_at, 1, 10)
            ORDER BY sale_date DESC
            """,
            params,
        ).fetchall()

        items = [dict(row) for row in rows]
        totals = {
            "bill_count": sum(int(r["bill_count"]) for r in items),
            "subtotal": round(sum(float(r["subtotal"]) for r in items), 2),
            "tax_amount": round(sum(float(r["tax_amount"]) for r in items), 2),
            "total_sales": round(sum(float(r["total_sales"]) for r in items), 2),
        }
        return {"items": items, "totals": totals}

    def get_payment_summary(
        self, date_from: str | None = None, date_to: str | None = None
    ) -> dict[str, Any]:
        """Summarize sales collections grouped across CASH, DEBIT, and CREDIT."""
        where_sql, params = _date_clause("substr(created_at, 1, 10)", date_from, date_to)
        rows = self.conn.execute(
            f"""
            SELECT
                payment_mode,
                COUNT(*) AS bill_count,
                ROUND(COALESCE(SUM(total_amount), 0), 2) AS total_amount
            FROM sales
            WHERE {where_sql}
            GROUP BY payment_mode
            ORDER BY total_amount DESC
            """,
            params,
        ).fetchall()

        items = [dict(row) for row in rows]
        grand_total = round(sum(float(r["total_amount"]) for r in items), 2)
        return {"items": items, "grand_total": grand_total}

    def get_purchase_report(
        self,
        date_from: str | None = None,
        date_to: str | None = None,
        supplier_id: int | None = None,
    ) -> dict[str, Any]:
        """Aggregate purchase order spend and taxes by purchase date."""
        where_sql, params = _date_clause("purchase_date", date_from, date_to)
        if supplier_id is not None:
            where_sql = f"{where_sql} AND supplier_id = ?"
            params.append(supplier_id)

        rows = self.conn.execute(
            f"""
            SELECT
                purchase_date,
                COUNT(*) AS order_count,
                ROUND(COALESCE(SUM(subtotal), 0), 2) AS subtotal,
                ROUND(COALESCE(SUM(tax_amount), 0), 2) AS tax_amount,
                ROUND(COALESCE(SUM(total_amount), 0), 2) AS total_spend
            FROM purchases
            WHERE {where_sql}
            GROUP BY purchase_date
            ORDER BY purchase_date DESC
            """,
            params,
        ).fetchall()

        items = [dict(row) for row in rows]
        totals = {
            "order_count": sum(int(r["order_count"]) for r in items),
            "tax_amount": round(sum(float(r["tax_amount"]) for r in items), 2),
            "total_spend": round(sum(float(r["total_spend"]) for r in items), 2),
        }
        return {"items": items, "totals": totals}

    def get_transaction_history(
        self,
        *,
        tx_type: str | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
        search: str | None = None,
    ) -> list[dict[str, Any]]:
        """Build a unified chronological history of sales, purchases, and customer payments."""
        sale_where, sale_params = _date_clause("substr(sa.created_at, 1, 10)", date_from, date_to)
        pur_where, pur_params = _date_clause("pu.purchase_date", date_from, date_to)
        pay_where, pay_params = _date_clause("substr(cp.created_at, 1, 10)", date_from, date_to)

        sql = f"""
            SELECT * FROM (
                SELECT
                    'SALE' AS tx_type,
                    sa.invoice_no AS reference_no,
                    COALESCE(cu.name, 'Walk-in Customer') AS party_name,
                    sa.payment_mode AS payment_mode,
                    sa.total_amount AS amount,
                    sa.created_at AS created_at
                FROM sales sa
                LEFT JOIN customers cu ON cu.id = sa.customer_id
                WHERE {sale_where}

                UNION ALL

                SELECT
                    'PURCHASE' AS tx_type,
                    pu.purchase_no AS reference_no,
                    sup.name AS party_name,
                    pu.payment_status AS payment_mode,
                    pu.total_amount AS amount,
                    pu.purchase_date || 'T00:00:00' AS created_at
                FROM purchases pu
                JOIN suppliers sup ON sup.id = pu.supplier_id
                WHERE {pur_where}

                UNION ALL

                SELECT
                    'PAYMENT' AS tx_type,
                    'PAY-' || cp.id AS reference_no,
                    cu.name AS party_name,
                    cp.payment_mode AS payment_mode,
                    cp.amount AS amount,
                    cp.created_at AS created_at
                FROM customer_payments cp
                JOIN customers cu ON cu.id = cp.customer_id
                WHERE {pay_where}
            ) combined
        """
        outer_clauses: list[str] = ["1=1"]
        outer_params: list[Any] = [*sale_params, *pur_params, *pay_params]

        if tx_type and tx_type.upper() != "ALL":
            outer_clauses.append("tx_type = ?")
            outer_params.append(tx_type.upper())
        if search:
            term = f"%{search.strip()}%"
            outer_clauses.append("(reference_no LIKE ? OR party_name LIKE ?)")
            outer_params.extend([term, term])

        rows = self.conn.execute(
            f"{sql} WHERE {' AND '.join(outer_clauses)} ORDER BY created_at DESC LIMIT 200",
            outer_params,
        ).fetchall()
        return [dict(row) for row in rows]

    def get_low_stock_report(self) -> dict[str, Any]:
        """Report low-stock and out-of-stock SKUs with suggested reorder quantities."""
        rows = self.conn.execute(
            """
            SELECT
                p.id, p.sku, p.name, c.name AS category_name, p.unit,
                p.stock_qty, p.reorder_level, p.cost_price
            FROM products p
            JOIN categories c ON c.id = p.category_id
            WHERE p.is_active = 1 AND p.stock_qty <= p.reorder_level
            ORDER BY p.stock_qty ASC, p.name ASC
            """
        ).fetchall()

        items: list[dict[str, Any]] = []
        total_estimated_cost = 0.0
        for row in rows:
            target_stock = max(int(row["reorder_level"]) * 2, 10)
            suggested = max(1, target_stock - int(row["stock_qty"]))
            est_cost = round(suggested * float(row["cost_price"]), 2)
            total_estimated_cost = round(total_estimated_cost + est_cost, 2)
            items.append(
                {
                    "id": int(row["id"]),
                    "sku": row["sku"],
                    "name": row["name"],
                    "category_name": row["category_name"],
                    "unit": row["unit"],
                    "stock_qty": int(row["stock_qty"]),
                    "reorder_level": int(row["reorder_level"]),
                    "suggested_order_qty": suggested,
                    "estimated_cost": est_cost,
                }
            )
        return {"items": items, "total_estimated_cost": total_estimated_cost}

    def export_report_csv(
        self, report_type: str, date_from: str | None = None, date_to: str | None = None
    ) -> str:
        """Render the requested report as RFC-4180 CSV text."""
        buf = io.StringIO()
        writer = csv.writer(buf)

        if report_type == "daily-sales":
            rows = self.get_daily_sales_report(date_from, date_to)["items"]
            writer.writerow(["Date", "Bills", "Subtotal", "GST", "Total Sales"])
            for r in rows:
                writer.writerow([
                    r["sale_date"],
                    r["bill_count"],
                    r["subtotal"],
                    r["tax_amount"],
                    r["total_sales"],
                ])
        elif report_type == "payment-summary":
            rows = self.get_payment_summary(date_from, date_to)["items"]
            writer.writerow(["Payment Mode", "Transactions", "Total Amount"])
            for r in rows:
                writer.writerow([r["payment_mode"], r["bill_count"], r["total_amount"]])
        elif report_type == "purchases":
            rows = self.get_purchase_report(date_from, date_to)["items"]
            writer.writerow(["Date", "Orders", "Subtotal", "GST", "Total Spend"])
            for r in rows:
                writer.writerow([
                    r["purchase_date"],
                    r["order_count"],
                    r["subtotal"],
                    r["tax_amount"],
                    r["total_spend"],
                ])
        elif report_type == "transactions":
            rows = self.get_transaction_history(date_from=date_from, date_to=date_to)
            writer.writerow(["Type", "Reference", "Party", "Mode", "Amount", "Timestamp"])
            for r in rows:
                writer.writerow([
                    r["tx_type"],
                    r["reference_no"],
                    r["party_name"],
                    r["payment_mode"],
                    r["amount"],
                    r["created_at"],
                ])
        elif report_type == "low-stock":
            rows = self.get_low_stock_report()["items"]
            writer.writerow([
                "SKU",
                "Product",
                "Category",
                "Stock",
                "Reorder Level",
                "Suggested Order",
                "Est Cost",
            ])
            for r in rows:
                writer.writerow(
                    [
                        r["sku"],
                        r["name"],
                        r["category_name"],
                        r["stock_qty"],
                        r["reorder_level"],
                        r["suggested_order_qty"],
                        r["estimated_cost"],
                    ]
                )
        else:
            raise ValidationError(f"Unknown report export type: {report_type}")

        return buf.getvalue()
