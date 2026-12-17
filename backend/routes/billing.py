"""Flask Blueprint for POS Billing and Sales Invoice endpoints."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend.routes import get_db_conn, require_json_body
from backend.services.billing_service import BillingService

billing_bp = Blueprint("billing", __name__)


@billing_bp.get("/api/billing/sales")
def list_sales():
    raw_limit = request.args.get("limit", "50")
    limit = int(raw_limit) if raw_limit.isdigit() else 50
    items = BillingService(get_db_conn()).list_sales(limit=limit)
    return jsonify({"items": items})


@billing_bp.get("/api/billing/sales/<int:sale_id>")
def get_sale(sale_id: int):
    item = BillingService(get_db_conn()).get_sale(sale_id)
    return jsonify({"item": item})


@billing_bp.post("/api/billing/sales")
def create_sale():
    data = require_json_body()
    item = BillingService(get_db_conn()).create_sale(data)
    return jsonify({"item": item}), 201
