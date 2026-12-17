"""End-to-end Flask API integration tests for Person 2 endpoints."""

from __future__ import annotations

from datetime import UTC, datetime


def test_full_product_inventory_purchase_and_report_api_flow(client) -> None:
    health_res = client.get("/api/health")
    assert health_res.status_code == 200
    assert health_res.get_json() == {"status": "ok", "database": "ready"}

    cat_res = client.post("/api/categories", json={"name": "Beverages", "description": "Drinks"})
    assert cat_res.status_code == 201
    cat_id = cat_res.get_json()["item"]["id"]
    assert len(client.get("/api/categories").get_json()["items"]) == 1

    prod_res = client.post(
        "/api/products",
        json={
            "sku": "SKU-TEA-01",
            "barcode": "890111110001",
            "name": "Green Tea 100g",
            "category_id": cat_id,
            "unit": "pack",
            "cost_price": 110.0,
            "selling_price": 145.0,
            "gst_rate": 5.0,
            "stock_qty": 4,
            "reorder_level": 10,
        },
    )
    assert prod_res.status_code == 201
    prod_id = prod_res.get_json()["item"]["id"]

    assert client.get("/api/products").status_code == 200
    upd_res = client.put(f"/api/products/{prod_id}", json={"selling_price": 150.0})
    assert upd_res.status_code == 200
    assert upd_res.get_json()["item"]["selling_price"] == 150.0

    lookup_res = client.get("/api/products/lookup?code=890111110001")
    assert lookup_res.status_code == 200
    assert lookup_res.get_json()["item"]["id"] == prod_id

    low_res = client.get("/api/inventory/low-stock")
    assert low_res.status_code == 200
    assert low_res.get_json()["count"] == 1

    inv_res = client.get("/api/inventory?filter=low")
    assert inv_res.status_code == 200
    assert len(inv_res.get_json()["items"]) == 1

    neg_res = client.post(
        "/api/inventory/adjust",
        json={"product_id": prod_id, "quantity_delta": -10, "reason": "Test negative"},
    )
    assert neg_res.status_code == 409
    assert neg_res.get_json()["error"]["code"] == "INSUFFICIENT_STOCK"

    sup_res = client.post(
        "/api/suppliers",
        json={"name": "South India Tea Co", "phone": "9847001122"},
    )
    assert sup_res.status_code == 201
    sup_id = sup_res.get_json()["item"]["id"]
    assert client.get("/api/suppliers").status_code == 200
    assert client.put(f"/api/suppliers/{sup_id}", json={"phone": "9847009999"}).status_code == 200

    pur_res = client.post(
        "/api/purchases",
        json={
            "supplier_id": sup_id,
            "purchase_date": "2026-12-12",
            "payment_status": "PAID",
            "items": [
                {"product_id": prod_id, "quantity": 12, "unit_cost": 105.0, "gst_rate": 5.0}
            ],
        },
    )
    assert pur_res.status_code == 201
    pur_id = pur_res.get_json()["item"]["id"]
    assert pur_res.get_json()["item"]["total_amount"] == 1323.0

    assert client.get("/api/purchases").status_code == 200
    assert len(client.get(f"/api/purchases/{pur_id}").get_json()["item"]["items"]) == 1
    assert len(client.get("/api/inventory/movements").get_json()["items"]) >= 2

    low_after = client.get("/api/inventory/low-stock")
    assert low_after.get_json()["count"] == 0

    assert client.get("/api/reports/daily-sales").status_code == 200
    assert client.get("/api/reports/payment-summary").status_code == 200
    assert client.get("/api/reports/transactions").status_code == 200
    assert client.get("/api/reports/low-stock").status_code == 200

    rep_res = client.get("/api/reports/purchases")
    assert rep_res.status_code == 200
    assert rep_res.get_json()["totals"]["total_spend"] == 1323.0

    csv_res = client.get("/api/reports/export?type=purchases")
    assert csv_res.status_code == 200
    assert "text/csv" in csv_res.content_type

    sync_res = client.get("/api/sync/status")
    assert sync_res.status_code == 200
    assert sync_res.get_json()["mode"] == "LOCAL_READY"
    assert client.post("/api/sync/now").status_code == 200

    del_res = client.delete(f"/api/products/{prod_id}")
    assert del_res.status_code == 200
    assert del_res.get_json()["action"] == "archived"


