"""Flask Blueprint for Suppliers and Purchase Order endpoints."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend.routes import get_db_conn, require_json_body
from backend.services.purchase_service import PurchaseService
from backend.services.supplier_service import SupplierService

purchases_bp = Blueprint("purchases", __name__)


@purchases_bp.get("/api/suppliers")
def list_suppliers():
    search = request.args.get("search")
    items = SupplierService(get_db_conn()).list_suppliers(search=search)
    return jsonify({"items": items})


@purchases_bp.post("/api/suppliers")
def create_supplier():
    data = require_json_body()
    item = SupplierService(get_db_conn()).create_supplier(data)
    return jsonify({"item": item}), 201


@purchases_bp.put("/api/suppliers/<int:supplier_id>")
def update_supplier(supplier_id: int):
    data = require_json_body()
    item = SupplierService(get_db_conn()).update_supplier(supplier_id, data)
    return jsonify({"item": item})


@purchases_bp.get("/api/purchases")
def list_purchases():
    raw_sid = request.args.get("supplier_id")
    supplier_id = int(raw_sid) if raw_sid and raw_sid.isdigit() else None
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    items = PurchaseService(get_db_conn()).list_purchases(
        supplier_id=supplier_id,
        date_from=date_from,
        date_to=date_to,
    )
    return jsonify({"items": items})


@purchases_bp.get("/api/purchases/<int:purchase_id>")
def get_purchase(purchase_id: int):
    item = PurchaseService(get_db_conn()).get_purchase(purchase_id)
    return jsonify({"item": item})


@purchases_bp.post("/api/purchases")
def create_purchase():
    data = require_json_body()
    item = PurchaseService(get_db_conn()).create_purchase(data)
    return jsonify({"item": item}), 201
