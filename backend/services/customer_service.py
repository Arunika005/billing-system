"""Customer directory, credit balance tracking, and payment collection service."""

from __future__ import annotations

import re
import sqlite3
from typing import Any

from backend.config import PAYMENT_MODES
from backend.db.connection import enqueue_outbox, new_sync_uuid, transaction, utc_now_iso
from backend.errors import ConflictError, NotFoundError, ValidationError

_PHONE_STRIP_RE = re.compile(r"[\s\-().]+")
_PHONE_VALID_RE = re.compile(r"^\+?\d{7,15}$")


def _normalize_phone(raw_phone: Any) -> str:
    """Normalize and validate a customer phone number."""
    cleaned = _PHONE_STRIP_RE.sub("", str(raw_phone or "").strip())
    if not cleaned:
        raise ValidationError("Customer name and phone are required.")
    if not _PHONE_VALID_RE.fullmatch(cleaned):
        raise ValidationError("Phone number must contain 7 to 15 digits.")
    return cleaned


def _parse_positive_amount(raw_amount: Any) -> float:
    """Parse and validate a strictly positive INR payment amount."""
    try:
        amount = round(float(raw_amount), 2)
    except (TypeError, ValueError) as exc:
        raise ValidationError("Payment amount must be a valid number.") from exc
    if amount <= 0:
        raise ValidationError("Payment amount must be greater than zero.")
    return amount


