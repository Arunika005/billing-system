"""Flask Blueprint for Inventory, Low-Stock Alerts, and Stock Movement endpoints."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend.routes import get_db_conn, require_json_body
from backend.services.inventory_service import InventoryService
from backend.services.product_service import ProductService

inventory_bp = Blueprint("inventory", __name__)


@inventory_bp.get("/api/inventory")
def list_inventory():
    search = request.args.get("search")
    filter_mode = request.args.get("filter")
    result = InventoryService(get_db_conn()).list_inventory(
        search=search,
        filter_mode=filter_mode,
    )
    return jsonify(result)


@inventory_bp.get("/api/inventory/low-stock")
def list_low_stock():
    items = InventoryService(get_db_conn()).get_low_stock_products()
    return jsonify({"items": items, "count": len(items)})


@inventory_bp.post("/api/inventory/adjust")
def adjust_stock():
    data = require_json_body()
    conn = get_db_conn()
    product_id = int(data.get("product_id", 0))
    quantity_delta = int(data.get("quantity_delta", 0))
    reason = str(data.get("reason", ""))

    movement = InventoryService(conn).adjust_stock(product_id, quantity_delta, reason)
    updated_product = ProductService(conn).get_product(product_id)
    return jsonify({"item": updated_product, "movement": movement})


@inventory_bp.get("/api/inventory/movements")
def list_movements():
    raw_pid = request.args.get("product_id")
    product_id = int(raw_pid) if raw_pid and raw_pid.isdigit() else None
    movement_type = request.args.get("movement_type")
    items = InventoryService(get_db_conn()).list_stock_movements(
        product_id=product_id,
        movement_type=movement_type,
    )
    return jsonify({"items": items})
