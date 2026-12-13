"""Product catalog and category CRUD with strict validation and safe archiving."""

from __future__ import annotations

import sqlite3
from typing import Any

from backend.config import ALLOWED_GST_RATES, ALLOWED_UNITS, DEFAULT_REORDER_LEVEL
from backend.db.connection import enqueue_outbox, new_sync_uuid, transaction, utc_now_iso
from backend.errors import ConflictError, NotFoundError, ValidationError
from backend.services.inventory_service import InventoryService


class ProductService:
    """Manages supermarket products and categories."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def list_categories(self) -> list[dict[str, Any]]:
        """Return all product categories ordered alphabetically."""
        rows = self.conn.execute("SELECT * FROM categories ORDER BY name ASC").fetchall()
        return [dict(row) for row in rows]

    def create_category(self, name: str, description: str = "") -> dict[str, Any]:
        """Create a new product category."""
        clean_name = (name or "").strip()
        if not clean_name:
            raise ValidationError("Category name is required.")

        now = utc_now_iso()
        sync_uuid = new_sync_uuid()
        try:
            with transaction(self.conn) as conn:
                cur = conn.execute(
                    """
                    INSERT INTO categories (sync_uuid, name, description, updated_at)
                    VALUES (?, ?, ?, ?)
                    """,
                    (sync_uuid, clean_name, description.strip(), now),
                )
                row = dict(
                    conn.execute(
                        "SELECT * FROM categories WHERE id = ?", (cur.lastrowid,)
                    ).fetchone()
                )
                enqueue_outbox(
                    conn,
                    entity_type="categories",
                    entity_uuid=sync_uuid,
                    operation="UPSERT",
                    payload=row,
                )
                return row
        except sqlite3.IntegrityError as exc:
            raise ConflictError(f"Category '{clean_name}' already exists.") from exc

    def list_products(
        self,
        *,
        search: str | None = None,
        category_id: int | None = None,
        include_inactive: bool = False,
    ) -> list[dict[str, Any]]:
        """List products filtered by name/SKU/barcode search and optional category."""
        clauses: list[str] = []
        params: list[Any] = []

        if not include_inactive:
            clauses.append("p.is_active = 1")
        if category_id is not None:
            clauses.append("p.category_id = ?")
            params.append(category_id)
        if search:
            term = f"%{search.strip()}%"
            clauses.append("(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)")
            params.extend([term, term, term])

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        rows = self.conn.execute(
            f"""
            SELECT p.*, c.name AS category_name
            FROM products p
            JOIN categories c ON c.id = p.category_id
            {where_sql}
            ORDER BY p.name ASC
            """,
            params,
        ).fetchall()
        return [dict(row) for row in rows]

    def get_product(self, product_id: int) -> dict[str, Any]:
        """Fetch a single product by primary key."""
        row = self.conn.execute(
            """
            SELECT p.*, c.name AS category_name
            FROM products p
            JOIN categories c ON c.id = p.category_id
            WHERE p.id = ?
            """,
            (product_id,),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"Product {product_id} not found.")
        return dict(row)

    def get_product_by_code(self, code: str) -> dict[str, Any]:
        """Lookup an active product by exact barcode or SKU."""
        clean_code = (code or "").strip()
        if not clean_code:
            raise ValidationError("Barcode or SKU query is required.")
        row = self.conn.execute(
            """
            SELECT p.*, c.name AS category_name
            FROM products p
            JOIN categories c ON c.id = p.category_id
            WHERE p.is_active = 1 AND (p.barcode = ? OR p.sku = ?)
            """,
            (clean_code, clean_code.upper()),
        ).fetchone()
        if row is None:
            raise NotFoundError(f"No active product found for code '{clean_code}'.")
        return dict(row)

    def _validate_product_fields(self, data: dict[str, Any], *, is_create: bool) -> dict[str, Any]:
        name = str(data.get("name", "")).strip()
        sku = str(data.get("sku", "")).strip().upper()
        if is_create and (not name or not sku):
            raise ValidationError("Product name and SKU are required.")
        if "name" in data and not name:
            raise ValidationError("Product name cannot be empty.")
        if "sku" in data and not sku:
            raise ValidationError("SKU cannot be empty.")

        cost_price = float(data.get("cost_price", 0))
        selling_price = float(data.get("selling_price", 0))
        if cost_price < 0 or selling_price < 0:
            raise ValidationError("Cost price and selling price must be non-negative.")

        gst_rate = float(data.get("gst_rate", 0))
        if gst_rate not in ALLOWED_GST_RATES:
            raise ValidationError(f"GST rate must be one of {ALLOWED_GST_RATES}.")

        unit = str(data.get("unit", "pcs")).strip().lower()
        if unit not in ALLOWED_UNITS:
            raise ValidationError(f"Unit must be one of {ALLOWED_UNITS}.")

        reorder_level = int(data.get("reorder_level", DEFAULT_REORDER_LEVEL))
        if reorder_level < 0:
            raise ValidationError("Reorder level cannot be negative.")

        stock_qty = int(data.get("stock_qty", 0))
        if is_create and stock_qty < 0:
            raise ValidationError("Opening stock quantity cannot be negative.")

        raw_barcode = data.get("barcode")
        barcode = str(raw_barcode).strip() if raw_barcode else None

        category_id = int(data.get("category_id", 0))
        cat_exists = self.conn.execute(
            "SELECT 1 FROM categories WHERE id = ?", (category_id,)
        ).fetchone()
        if cat_exists is None:
            raise ValidationError(f"Category {category_id} does not exist.")

        return {
            "sku": sku,
            "barcode": barcode,
            "name": name,
            "category_id": category_id,
            "unit": unit,
            "cost_price": round(cost_price, 2),
            "selling_price": round(selling_price, 2),
            "gst_rate": gst_rate,
            "stock_qty": stock_qty,
            "reorder_level": reorder_level,
        }

    def create_product(self, data: dict[str, Any]) -> dict[str, Any]:
        """Validate and create a new product, logging opening stock if positive."""
        cleaned = self._validate_product_fields(data, is_create=True)
        now = utc_now_iso()
        sync_uuid = new_sync_uuid()
        opening_qty = cleaned["stock_qty"]

        try:
            with transaction(self.conn) as conn:
                cur = conn.execute(
                    """
                    INSERT INTO products (
                        sync_uuid, sku, barcode, name, category_id, unit,
                        cost_price, selling_price, gst_rate, stock_qty, reorder_level,
                        is_active, created_at, updated_at
                    )
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, 1, ?, ?)
                    """,
                    (
                        sync_uuid,
                        cleaned["sku"],
                        cleaned["barcode"],
                        cleaned["name"],
                        cleaned["category_id"],
                        cleaned["unit"],
                        cleaned["cost_price"],
                        cleaned["selling_price"],
                        cleaned["gst_rate"],
                        cleaned["reorder_level"],
                        now,
                        now,
                    ),
                )
                product_id = int(cur.lastrowid)

                if opening_qty > 0:
                    InventoryService(conn).adjust_stock(
                        product_id,
                        opening_qty,
                        "Opening stock",
                        movement_type="ADJUSTMENT",
                        reference_type="OPENING",
                        reference_id=product_id,
                        conn=conn,
                    )

                created = self.get_product(product_id)
                enqueue_outbox(
                    conn,
                    entity_type="products",
                    entity_uuid=sync_uuid,
                    operation="UPSERT",
                    payload=created,
                )
                return created
        except sqlite3.IntegrityError as exc:
            raise ConflictError("A product with the same SKU or barcode already exists.") from exc

    def update_product(self, product_id: int, data: dict[str, Any]) -> dict[str, Any]:
        """Update product catalog attributes (stock changes go through InventoryService)."""
        existing = self.get_product(product_id)
        merged = {**existing, **data}
        cleaned = self._validate_product_fields(merged, is_create=False)
        now = utc_now_iso()

        try:
            with transaction(self.conn) as conn:
                conn.execute(
                    """
                    UPDATE products
                    SET sku = ?, barcode = ?, name = ?, category_id = ?, unit = ?,
                        cost_price = ?, selling_price = ?, gst_rate = ?, reorder_level = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (
                        cleaned["sku"],
                        cleaned["barcode"],
                        cleaned["name"],
                        cleaned["category_id"],
                        cleaned["unit"],
                        cleaned["cost_price"],
                        cleaned["selling_price"],
                        cleaned["gst_rate"],
                        cleaned["reorder_level"],
                        now,
                        product_id,
                    ),
                )
                updated = self.get_product(product_id)
                enqueue_outbox(
                    conn,
                    entity_type="products",
                    entity_uuid=str(existing["sync_uuid"]),
                    operation="UPSERT",
                    payload=updated,
                )
                return updated
        except sqlite3.IntegrityError as exc:
            raise ConflictError("Another product already uses that SKU or barcode.") from exc

    def delete_or_archive_product(self, product_id: int) -> dict[str, Any]:
        """Hard-delete unreferenced products; safely archive products tied to history."""
        existing = self.get_product(product_id)

        refs = self.conn.execute(
            """
            SELECT
                (SELECT COUNT(*) FROM purchase_items WHERE product_id = ?) +
                (SELECT COUNT(*) FROM sale_items WHERE product_id = ?) +
                (SELECT COUNT(*) FROM stock_movements WHERE product_id = ?) AS total_refs
            """,
            (product_id, product_id, product_id),
        ).fetchone()
        has_refs = int(refs["total_refs"] or 0) > 0

        now = utc_now_iso()
        with transaction(self.conn) as conn:
            if has_refs:
                conn.execute(
                    "UPDATE products SET is_active = 0, updated_at = ? WHERE id = ?",
                    (now, product_id),
                )
                enqueue_outbox(
                    conn,
                    entity_type="products",
                    entity_uuid=str(existing["sync_uuid"]),
                    operation="UPSERT",
                    payload={"id": product_id, "is_active": 0, "updated_at": now},
                )
                return {"action": "archived", "id": product_id}

            conn.execute("DELETE FROM products WHERE id = ?", (product_id,))
            enqueue_outbox(
                conn,
                entity_type="products",
                entity_uuid=str(existing["sync_uuid"]),
                operation="DELETE",
                payload={"id": product_id},
            )
            return {"action": "deleted", "id": product_id}