def test_validation_and_not_found_return_structured_json_errors(client) -> None:
    missing = client.get("/api/products/lookup?code=NONEXISTENT")
    assert missing.status_code == 404
    assert missing.get_json()["error"]["code"] == "NOT_FOUND"

    bad = client.post("/api/products", json={"name": "", "sku": ""})
    assert bad.status_code == 422
    assert bad.get_json()["error"]["code"] == "VALIDATION_ERROR"

    bad_api = client.get("/api/does-not-exist")
    assert bad_api.status_code == 404

    spa_res = client.get("/")
    assert spa_res.status_code == 200
    assert b'<div id="root"></div>' in spa_res.data


def test_purchase_credit_sale_payment_and_daily_report_workflow(client) -> None:
    category_id = client.post(
        "/api/categories",
        json={"name": "Staples", "description": "Daily essentials"},
    ).get_json()["item"]["id"]
    product = client.post(
        "/api/products",
        json={
            "sku": "SKU-WORKFLOW-01",
            "barcode": "890111110099",
            "name": "Sample Rice 1kg",
            "category_id": category_id,
            "unit": "pack",
            "cost_price": 70,
            "selling_price": 100,
            "gst_rate": 5,
            "stock_qty": 2,
            "reorder_level": 3,
        },
    ).get_json()["item"]
    supplier_id = client.post(
        "/api/suppliers",
        json={"name": "Sample Staples Supplier", "phone": "9847009988"},
    ).get_json()["item"]["id"]

    purchase_response = client.post(
        "/api/purchases",
        json={
            "supplier_id": supplier_id,
            "purchase_date": datetime.now(UTC).date().isoformat(),
            "payment_status": "PAID",
            "items": [
                {"product_id": product["id"], "quantity": 5, "unit_cost": 70, "gst_rate": 5}
            ],
        },
    )
    assert purchase_response.status_code == 201
    listed_products = client.get("/api/products").get_json()["items"]
    assert next(item for item in listed_products if item["id"] == product["id"])["stock_qty"] == 7

    customer = client.post(
        "/api/customers",
        json={"name": "Demo Customer", "phone": "9847001123"},
    ).get_json()["item"]
    sale_response = client.post(
        "/api/billing/sales",
        json={
            "payment_mode": "CREDIT",
            "customer_id": customer["id"],
            "items": [{"product_id": product["id"], "quantity": 2}],
        },
    )
    assert sale_response.status_code == 201
    sale = sale_response.get_json()["item"]
    assert sale["total_amount"] == 210
    assert sale["items"][0]["product_name"] == "Sample Rice 1kg"
    listed_products = client.get("/api/products").get_json()["items"]
    assert next(item for item in listed_products if item["id"] == product["id"])["stock_qty"] == 5

    invoice = client.get(f"/api/billing/sales/{sale['id']}").get_json()["item"]
    assert invoice["invoice_no"] == sale["invoice_no"]
    assert invoice["payment_mode"] == "CREDIT"
    assert invoice["items"][0]["quantity"] == 2

    payment_response = client.post(
        f"/api/customers/{customer['id']}/payments",
        json={"amount": 100, "payment_mode": "CASH", "notes": "Demo settlement"},
    )
    assert payment_response.status_code == 201
    assert payment_response.get_json()["customer"]["credit_balance"] == 110
    ledger = client.get(f"/api/customers/{customer['id']}/ledger").get_json()
    assert ledger["sales"][0]["invoice_no"] == sale["invoice_no"]
    assert ledger["payments"][0]["amount"] == 100

    today = datetime.now(UTC).date().isoformat()
    sales_report = client.get(f"/api/reports/daily-sales?date_from={today}&date_to={today}")
    assert sales_report.get_json()["totals"]["bill_count"] == 1
    assert sales_report.get_json()["totals"]["total_sales"] == 210
    history = client.get(f"/api/reports/transactions?date_from={today}&date_to={today}")
    references = {row["reference_no"] for row in history.get_json()["items"]}
    assert sale["invoice_no"] in references
    assert f"PAY-{payment_response.get_json()['payment']['id']}" in references