class CustomerService:
    """Manages supermarket customers, credit ledgers, and credit settlements."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def list_customers(
        self,
        *,
        search: str | None = None,
        has_credit: bool = False,
    ) -> list[dict[str, Any]]:
        """List customers ordered by outstanding credit and name."""
        clauses: list[str] = ["1=1"]
        params: list[Any] = []

        if search and search.strip():
            term = f"%{search.strip()}%"
            clauses.append("(name LIKE ? OR phone LIKE ?)")
            params.extend([term, term])

        if has_credit:
            clauses.append("credit_balance > 0")

        where_sql = " AND ".join(clauses)
        rows = self.conn.execute(
            f"""
            SELECT * FROM customers
            WHERE {where_sql}
            ORDER BY credit_balance DESC, name ASC
            """,
            params,
        ).fetchall()
        return [dict(row) for row in rows]

    def get_customer(self, customer_id: int) -> dict[str, Any]:
        """Fetch a single customer by primary key."""
        row = self.conn.execute(
            "SELECT * FROM customers WHERE id = ?",
            (customer_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Customer {customer_id} not found.")
        return dict(row)

    def create_customer(self, data: dict[str, Any]) -> dict[str, Any]:
        """Validate and create a new customer with zero initial credit balance."""
        if "credit_balance" in data:
            raise ValidationError("Customer credit balance cannot be set or edited directly.")

        name = str(data.get("name", "")).strip()
        if not name:
            raise ValidationError("Customer name and phone are required.")
        phone = _normalize_phone(data.get("phone"))

        now = utc_now_iso()
        sync_uuid = new_sync_uuid()

        try:
            with transaction(self.conn) as conn:
                cur = conn.execute(
                    """
                    INSERT INTO customers (
                        sync_uuid, name, phone, credit_balance, created_at, updated_at
                    )
                    VALUES (?, ?, ?, 0, ?, ?)
                    """,
                    (sync_uuid, name, phone, now, now),
                )
                created = self.get_customer(int(cur.lastrowid))
                enqueue_outbox(
                    conn,
                    entity_type="customers",
                    entity_uuid=sync_uuid,
                    operation="UPSERT",
                    payload=created,
                )
                return created
        except sqlite3.IntegrityError as exc:
            raise ConflictError(f"Customer with phone '{phone}' already exists.") from exc

    def update_customer(self, customer_id: int, data: dict[str, Any]) -> dict[str, Any]:
        """Update customer name or phone while keeping credit balance protected."""
        if "credit_balance" in data:
            raise ValidationError("Customer credit balance cannot be set or edited directly.")

        existing = self.get_customer(customer_id)
        name = str(data.get("name", existing["name"])).strip()
        if not name:
            raise ValidationError("Customer name and phone are required.")
        phone = (
            _normalize_phone(data["phone"])
            if "phone" in data
            else str(existing["phone"])
        )
        now = utc_now_iso()

        try:
            with transaction(self.conn) as conn:
                conn.execute(
                    """
                    UPDATE customers
                    SET name = ?, phone = ?, updated_at = ?
                    WHERE id = ?
                    """,
                    (name, phone, now, customer_id),
                )
                updated = self.get_customer(customer_id)
                enqueue_outbox(
                    conn,
                    entity_type="customers",
                    entity_uuid=str(existing["sync_uuid"]),
                    operation="UPSERT",
                    payload=updated,
                )
                return updated
        except sqlite3.IntegrityError as exc:
            raise ConflictError(f"Customer with phone '{phone}' already exists.") from exc

    def get_customer_ledger(self, customer_id: int) -> dict[str, Any]:
        """Return customer profile along with chronological sales and payment history."""
        customer = self.get_customer(customer_id)
        sales_rows = self.conn.execute(
            """
            SELECT id, sync_uuid, invoice_no, payment_mode, subtotal, tax_amount,
                   total_amount, paid_amount, credit_amount, created_at
            FROM sales
            WHERE customer_id = ?
            ORDER BY created_at DESC, id DESC
            """,
            (customer_id,),
        ).fetchall()
        payment_rows = self.conn.execute(
            """
            SELECT id, sync_uuid, customer_id, amount, payment_mode, notes, created_at
            FROM customer_payments
            WHERE customer_id = ?
            ORDER BY created_at DESC, id DESC
            """,
            (customer_id,),
        ).fetchall()

        return {
            "customer": customer,
            "sales": [dict(row) for row in sales_rows],
            "payments": [dict(row) for row in payment_rows],
        }

    def record_payment(self, customer_id: int, data: dict[str, Any]) -> dict[str, Any]:
        """Atomically record a customer credit payment and reduce credit_balance."""
        amount = _parse_positive_amount(data.get("amount"))
        payment_mode = str(data.get("payment_mode", "CASH")).strip().upper()
        if payment_mode not in PAYMENT_MODES:
            raise ValidationError(f"Unsupported payment mode: {payment_mode}")
        notes = str(data.get("notes") or "").strip() or None

        now = utc_now_iso()
        payment_uuid = new_sync_uuid()

        with transaction(self.conn) as conn:
            customer = self.get_customer(customer_id)
            current_balance = round(float(customer["credit_balance"]), 2)
            if amount > current_balance:
                raise ValidationError(
                    f"Payment amount ({amount:.2f}) exceeds current credit balance "
                    f"({current_balance:.2f})."
                )

            new_balance = max(0.0, round(current_balance - amount, 2))
            cur = conn.execute(
                """
                INSERT INTO customer_payments (
                    sync_uuid, customer_id, amount, payment_mode, notes, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?)
                """,
                (payment_uuid, customer_id, amount, payment_mode, notes, now),
            )
            conn.execute(
                "UPDATE customers SET credit_balance = ?, updated_at = ? WHERE id = ?",
                (new_balance, now, customer_id),
            )

            payment_row = dict(
                conn.execute(
                    "SELECT * FROM customer_payments WHERE id = ?",
                    (cur.lastrowid,),
                ).fetchone()
            )
            updated_customer = self.get_customer(customer_id)

            enqueue_outbox(
                conn,
                entity_type="customer_payments",
                entity_uuid=payment_uuid,
                operation="APPEND",
                payload=payment_row,
            )
            enqueue_outbox(
                conn,
                entity_type="customers",
                entity_uuid=str(customer["sync_uuid"]),
                operation="UPSERT",
                payload=updated_customer,
            )

            return {"customer": updated_customer, "payment": payment_row}
