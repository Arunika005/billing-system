"""TDD tests for BillingService and /api/billing/* routes."""

from __future__ import annotations

import pytest
from backend.errors import InsufficientStockError, NotFoundError, ValidationError
from backend.services.billing_service import BillingService
from backend.services.customer_service import CustomerService
from backend.services.inventory_service import InventoryService
from backend.services.product_service import ProductService


def _seed_two_products(db_conn):
    prod_svc = ProductService(db_conn)
    p1 = prod_svc.create_product(
        {
            "sku": "SKU-BILL-1",
            "barcode": "890000000001",
            "name": "Matta Rice 5kg",
            "category_id": 1,
            "unit": "pack",
            "cost_price": 250.0,
            "selling_price": 300.0,
            "gst_rate": 5.0,
            "stock_qty": 10,
            "reorder_level": 3,
        }
    )
    p2 = prod_svc.create_product(
        {
            "sku": "SKU-BILL-2",
            "barcode": "890000000002",
            "name": "Coconut Oil 1L",
            "category_id": 1,
            "unit": "ltr",
            "cost_price": 180.0,
            "selling_price": 200.0,
            "gst_rate": 5.0,
            "stock_qty": 3,
            "reorder_level": 2,
        }
    )
    return p1, p2


def test_cash_sale_deducts_stock_and_logs_outbox(db_conn) -> None:
    p1, p2 = _seed_two_products(db_conn)
    billing = BillingService(db_conn)

    sale = billing.create_sale(
        {
            "payment_mode": "CASH",
            "items": [
                {"product_id": p1["id"], "quantity": 2},
                {"product_id": p2["id"], "quantity": 1},
            ],
        }
    )

    assert sale["invoice_no"].startswith("INV-")
    assert sale["payment_mode"] == "CASH"
    assert sale["subtotal"] == 800.0
    assert sale["tax_amount"] == 40.0
    assert sale["total_amount"] == 840.0
    assert sale["paid_amount"] == 840.0
    assert sale["credit_amount"] == 0.0
    assert len(sale["items"]) == 2

    prod_svc = ProductService(db_conn)
    assert prod_svc.get_product(p1["id"])["stock_qty"] == 8
    assert prod_svc.get_product(p2["id"])["stock_qty"] == 2

    movements = InventoryService(db_conn).list_stock_movements(movement_type="SALE")
    assert len(movements) == 2

    outbox = db_conn.execute(
        "SELECT entity_type, operation FROM sync_outbox WHERE entity_uuid = ?",
        (sale["sync_uuid"],),
    ).fetchall()
    assert [(r["entity_type"], r["operation"]) for r in outbox] == [("sales", "APPEND")]


def test_credit_sale_requires_customer_and_updates_credit_balance(db_conn) -> None:
    p1, _ = _seed_two_products(db_conn)
    cust_svc = CustomerService(db_conn)
    customer = cust_svc.create_customer({"name": "Ramesh Nair", "phone": "9847001122"})
    billing = BillingService(db_conn)

    with pytest.raises(ValidationError):
        billing.create_sale(
            {"payment_mode": "CREDIT", "items": [{"product_id": p1["id"], "quantity": 1}]}
        )

    sale = billing.create_sale(
        {
            "payment_mode": "CREDIT",
            "customer_id": customer["id"],
            "items": [{"product_id": p1["id"], "quantity": 2}],
        }
    )
    assert sale["credit_amount"] == 630.0
    assert sale["paid_amount"] == 0.0
    assert cust_svc.get_customer(customer["id"])["credit_balance"] == 630.0

    ledger = cust_svc.get_customer_ledger(customer["id"])
    assert len(ledger["sales"]) == 1
    assert ledger["sales"][0]["invoice_no"] == sale["invoice_no"]


def test_insufficient_stock_rolls_back_entire_sale_atomically(db_conn) -> None:
    p1, p2 = _seed_two_products(db_conn)
    cust_svc = CustomerService(db_conn)
    customer = cust_svc.create_customer({"name": "Ananya Menon", "phone": "9847002233"})
    billing = BillingService(db_conn)

    with pytest.raises(InsufficientStockError):
        billing.create_sale(
            {
                "payment_mode": "CREDIT",
                "customer_id": customer["id"],
                "items": [
                    {"product_id": p1["id"], "quantity": 2},
                    {"product_id": p2["id"], "quantity": 99},
                ],
            }
        )

    prod_svc = ProductService(db_conn)
    assert prod_svc.get_product(p1["id"])["stock_qty"] == 10
    assert prod_svc.get_product(p2["id"])["stock_qty"] == 3
    assert cust_svc.get_customer(customer["id"])["credit_balance"] == 0.0
    assert db_conn.execute("SELECT COUNT(*) AS c FROM sales").fetchone()["c"] == 0
    assert db_conn.execute("SELECT COUNT(*) AS c FROM sale_items").fetchone()["c"] == 0


def test_billing_validation_and_not_found_errors(db_conn) -> None:
    p1, _ = _seed_two_products(db_conn)
    billing = BillingService(db_conn)

    with pytest.raises(ValidationError):
        billing.create_sale(
            {"payment_mode": "UPI", "items": [{"product_id": p1["id"], "quantity": 1}]}
        )

    with pytest.raises(ValidationError):
        billing.create_sale({"payment_mode": "CASH", "items": []})

    with pytest.raises(ValidationError):
        billing.create_sale(
            {"payment_mode": "CASH", "items": [{"product_id": p1["id"], "quantity": 0}]}
        )

    with pytest.raises(NotFoundError):
        billing.get_sale(9999)


def test_billing_api_routes(client) -> None:
    cat_id = client.post("/api/categories", json={"name": "Grains"}).get_json()["item"]["id"]
    p_res = client.post(
        "/api/products",
        json={
            "sku": "SKU-API-1",
            "barcode": "890111222333",
            "name": "Jaya Rice 5kg",
            "category_id": cat_id,
            "unit": "pack",
            "cost_price": 240,
            "selling_price": 280,
            "gst_rate": 5,
            "stock_qty": 4,
            "reorder_level": 2,
        },
    )
    prod = p_res.get_json()["item"]

    sale_res = client.post(
        "/api/billing/sales",
        json={"payment_mode": "DEBIT", "items": [{"product_id": prod["id"], "quantity": 2}]},
    )
    assert sale_res.status_code == 201
    sale = sale_res.get_json()["item"]
    assert sale["total_amount"] == 588.0

    list_res = client.get("/api/billing/sales")
    assert list_res.status_code == 200
    assert len(list_res.get_json()["items"]) == 1

    get_res = client.get(f"/api/billing/sales/{sale['id']}")
    assert get_res.status_code == 200
    assert get_res.get_json()["item"]["invoice_no"] == sale["invoice_no"]

    conflict_res = client.post(
        "/api/billing/sales",
        json={"payment_mode": "CASH", "items": [{"product_id": prod["id"], "quantity": 10}]},
    )
    assert conflict_res.status_code == 409
    assert conflict_res.get_json()["error"]["code"] == "INSUFFICIENT_STOCK"

    missing_res = client.get("/api/billing/sales/99999")
    assert missing_res.status_code == 404
    assert missing_res.get_json()["error"]["code"] == "NOT_FOUND"
