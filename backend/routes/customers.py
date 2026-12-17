"""Flask Blueprint for Customer directory, credit ledger, and payment endpoints."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend.routes import get_db_conn, require_json_body
from backend.services.customer_service import CustomerService

customers_bp = Blueprint("customers", __name__)


@customers_bp.get("/api/customers")
def list_customers():
    search = request.args.get("search")
    has_credit = request.args.get("has_credit", "false").lower() == "true"
    items = CustomerService(get_db_conn()).list_customers(
        search=search,
        has_credit=has_credit,
    )
    return jsonify({"items": items})


@customers_bp.get("/api/customers/<int:customer_id>")
def get_customer(customer_id: int):
    item = CustomerService(get_db_conn()).get_customer(customer_id)
    return jsonify({"item": item})


@customers_bp.post("/api/customers")
def create_customer():
    data = require_json_body()
    item = CustomerService(get_db_conn()).create_customer(data)
    return jsonify({"item": item}), 201


@customers_bp.put("/api/customers/<int:customer_id>")
def update_customer(customer_id: int):
    data = require_json_body()
    item = CustomerService(get_db_conn()).update_customer(customer_id, data)
    return jsonify({"item": item})


@customers_bp.get("/api/customers/<int:customer_id>/ledger")
def get_customer_ledger(customer_id: int):
    ledger = CustomerService(get_db_conn()).get_customer_ledger(customer_id)
    return jsonify(ledger)


@customers_bp.post("/api/customers/<int:customer_id>/payments")
def record_customer_payment(customer_id: int):
    data = require_json_body()
    result = CustomerService(get_db_conn()).record_payment(customer_id, data)
    return jsonify(result), 201
