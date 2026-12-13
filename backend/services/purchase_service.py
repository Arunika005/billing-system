"""Purchase order recording with atomic inventory stock increments."""

from __future__ import annotations

import sqlite3
from typing import Any

from backend.config import ALLOWED_GST_RATES, PURCHASE_PAYMENT_STATUSES
from backend.db.connection import enqueue_outbox, new_sync_uuid, transaction, utc_now_iso
from backend.errors import NotFoundError, ValidationError
from backend.services.inventory_service import InventoryService


class PurchaseService:
    """Handles supplier purchases and automatic stock replenishment."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def _next_purchase_no(self, purchase_date: str) -> str:
        compact_date = purchase_date.replace("-", "")
        prefix = f"PO-{compact_date}-"
        row = self.conn.execute(
            "SELECT COUNT(*) AS cnt FROM purchases WHERE purchase_no LIKE ?",
            (f"{prefix}%",),
        ).fetchone()
        seq = int(row["cnt"] or 0) + 1
        return f"{prefix}{seq:04d}"

    def list_purchases(
        self,
        *,
        supplier_id: int | None = None,
        date_from: str | None = None,
        date_to: str | None = None,
    ) -> list[dict[str, Any]]:
        """List purchase orders filtered by supplier and date range."""
        clauses: list[str] = ["1=1"]
        params: list[Any] = []
        if supplier_id is not None:
            clauses.append("pu.supplier_id = ?")
            params.append(supplier_id)
        if date_from:
            clauses.append("pu.purchase_date >= ?")
            params.append(date_from)
        if date_to:
            clauses.append("pu.purchase_date <= ?")
            params.append(date_to)

        rows = self.conn.execute(
            f"""
            SELECT pu.*, s.name AS supplier_name
            FROM purchases pu
            JOIN suppliers s ON s.id = pu.supplier_id
            WHERE {" AND ".join(clauses)}
            ORDER BY pu.purchase_date DESC, pu.id DESC
            """,
            params,
        ).fetchall()
        return [dict(row) for row in rows]

    def get_purchase(self, purchase_id: int) -> dict[str, Any]:
        """Return a purchase header along with all line items."""
        row = self.conn.execute(
            """
            SELECT pu.*, s.name AS supplier_name
            FROM purchases pu
            JOIN suppliers s ON s.id = pu.supplier_id
            WHERE pu.id = ?
            """,
            (purchase_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Purchase {purchase_id} not found.")

        items = self.conn.execute(
            """
            SELECT pi.*, p.name AS product_name, p.sku, p.unit
            FROM purchase_items pi
            JOIN products p ON p.id = pi.product_id
            WHERE pi.purchase_id = ?
            ORDER BY pi.id ASC
            """,
            (purchase_id,),
        ).fetchall()
        purchase = dict(row)
        purchase["items"] = [dict(item) for item in items]
        return purchase

    def create_purchase(self, data: dict[str, Any]) -> dict[str, Any]:
        """Record a multi-item purchase and atomically increment stock for every item."""
        supplier_id = int(data.get("supplier_id", 0))
        supplier = self.conn.execute(
            "SELECT id, name FROM suppliers WHERE id = ?", (supplier_id,)
        ).fetchone()
        if supplier is None:
            raise ValidationError(f"Supplier {supplier_id} does not exist.")

        purchase_date = str(data.get("purchase_date") or "").strip()
        if len(purchase_date) != 10:
            raise ValidationError("Valid purchase_date (YYYY-MM-DD) is required.")

        payment_status = str(data.get("payment_status", "PAID")).upper()
        if payment_status not in PURCHASE_PAYMENT_STATUSES:
            raise ValidationError(f"Payment status must be one of {PURCHASE_PAYMENT_STATUSES}.")

        raw_items = data.get("items") or []
        if not isinstance(raw_items, list) or len(raw_items) == 0:
            raise ValidationError("Purchase must contain at least one product line item.")

        prepared_items: list[dict[str, Any]] = []
        subtotal = 0.0
        tax_amount = 0.0

        for item in raw_items:
            product_id = int(item.get("product_id", 0))
            qty = int(item.get("quantity", 0))
            unit_cost = float(item.get("unit_cost", -1))
            gst_rate = float(item.get("gst_rate", 0))

            if qty <= 0:
                raise ValidationError("Each purchase line item quantity must be greater than 0.")
            if unit_cost < 0:
                raise ValidationError("Unit cost cannot be negative.")
            if gst_rate not in ALLOWED_GST_RATES:
                raise ValidationError(f"GST rate must be one of {ALLOWED_GST_RATES}.")

            line_base = round(qty * unit_cost, 2)
            line_tax = round(line_base * (gst_rate / 100.0), 2)
            line_total = round(line_base + line_tax, 2)
            subtotal = round(subtotal + line_base, 2)
            tax_amount = round(tax_amount + line_tax, 2)
            prepared_items.append(
                {
                    "product_id": product_id,
                    "quantity": qty,
                    "unit_cost": round(unit_cost, 2),
                    "gst_rate": gst_rate,
                    "line_total": line_total,
                }
            )

        total_amount = round(subtotal + tax_amount, 2)
        purchase_no = self._next_purchase_no(purchase_date)
        sync_uuid = new_sync_uuid()
        now = utc_now_iso()
        supplier_invoice_no = str(data.get("supplier_invoice_no") or "").strip() or None
        notes = str(data.get("notes") or "").strip() or None

        with transaction(self.conn) as conn:
            cur = conn.execute(
                """
                INSERT INTO purchases (
                    sync_uuid, purchase_no, supplier_id, supplier_invoice_no,
                    purchase_date, subtotal, tax_amount, total_amount,
                    payment_status, notes, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    sync_uuid,
                    purchase_no,
                    supplier_id,
                    supplier_invoice_no,
                    purchase_date,
                    subtotal,
                    tax_amount,
                    total_amount,
                    payment_status,
                    notes,
                    now,
                ),
            )
            purchase_id = int(cur.lastrowid)
            inv_svc = InventoryService(conn)

            for line in prepared_items:
                conn.execute(
                    """
                    INSERT INTO purchase_items (
                        purchase_id, product_id, quantity, unit_cost, gst_rate, line_total
                    )
                    VALUES (?, ?, ?, ?, ?, ?)
                    """,
                    (
                        purchase_id,
                        line["product_id"],
                        line["quantity"],
                        line["unit_cost"],
                        line["gst_rate"],
                        line["line_total"],
                    ),
                )
                conn.execute(
                    "UPDATE products SET cost_price = ?, updated_at = ? WHERE id = ?",
                    (line["unit_cost"], now, line["product_id"]),
                )
                inv_svc.adjust_stock(
                    line["product_id"],
                    line["quantity"],
                    f"Purchase {purchase_no}",
                    movement_type="PURCHASE",
                    reference_type="PURCHASE",
                    reference_id=purchase_id,
                    conn=conn,
                )

            created = self.get_purchase(purchase_id)
            enqueue_outbox(
                conn,
                entity_type="purchases",
                entity_uuid=sync_uuid,
                operation="APPEND",
                payload=created,
            )
            return created
