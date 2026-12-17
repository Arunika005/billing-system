"""TDD tests for CustomerService."""

from __future__ import annotations

import pytest
from backend.db.connection import new_sync_uuid, utc_now_iso
from backend.errors import ConflictError, NotFoundError, ValidationError
from backend.services.customer_service import CustomerService


def test_create_list_search_and_update_customer(db_conn) -> None:
    svc = CustomerService(db_conn)

    created = svc.create_customer({"name": "Ramesh Nair", "phone": "98470-01122"})
    assert created["name"] == "Ramesh Nair"
    assert created["phone"] == "9847001122"
    assert created["credit_balance"] == 0.0

    svc.create_customer({"name": "Anitha Menon", "phone": "98470 02233"})

    all_customers = svc.list_customers()
    assert len(all_customers) == 2
    assert len(svc.list_customers(search="Ramesh")) == 1
    assert len(svc.list_customers(search="02233")) == 1
    assert svc.list_customers(has_credit=True) == []

    updated = svc.update_customer(
        created["id"],
        {"name": "Ramesh K. Nair", "phone": "(98470) 09988"},
    )
    assert updated["name"] == "Ramesh K. Nair"
    assert updated["phone"] == "9847009988"

    outbox = db_conn.execute(
        "SELECT entity_type, operation FROM sync_outbox WHERE entity_uuid = ? ORDER BY id ASC",
        (created["sync_uuid"],),
    ).fetchall()
    assert [(row["entity_type"], row["operation"]) for row in outbox] == [
        ("customers", "UPSERT"),
        ("customers", "UPSERT"),
    ]


def test_enforces_unique_normalized_phone_and_protects_credit_balance(db_conn) -> None:
    svc = CustomerService(db_conn)
    c1 = svc.create_customer({"name": "Suresh Babu", "phone": "9847111111"})
    c2 = svc.create_customer({"name": "Meera Krishnan", "phone": "9847222222"})

    with pytest.raises(ConflictError):
        svc.create_customer({"name": "Duplicate Phone", "phone": "98471 11111"})

    with pytest.raises(ConflictError):
        svc.update_customer(c2["id"], {"phone": "98471-11111"})

    with pytest.raises(ValidationError):
        svc.create_customer({"name": "Sneaky", "phone": "9847333333", "credit_balance": 500})

    with pytest.raises(ValidationError):
        svc.update_customer(c1["id"], {"credit_balance": 100})

    with pytest.raises(ValidationError):
        svc.create_customer({"name": "", "phone": "9847444444"})

    with pytest.raises(ValidationError):
        svc.create_customer({"name": "Bad Phone", "phone": "abc-123"})

    with pytest.raises(NotFoundError):
        svc.get_customer(9999)


def test_record_payment_updates_credit_balance_ledger_and_outbox(db_conn) -> None:
    svc = CustomerService(db_conn)
    customer = svc.create_customer({"name": "Deepak Varma", "phone": "9847555555"})

    now = utc_now_iso()
    db_conn.execute(
        """
        INSERT INTO sales (
            sync_uuid, invoice_no, customer_id, payment_mode,
            subtotal, tax_amount, total_amount, paid_amount, credit_amount, created_at
        )
        VALUES (?, 'INV-20261216-0001', ?, 'CREDIT', 500.0, 25.0, 525.0, 125.0, 400.0, ?)
        """,
        (new_sync_uuid(), customer["id"], now),
    )
    db_conn.execute(
        "UPDATE customers SET credit_balance = 400.0 WHERE id = ?",
        (customer["id"],),
    )
    db_conn.commit()

    assert len(svc.list_customers(has_credit=True)) == 1

    result = svc.record_payment(
        customer["id"],
        {"amount": 150.0, "payment_mode": "cash", "notes": "Partial settlement"},
    )
    assert result["customer"]["credit_balance"] == 250.0
    assert result["payment"]["amount"] == 150.0
    assert result["payment"]["payment_mode"] == "CASH"
    assert result["payment"]["notes"] == "Partial settlement"

    ledger = svc.get_customer_ledger(customer["id"])
    assert ledger["customer"]["credit_balance"] == 250.0
    assert len(ledger["sales"]) == 1
    assert len(ledger["payments"]) == 1

    outbox_rows = db_conn.execute(
        "SELECT entity_type, operation FROM sync_outbox ORDER BY id DESC LIMIT 2"
    ).fetchall()
    assert {(r["entity_type"], r["operation"]) for r in outbox_rows} == {
        ("customers", "UPSERT"),
        ("customer_payments", "APPEND"),
    }


def test_rejects_invalid_and_overpayment_without_partial_writes(db_conn) -> None:
    svc = CustomerService(db_conn)
    customer = svc.create_customer({"name": "Lakshmi Priya", "phone": "9847666666"})
    db_conn.execute("UPDATE customers SET credit_balance = 100.0 WHERE id = ?", (customer["id"],))
    db_conn.commit()

    for bad_payload in [
        {"amount": 0, "payment_mode": "CASH"},
        {"amount": -25, "payment_mode": "CASH"},
        {"amount": "not-a-number", "payment_mode": "CASH"},
        {"amount": 50, "payment_mode": "UPI"},
        {"amount": 100.01, "payment_mode": "DEBIT"},
    ]:
        with pytest.raises(ValidationError):
            svc.record_payment(customer["id"], bad_payload)

    assert svc.get_customer(customer["id"])["credit_balance"] == 100.0
    payment_count = db_conn.execute(
        "SELECT COUNT(*) AS cnt FROM customer_payments WHERE customer_id = ?",
        (customer["id"],),
    ).fetchone()["cnt"]
    assert payment_count == 0


