"""Flask Blueprint for Product and Category management endpoints."""

from __future__ import annotations

from flask import Blueprint, jsonify, request

from backend.routes import get_db_conn, require_json_body
from backend.services.product_service import ProductService

products_bp = Blueprint("products", __name__)


@products_bp.get("/api/categories")
def list_categories():
    items = ProductService(get_db_conn()).list_categories()
    return jsonify({"items": items})


@products_bp.post("/api/categories")
def create_category():
    data = require_json_body()
    item = ProductService(get_db_conn()).create_category(
        str(data.get("name", "")), str(data.get("description", ""))
    )
    return jsonify({"item": item}), 201


@products_bp.get("/api/products")
def list_products():
    search = request.args.get("search")
    raw_cat = request.args.get("category_id")
    category_id = int(raw_cat) if raw_cat and raw_cat.isdigit() else None
    include_inactive = request.args.get("include_inactive", "false").lower() == "true"

    items = ProductService(get_db_conn()).list_products(
        search=search,
        category_id=category_id,
        include_inactive=include_inactive,
    )
    return jsonify({"items": items})


@products_bp.get("/api/products/lookup")
def lookup_product():
    code = request.args.get("code", "")
    item = ProductService(get_db_conn()).get_product_by_code(code)
    return jsonify({"item": item})


@products_bp.post("/api/products")
def create_product():
    data = require_json_body()
    item = ProductService(get_db_conn()).create_product(data)
    return jsonify({"item": item}), 201


@products_bp.put("/api/products/<int:product_id>")
def update_product(product_id: int):
    data = require_json_body()
    item = ProductService(get_db_conn()).update_product(product_id, data)
    return jsonify({"item": item})


@products_bp.delete("/api/products/<int:product_id>")
def delete_product(product_id: int):
    result = ProductService(get_db_conn()).delete_or_archive_product(product_id)
    return jsonify(result)
