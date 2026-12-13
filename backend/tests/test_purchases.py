"""TDD tests for SupplierService and PurchaseService."""

from __future__ import annotations

import pytest
from backend.errors import ValidationError
from backend.services.inventory_service import InventoryService
from backend.services.product_service import ProductService
from backend.services.purchase_service import PurchaseService
from backend.services.supplier_service import SupplierService


def test_supplier_crud_and_purchase_stock_increment(db_conn) -> None:
    prod_svc = ProductService(db_conn)
    sup_svc = SupplierService(db_conn)
    pur_svc = PurchaseService(db_conn)
    inv_svc = InventoryService(db_conn)

    supplier = sup_svc.create_supplier(
        {"name": "Metro Wholesale", "phone": "9876543210", "gstin": "32AABCU9603R1ZM"}
    )
    updated_sup = sup_svc.update_supplier(supplier["id"], {"phone": "9876500000"})
    assert updated_sup["phone"] == "9876500000"
    assert len(sup_svc.list_suppliers(search="Metro")) == 1

    product = prod_svc.create_product(
        {
            "sku": "SKU-PUR-1",
            "name": "Olive Oil 1L",
            "category_id": 1,
            "unit": "ltr",
            "cost_price": 500.0,
            "selling_price": 620.0,
            "gst_rate": 12.0,
            "stock_qty": 5,
            "reorder_level": 10,
        }
    )

    purchase = pur_svc.create_purchase(
        {
            "supplier_id": supplier["id"],
            "supplier_invoice_no": "SUP-889",
            "purchase_date": "2026-12-12",
            "payment_status": "PAID",
            "items": [
                {
                    "product_id": product["id"],
                    "quantity": 10,
                    "unit_cost": 480.0,
                    "gst_rate": 12.0,
                }
            ],
        }
    )

    assert purchase["purchase_no"].startswith("PO-")
    assert purchase["subtotal"] == 4800.0
    assert purchase["tax_amount"] == 576.0
    assert purchase["total_amount"] == 5376.0
    assert len(pur_svc.list_purchases(supplier_id=supplier["id"], date_from="2026-12-01")) == 1

    updated_prod = prod_svc.get_product(product["id"])
    assert updated_prod["stock_qty"] == 15

    movements = inv_svc.list_stock_movements(product_id=product["id"])
    assert movements[0]["movement_type"] == "PURCHASE"
    assert movements[0]["quantity_delta"] == 10
    assert movements[0]["balance_after"] == 15


def test_purchase_requires_at_least_one_item(db_conn) -> None:
    sup_svc = SupplierService(db_conn)
    pur_svc = PurchaseService(db_conn)
    supplier = sup_svc.create_supplier({"name": "Alpha Traders", "phone": "9000000001"})

    with pytest.raises(ValidationError):
        pur_svc.create_purchase(
            {
                "supplier_id": supplier["id"],
                "purchase_date": "2026-12-12",
                "payment_status": "PAID",
                "items": [],
            }
        )
