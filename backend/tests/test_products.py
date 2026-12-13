"""TDD tests for Product Management service and validation rules."""

from __future__ import annotations

import pytest
from backend.errors import ConflictError, NotFoundError, ValidationError
from backend.services.product_service import ProductService


def test_create_update_and_search_product(db_conn) -> None:
    svc = ProductService(db_conn)
    cat = svc.create_category("Dairy", "Milk and curd")
    assert len(svc.list_categories()) == 2

    created = svc.create_product(
        {
            "sku": "sku-rice-01",
            "barcode": "890123450001",
            "name": "Basmati Rice 5kg",
            "category_id": cat["id"],
            "unit": "pack",
            "cost_price": 420.0,
            "selling_price": 495.0,
            "gst_rate": 5.0,
            "stock_qty": 25,
            "reorder_level": 10,
        }
    )

    assert created["sku"] == "SKU-RICE-01"
    assert created["stock_qty"] == 25
    assert svc.get_product_by_code("890123450001")["id"] == created["id"]
    assert len(svc.list_products(search="Basmati", category_id=cat["id"])) == 1
    assert len(svc.list_products(search="SKU-RICE")) == 1

    updated = svc.update_product(created["id"], {"selling_price": 510.0})
    assert updated["selling_price"] == 510.0


def test_duplicate_sku_or_barcode_raises_conflict(db_conn) -> None:
    svc = ProductService(db_conn)
    svc.create_product(
        {
            "sku": "SKU-DUP-1",
            "barcode": "8909990001",
            "name": "Item A",
            "category_id": 1,
            "unit": "pcs",
            "cost_price": 10.0,
            "selling_price": 15.0,
            "gst_rate": 5.0,
        }
    )

    with pytest.raises(ConflictError):
        svc.create_product(
            {
                "sku": "SKU-DUP-1",
                "name": "Item B",
                "category_id": 1,
                "unit": "pcs",
                "cost_price": 10.0,
                "selling_price": 15.0,
                "gst_rate": 5.0,
            }
        )


def test_rejects_negative_price_invalid_gst_and_bad_unit(db_conn) -> None:
    svc = ProductService(db_conn)
    with pytest.raises(ValidationError):
        svc.create_product(
            {
                "sku": "SKU-BAD-1",
                "name": "Bad Price",
                "category_id": 1,
                "unit": "pcs",
                "cost_price": -5.0,
                "selling_price": 10.0,
                "gst_rate": 5.0,
            }
        )

    with pytest.raises(ValidationError):
        svc.create_product(
            {
                "sku": "SKU-BAD-2",
                "name": "Bad GST",
                "category_id": 1,
                "unit": "pcs",
                "cost_price": 5.0,
                "selling_price": 10.0,
                "gst_rate": 14.0,
            }
        )

    with pytest.raises(ValidationError):
        svc.create_product(
            {
                "sku": "SKU-BAD-3",
                "name": "Bad Unit",
                "category_id": 1,
                "unit": "crate",
                "cost_price": 5.0,
                "selling_price": 10.0,
                "gst_rate": 5.0,
            }
        )


def test_deletes_unreferenced_and_archives_referenced_products(db_conn) -> None:
    svc = ProductService(db_conn)
    unreferenced = svc.create_product(
        {
            "sku": "SKU-DEL-1",
            "name": "Zero Stock Temp Item",
            "category_id": 1,
            "unit": "pcs",
            "cost_price": 10.0,
            "selling_price": 12.0,
            "gst_rate": 0.0,
            "stock_qty": 0,
        }
    )
    del_outcome = svc.delete_or_archive_product(unreferenced["id"])
    assert del_outcome["action"] == "deleted"
    with pytest.raises(NotFoundError):
        svc.get_product(unreferenced["id"])

    referenced = svc.create_product(
        {
            "sku": "SKU-ARCH-1",
            "name": "Opening Stock Item",
            "category_id": 1,
            "unit": "pcs",
            "cost_price": 20.0,
            "selling_price": 25.0,
            "gst_rate": 5.0,
            "stock_qty": 10,
        }
    )
    arch_outcome = svc.delete_or_archive_product(referenced["id"])
    assert arch_outcome["action"] == "archived"
    assert svc.list_products(include_inactive=False) == []
    assert len(svc.list_products(include_inactive=True)) == 1
