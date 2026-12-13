"""TDD tests for ReportService: daily sales, payments, purchases, history, low-stock, CSV."""

from __future__ import annotations

import pytest
from backend.db.connection import new_sync_uuid
from backend.errors import ValidationError
from backend.services.product_service import ProductService
from backend.services.purchase_service import PurchaseService
from backend.services.report_service import ReportService
from backend.services.supplier_service import SupplierService


def test_reports_aggregate_sales_payments_purchases_and_low_stock(db_conn) -> None:
    prod_svc = ProductService(db_conn)
    sup_svc = SupplierService(db_conn)
    pur_svc = PurchaseService(db_conn)
    rep_svc = ReportService(db_conn)

    p_low = prod_svc.create_product(
        {
            "sku": "SKU-REP-1",
            "name": "Tea Powder 250g",
            "category_id": 1,
            "unit": "pack",
            "cost_price": 80.0,
            "selling_price": 100.0,
            "gst_rate": 5.0,
            "stock_qty": 3,
            "reorder_level": 10,
        }
    )
    sup = sup_svc.create_supplier({"name": "Kochi Supply", "phone": "9898989898"})
    pur_svc.create_purchase(
        {
            "supplier_id": sup["id"],
            "purchase_date": "2026-12-12",
            "payment_status": "PAID",
            "items": [
                {"product_id": p_low["id"], "quantity": 2, "unit_cost": 80.0, "gst_rate": 5.0}
            ],
        }
    )

    db_conn.execute(
        """
        INSERT INTO customers (sync_uuid, name, phone, credit_balance, created_at, updated_at)
        VALUES (?, 'Ramesh Nair', '9111111111', 210.0, '2026-12-12T09:00:00', '2026-12-12T09:00:00')
        """,
        (new_sync_uuid(),),
    )
    for inv, mode, total in [
        ("INV-1", "CASH", 300.0),
        ("INV-2", "DEBIT", 500.0),
        ("INV-3", "CREDIT", 210.0),
    ]:
        db_conn.execute(
            """
            INSERT INTO sales (
                sync_uuid, invoice_no, customer_id, payment_mode, subtotal,
                tax_amount, total_amount, paid_amount, credit_amount, created_at
            )
            VALUES (?, ?, ?, ?, ?, 0.0, ?, ?, ?, '2026-12-12T10:00:00')
            """,
            (
                new_sync_uuid(),
                inv,
                1 if mode == "CREDIT" else None,
                mode,
                total,
                total,
                0.0 if mode == "CREDIT" else total,
                total if mode == "CREDIT" else 0.0,
            ),
        )
    db_conn.execute(
        """
        INSERT INTO customer_payments (
            sync_uuid, customer_id, amount, payment_mode, notes, created_at
        )
        VALUES (?, 1, 100.0, 'CASH', 'Partial payment', '2026-12-12T11:00:00')
        """,
        (new_sync_uuid(),),
    )
    db_conn.commit()

    sales_report = rep_svc.get_daily_sales_report("2026-12-12", "2026-12-12")
    assert sales_report["totals"]["bill_count"] == 3
    assert sales_report["totals"]["total_sales"] == 1010.0

    pay_summary = rep_svc.get_payment_summary("2026-12-12", "2026-12-12")
    totals_by_mode = {row["payment_mode"]: row["total_amount"] for row in pay_summary["items"]}
    assert totals_by_mode == {"CASH": 300.0, "DEBIT": 500.0, "CREDIT": 210.0}

    tx_all = rep_svc.get_transaction_history(date_from="2026-12-12", date_to="2026-12-12")
    assert len(tx_all) == 5
    tx_payments = rep_svc.get_transaction_history(tx_type="PAYMENT", search="Ramesh")
    assert len(tx_payments) == 1

    low_report = rep_svc.get_low_stock_report()
    assert len(low_report["items"]) == 1
    assert low_report["items"][0]["stock_qty"] == 5

    for export_type in ("daily-sales", "payment-summary", "purchases", "transactions", "low-stock"):
        csv_text = rep_svc.export_report_csv(export_type, "2026-12-12", "2026-12-12")
        assert len(csv_text.strip().splitlines()) >= 2

    with pytest.raises(ValidationError):
        rep_svc.export_report_csv("unknown-report")
