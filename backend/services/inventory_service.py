"""Inventory management, low-stock alerts, and atomic stock movement audit log."""

from __future__ import annotations

import sqlite3
from typing import Any

from backend.config import MOVEMENT_TYPES
from backend.db.connection import enqueue_outbox, new_sync_uuid, transaction, utc_now_iso
from backend.errors import InsufficientStockError, NotFoundError, ValidationError


def _classify_status(stock_qty: int, reorder_level: int) -> str:
    if stock_qty <= 0:
        return "OUT_OF_STOCK"
    if stock_qty <= reorder_level:
        return "LOW_STOCK"
    return "IN_STOCK"


class InventoryService:
    """Single mutation authority for product stock quantities and movement history."""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self.conn = conn

    def list_inventory(
        self, *, search: str | None = None, filter_mode: str | None = None
    ) -> dict[str, Any]:
        """Return stock levels, status classifications, and valuation summary."""
        clauses = ["p.is_active = 1"]
        params: list[Any] = []

        if search:
            term = f"%{search.strip()}%"
            clauses.append("(p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)")
            params.extend([term, term, term])

        if filter_mode == "low":
            clauses.append("p.stock_qty > 0 AND p.stock_qty <= p.reorder_level")
        elif filter_mode == "out":
            clauses.append("p.stock_qty = 0")

        where_sql = " AND ".join(clauses)
        rows = self.conn.execute(
            f"""
            SELECT p.*, c.name AS category_name
            FROM products p
            JOIN categories c ON c.id = p.category_id
            WHERE {where_sql}
            ORDER BY p.stock_qty ASC, p.name ASC
            """,
            params,
        ).fetchall()

        items: list[dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["stock_value"] = round(float(item["stock_qty"]) * float(item["cost_price"]), 2)
            item["status"] = _classify_status(int(item["stock_qty"]), int(item["reorder_level"]))
            items.append(item)

        summary_row = self.conn.execute(
            """
            SELECT
                COUNT(*) AS total_skus,
                SUM(
                    CASE WHEN stock_qty > 0 AND stock_qty <= reorder_level THEN 1 ELSE 0 END
                ) AS low_stock_count,
                SUM(CASE WHEN stock_qty = 0 THEN 1 ELSE 0 END) AS out_of_stock_count,
                COALESCE(SUM(stock_qty * cost_price), 0) AS total_valuation
            FROM products
            WHERE is_active = 1
            """
        ).fetchone()

        return {
            "items": items,
            "summary": {
                "total_skus": int(summary_row["total_skus"] or 0),
                "low_stock_count": int(summary_row["low_stock_count"] or 0),
                "out_of_stock_count": int(summary_row["out_of_stock_count"] or 0),
                "total_valuation": round(float(summary_row["total_valuation"] or 0.0), 2),
            },
        }

    def get_low_stock_products(self) -> list[dict[str, Any]]:
        """List active products whose stock quantity is at or below reorder level."""
        rows = self.conn.execute(
            """
            SELECT p.*, c.name AS category_name
            FROM products p
            JOIN categories c ON c.id = p.category_id
            WHERE p.is_active = 1 AND p.stock_qty <= p.reorder_level
            ORDER BY p.stock_qty ASC, p.name ASC
            """
        ).fetchall()
        results: list[dict[str, Any]] = []
        for row in rows:
            item = dict(row)
            item["stock_value"] = round(float(item["stock_qty"]) * float(item["cost_price"]), 2)
            item["status"] = _classify_status(int(item["stock_qty"]), int(item["reorder_level"]))
            results.append(item)
        return results

    def adjust_stock(
        self,
        product_id: int,
        quantity_delta: int,
        reason: str,
        *,
        movement_type: str = "ADJUSTMENT",
        reference_type: str | None = "MANUAL",
        reference_id: int | None = None,
        conn: sqlite3.Connection | None = None,
    ) -> dict[str, Any]:
        """Atomically adjust product stock and log a movement, rejecting negative balances."""
        if quantity_delta == 0:
            raise ValidationError("Stock adjustment delta must be non-zero.")
        if movement_type not in MOVEMENT_TYPES:
            raise ValidationError(f"Unsupported movement type: {movement_type}")
        clean_reason = (reason or "").strip()
        if not clean_reason:
            raise ValidationError("Reason is required for stock movements.")

        def _apply(active_conn: sqlite3.Connection) -> dict[str, Any]:
            row = active_conn.execute(
                "SELECT id, name, sku, stock_qty, sync_uuid FROM products WHERE id = ?",
                (product_id,),
            ).fetchone()
            if row is None:
                raise NotFoundError(f"Product {product_id} not found.")

            current_qty = int(row["stock_qty"])
            new_qty = current_qty + int(quantity_delta)
            if new_qty < 0:
                raise InsufficientStockError(
                    f"Product '{row['name']}' has {current_qty} units available; "
                    f"cannot deduct {abs(quantity_delta)}."
                )

            now = utc_now_iso()
            active_conn.execute(
                "UPDATE products SET stock_qty = ?, updated_at = ? WHERE id = ?",
                (new_qty, now, product_id),
            )

            movement_uuid = new_sync_uuid()
            cur = active_conn.execute(
                """
                INSERT INTO stock_movements (
                    sync_uuid, product_id, movement_type, quantity_delta,
                    balance_after, reference_type, reference_id, reason, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    movement_uuid,
                    product_id,
                    movement_type,
                    int(quantity_delta),
                    new_qty,
                    reference_type,
                    reference_id,
                    clean_reason,
                    now,
                ),
            )

            movement_row = dict(
                active_conn.execute(
                    """
                    SELECT sm.*, p.name AS product_name, p.sku
                    FROM stock_movements sm
                    JOIN products p ON p.id = sm.product_id
                    WHERE sm.id = ?
                    """,
                    (cur.lastrowid,),
                ).fetchone()
            )
            enqueue_outbox(
                active_conn,
                entity_type="stock_movements",
                entity_uuid=movement_uuid,
                operation="APPEND",
                payload=movement_row,
            )
            enqueue_outbox(
                active_conn,
                entity_type="products",
                entity_uuid=str(row["sync_uuid"]),
                operation="UPSERT",
                payload={"id": product_id, "stock_qty": new_qty, "updated_at": now},
            )
            return movement_row

        if conn is not None:
            return _apply(conn)
        with transaction(self.conn) as tx_conn:
            return _apply(tx_conn)

    def deduct_stock_for_sale(
        self,
        *,
        sale_id: int,
        items: list[dict[str, int]],
        conn: sqlite3.Connection,
    ) -> list[dict[str, Any]]:
        """Person 1 hook: deduct sold quantities inside the caller's sale transaction."""
        if not items:
            raise ValidationError("Sale deduction requires at least one line item.")

        movements: list[dict[str, Any]] = []
        for item in items:
            qty = int(item.get("quantity", 0))
            if qty <= 0:
                raise ValidationError("Sale item quantity must be greater than zero.")
            movement = self.adjust_stock(
                int(item["product_id"]),
                -qty,
                f"Sale #{sale_id}",
                movement_type="SALE",
                reference_type="SALE",
                reference_id=sale_id,
                conn=conn,
            )
            movements.append(movement)
        return movements

    def list_stock_movements(
        self,
        *,
        product_id: int | None = None,
        movement_type: str | None = None,
        limit: int = 100,
    ) -> list[dict[str, Any]]:
        """Retrieve stock movement audit history filtered by product or type."""
        clauses: list[str] = ["1=1"]
        params: list[Any] = []
        if product_id is not None:
            clauses.append("sm.product_id = ?")
            params.append(product_id)
        if movement_type:
            clauses.append("sm.movement_type = ?")
            params.append(movement_type.upper())

        params.append(max(1, min(int(limit), 500)))
        rows = self.conn.execute(
            f"""
            SELECT sm.*, p.name AS product_name, p.sku
            FROM stock_movements sm
            JOIN products p ON p.id = sm.product_id
            WHERE {" AND ".join(clauses)}
            ORDER BY sm.id DESC
            LIMIT ?
            """,
            params,
        ).fetchall()
        return [dict(row) for row in rows]