def test_record_payment_rolls_back_on_outbox_failure(db_conn, monkeypatch) -> None:
    svc = CustomerService(db_conn)
    customer = svc.create_customer({"name": "Hari Prasad", "phone": "9847777777"})
    db_conn.execute("UPDATE customers SET credit_balance = 200.0 WHERE id = ?", (customer["id"],))
    db_conn.commit()

    def _boom(*_args, **_kwargs) -> None:
        raise RuntimeError("Simulated outbox failure")

    monkeypatch.setattr("backend.services.customer_service.enqueue_outbox", _boom)

    with pytest.raises(RuntimeError, match="Simulated outbox failure"):
        svc.record_payment(customer["id"], {"amount": 50.0, "payment_mode": "CASH"})

    assert svc.get_customer(customer["id"])["credit_balance"] == 200.0
    payment_count = db_conn.execute(
        "SELECT COUNT(*) AS cnt FROM customer_payments WHERE customer_id = ?",
        (customer["id"],),
    ).fetchone()["cnt"]
    assert payment_count == 0


def test_customer_api_endpoints_and_error_responses(client, db_path) -> None:
    from backend.db.connection import connect_db

    # Create customers
    res1 = client.post("/api/customers", json={"name": "Arun Kumar", "phone": "98470-12345"})
    assert res1.status_code == 201
    c1 = res1.get_json()["item"]
    assert c1["phone"] == "9847012345"

    res2 = client.post("/api/customers", json={"name": "Divya Menon", "phone": "98470 54321"})
    assert res2.status_code == 201
    c2 = res2.get_json()["item"]

    # Duplicate phone -> 409 CONFLICT
    dup_res = client.post("/api/customers", json={"name": "Dup", "phone": "9847012345"})
    assert dup_res.status_code == 409
    assert dup_res.get_json()["error"]["code"] == "CONFLICT"

    # Direct credit_balance edit -> 422 VALIDATION_ERROR
    bad_edit = client.put(f"/api/customers/{c1['id']}", json={"credit_balance": 250})
    assert bad_edit.status_code == 422
    assert bad_edit.get_json()["error"]["code"] == "VALIDATION_ERROR"

    # Update name & phone
    upd_res = client.put(
        f"/api/customers/{c1['id']}",
        json={"name": "Arun K.", "phone": "9847099999"},
    )
    assert upd_res.status_code == 200
    assert upd_res.get_json()["item"]["name"] == "Arun K."
    assert upd_res.get_json()["item"]["phone"] == "9847099999"

    # Get single customer & 404
    get_res = client.get(f"/api/customers/{c1['id']}")
    assert get_res.status_code == 200
    assert get_res.get_json()["item"]["id"] == c1["id"]

    missing_res = client.get("/api/customers/99999")
    assert missing_res.status_code == 404
    assert missing_res.get_json()["error"]["code"] == "NOT_FOUND"

    # Seed a credit sale on c1 directly to test has_credit, ledger, and payment
    conn = connect_db(db_path)
    try:
        conn.execute(
            """
            INSERT INTO sales (
                sync_uuid, invoice_no, customer_id, payment_mode,
                subtotal, tax_amount, total_amount, paid_amount, credit_amount, created_at
            )
            VALUES (?, 'INV-20261216-0002', ?, 'CREDIT', 300.0, 0.0, 300.0, 0.0, 300.0, ?)
            """,
            (new_sync_uuid(), c1["id"], utc_now_iso()),
        )
        conn.execute("UPDATE customers SET credit_balance = 300.0 WHERE id = ?", (c1["id"],))
        conn.commit()
    finally:
        conn.close()

    # List, search, and has_credit filters
    assert len(client.get("/api/customers").get_json()["items"]) == 2
    search_items = client.get("/api/customers?search=Divya").get_json()["items"]
    assert len(search_items) == 1 and search_items[0]["id"] == c2["id"]

    credit_items = client.get("/api/customers?has_credit=true").get_json()["items"]
    assert len(credit_items) == 1 and credit_items[0]["id"] == c1["id"]

    # Record payment
    pay_res = client.post(
        f"/api/customers/{c1['id']}/payments",
        json={"amount": 120.0, "payment_mode": "DEBIT", "notes": "UPI/Card partial"},
    )
    assert pay_res.status_code == 201
    pay_body = pay_res.get_json()
    assert pay_body["customer"]["credit_balance"] == 180.0
    assert pay_body["payment"]["amount"] == 120.0

    # Overpayment -> 422 VALIDATION_ERROR
    overpay_res = client.post(
        f"/api/customers/{c1['id']}/payments",
        json={"amount": 500.0, "payment_mode": "CASH"},
    )
    assert overpay_res.status_code == 422
    assert overpay_res.get_json()["error"]["code"] == "VALIDATION_ERROR"

    # Ledger endpoint
    ledger_res = client.get(f"/api/customers/{c1['id']}/ledger")
    assert ledger_res.status_code == 200
    ledger = ledger_res.get_json()
    assert ledger["customer"]["credit_balance"] == 180.0
    assert len(ledger["sales"]) == 1
    assert len(ledger["payments"]) == 1
