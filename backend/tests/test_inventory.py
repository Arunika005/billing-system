"""TDD tests for InventoryService: stock movements, low-stock alerts, and negative guards."""

from __future__ import annotations

import pytest
from backend.db.connection import transaction
from backend.errors import InsufficientStockError, ValidationError
from backend.services.inventory_service import InventoryService
from backend.services.product_service import ProductService


def test_prevents_negative_stock_on_manual_adjustment(db_conn) -> None:
    prod_svc = ProductService(db_conn)
    inv_svc = InventoryService(db_conn)

    item = prod_svc.create_product(
        {
            "sku": "SKU-INV-1",
            "name": "Toor Dal 1kg",
            "category_id": 1,
            "unit": "pack",
            "cost_price": 110.0,
            "selling_price": 135.0,
            "gst_rate": 0.0,
            "stock_qty": 5,
            "reorder_level": 10,
        }
    )

    with pytest.raises(InsufficientStockError):
        inv_svc.adjust_stock(item["id"], -6, "Damaged write-off")

    assert prod_svc.get_product(item["id"])["stock_qty"] == 5


def test_deduct_stock_for_sale_is_atomic_across_multiple_items(db_conn) -> None:
    prod_svc = ProductService(db_conn)
    inv_svc = InventoryService(db_conn)

    p1 = prod_svc.create_product(
        {
            "sku": "SKU-SALE-1",
            "name": "Milk 500ml",
            "category_id": 1,
            "unit": "pack",
            "cost_price": 24.0,
            "selling_price": 28.0,
            "gst_rate": 0.0,
            "stock_qty": 10,
            "reorder_level": 5,
        }
    )
    p2 = prod_svc.create_product(
        {
            "sku": "SKU-SALE-2",
            "name": "Butter 100g",
            "category_id": 1,
            "unit": "pack",
            "cost_price": 45.0,
            "selling_price": 55.0,
            "gst_rate": 12.0,
            "stock_qty": 2,
            "reorder_level": 5,
        }
    )

    with pytest.raises(InsufficientStockError):
        with transaction(db_conn):
            inv_svc.deduct_stock_for_sale(
                sale_id=99,
                items=[
                    {"product_id": p1["id"], "quantity": 4},
                    {"product_id": p2["id"], "quantity": 5},
                ],
                conn=db_conn,
            )

    assert prod_svc.get_product(p1["id"])["stock_qty"] == 10
    assert prod_svc.get_product(p2["id"])["stock_qty"] == 2

    with transaction(db_conn):
        deducted = inv_svc.deduct_stock_for_sale(
            sale_id=100,
            items=[{"product_id": p1["id"], "quantity": 3}],
            conn=db_conn,
        )
    assert deducted[0]["balance_after"] == 7


def test_inventory_filters_low_stock_out_of_stock_and_movements(db_conn) -> None:
    prod_svc = ProductService(db_conn)
    inv_svc = InventoryService(db_conn)

    low_item = prod_svc.create_product(
        {
            "sku": "SKU-LOW-1",
            "name": "Sugar 1kg",
            "category_id": 1,
            "unit": "kg",
            "cost_price": 40.0,
            "selling_price": 48.0,
            "gst_rate": 5.0,
            "stock_qty": 4,
            "reorder_level": 10,
        }
    )
    prod_svc.create_product(
        {
            "sku": "SKU-OUT-1",
            "name": "Rock Salt 1kg",
            "category_id": 1,
            "unit": "kg",
            "cost_price": 20.0,
            "selling_price": 25.0,
            "gst_rate": 0.0,
            "stock_qty": 0,
            "reorder_level": 5,
        }
    )
    inv_svc.adjust_stock(low_item["id"], 2, "Found shelf stock")

    all_inv = inv_svc.list_inventory()
    assert all_inv["summary"]["total_skus"] == 2
    assert all_inv["summary"]["low_stock_count"] == 1
    assert all_inv["summary"]["out_of_stock_count"] == 1
    assert len(inv_svc.list_inventory(filter_mode="low")["items"]) == 1
    assert len(inv_svc.list_inventory(filter_mode="out")["items"]) == 1
    assert len(inv_svc.list_inventory(search="Sugar")["items"]) == 1

    alerts = inv_svc.get_low_stock_products()
    assert len(alerts) == 2

    movements = inv_svc.list_stock_movements(product_id=low_item["id"], movement_type="ADJUSTMENT")
    assert len(movements) == 2
    assert movements[0]["balance_after"] == 6


def test_zero_delta_adjustment_rejected(db_conn) -> None:
    inv_svc = InventoryService(db_conn)
    with pytest.raises(ValidationError):
        inv_svc.adjust_stock(1, 0, "Invalid zero delta")
