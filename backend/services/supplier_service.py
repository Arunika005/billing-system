"""Supplier directory CRUD and validation."""

from __future__ import annotations

import sqlite3
from typing import Any

from backend.db.connection import enqueue_outbox, new_sync_uuid, transaction, utc_now_iso
from backend.errors import NotFoundError, ValidationError


class SupplierService:
    """Manages supermarket wholesale suppliers."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def list_suppliers(self, *, search: str | None = None) -> list[dict[str, Any]]:
        """List suppliers ordered by active status and name."""
        if search:
            term = f"%{search.strip()}%"
            rows = self.conn.execute(
                """
                SELECT * FROM suppliers
                WHERE name LIKE ? OR phone LIKE ? OR gstin LIKE ?
                ORDER BY is_active DESC, name ASC
                """,
                (term, term, term),
            ).fetchall()
        else:
            rows = self.conn.execute(
                "SELECT * FROM suppliers ORDER BY is_active DESC, name ASC"
            ).fetchall()
        return [dict(row) for row in rows]

    def get_supplier(self, supplier_id: int) -> dict[str, Any]:
        """Fetch a single supplier by primary key."""
        row = self.conn.execute("SELECT * FROM suppliers WHERE id = ?", (supplier_id,)).fetchone()
        if row is None:
            raise NotFoundError(f"Supplier {supplier_id} not found.")
        return dict(row)

    def create_supplier(self, data: dict[str, Any]) -> dict[str, Any]:
        """Validate and create a new supplier."""
        name = str(data.get("name", "")).strip()
        phone = str(data.get("phone", "")).strip()
        if not name or not phone:
            raise ValidationError("Supplier name and phone are required.")

        email = str(data.get("email") or "").strip() or None
        gstin = str(data.get("gstin") or "").strip().upper() or None
        address = str(data.get("address") or "").strip() or None
        now = utc_now_iso()
        sync_uuid = new_sync_uuid()

        with transaction(self.conn) as conn:
            cur = conn.execute(
                """
                INSERT INTO suppliers (
                    sync_uuid, name, phone, email, gstin, address, is_active, created_at, updated_at
                )
                VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                """,
                (sync_uuid, name, phone, email, gstin, address, now, now),
            )
            created = self.get_supplier(int(cur.lastrowid))
            enqueue_outbox(
                conn,
                entity_type="suppliers",
                entity_uuid=sync_uuid,
                operation="UPSERT",
                payload=created,
            )
            return created

    def update_supplier(self, supplier_id: int, data: dict[str, Any]) -> dict[str, Any]:
        """Update supplier contact details or active flag."""
        existing = self.get_supplier(supplier_id)
        name = str(data.get("name", existing["name"])).strip()
        phone = str(data.get("phone", existing["phone"])).strip()
        if not name or not phone:
            raise ValidationError("Supplier name and phone are required.")

        email = (
            str(data["email"]).strip() or None
            if "email" in data
            else existing["email"]
        )
        gstin = (
            str(data["gstin"]).strip().upper() or None
            if "gstin" in data
            else existing["gstin"]
        )
        address = (
            str(data["address"]).strip() or None
            if "address" in data
            else existing["address"]
        )
        is_active = int(data.get("is_active", existing["is_active"]))
        now = utc_now_iso()

        with transaction(self.conn) as conn:
            conn.execute(
                """
                UPDATE suppliers
                SET name = ?, phone = ?, email = ?, gstin = ?,
                    address = ?, is_active = ?, updated_at = ?
                WHERE id = ?
                """,
                (name, phone, email, gstin, address, is_active, now, supplier_id),
            )
            updated = self.get_supplier(supplier_id)
            enqueue_outbox(
                conn,
                entity_type="suppliers",
                entity_uuid=str(existing["sync_uuid"]),
                operation="UPSERT",
                payload=updated,
            )
            return updated
