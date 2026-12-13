"""Realistic sample supermarket dataset seeder for local pilot testing and HR demo."""

from __future__ import annotations

import argparse
from datetime import UTC, datetime, timedelta
from pathlib import Path

from backend.config import get_database_path
from backend.db.connection import connect_db, init_db, new_sync_uuid
from backend.services.inventory_service import InventoryService
from backend.services.product_service import ProductService
from backend.services.purchase_service import PurchaseService
from backend.services.supplier_service import SupplierService

CATEGORIES = [
    ("Dairy & Bakery", "Milk, curd, butter, paneer, bread"),
    ("Grains & Staples", "Rice, atta, dals, cooking oils, sugar"),
    ("Beverages", "Tea, coffee, juices, mineral water"),
    ("Snacks & Biscuits", "Biscuits, namkeen, noodles, chocolates"),
    ("Personal Care", "Soaps, toothpaste, shampoo"),
    ("Household", "Detergents, dishwash, cleaners"),
]

PRODUCTS = [
    ("SKU-DAI-001", "890143000101", "Milma Toned Milk 500ml",
     "Dairy & Bakery", "pack", 24.0, 28.0, 0.0, 48, 15),
    ("SKU-DAI-002", "890143000102", "Milma Fresh Curd 400g",
     "Dairy & Bakery", "pack", 28.0, 34.0, 5.0, 6, 12),
    ("SKU-DAI-003", "890143000103", "Milma Pure Ghee 200ml",
     "Dairy & Bakery", "pack", 126.0, 148.0, 12.0, 0, 8),
    ("SKU-DAI-004", "890143000104", "Elite Milk Bread 400g",
     "Dairy & Bakery", "pack", 36.0, 45.0, 0.0, 18, 10),
    ("SKU-STP-001", "890143000201", "Pavizham Jaya Rice 10kg",
     "Grains & Staples", "pack", 510.0, 585.0, 5.0, 22, 8),
    ("SKU-STP-002", "890143000202", "Palakkad Matta Rice 5kg",
     "Grains & Staples", "pack", 252.0, 295.0, 5.0, 28, 10),
    ("SKU-STP-003", "890143000203", "Nirapara Puttu Podi 1kg",
     "Grains & Staples", "kg", 64.0, 78.0, 5.0, 7, 12),
    ("SKU-STP-004", "890143000204", "Kera Pure Coconut Oil 1L",
     "Grains & Staples", "ltr", 205.0, 235.0, 5.0, 34, 15),
    ("SKU-STP-005", "890143000205", "Eastern Kashmiri Chilli 200g",
     "Grains & Staples", "pack", 95.0, 115.0, 5.0, 55, 20),
    ("SKU-STP-006", "890143000206", "Whole Toor Dal 1kg",
     "Grains & Staples", "kg", 128.0, 152.0, 0.0, 9, 15),
    ("SKU-BEV-001", "890143000301", "Kanan Devan Tea Dust 500g",
     "Beverages", "pack", 154.0, 185.0, 5.0, 19, 10),
    ("SKU-BEV-002", "890143000302", "Bru Roast Coffee 200g",
     "Beverages", "pack", 165.0, 198.0, 18.0, 4, 8),
    ("SKU-BEV-003", "890143000303", "Frooti Mango Drink 1L",
     "Beverages", "ltr", 62.0, 75.0, 12.0, 26, 10),
    ("SKU-BEV-004", "890143000304", "Bisleri Mineral Water 1L",
     "Beverages", "ltr", 14.0, 20.0, 18.0, 72, 24),
    ("SKU-SNK-001", "890143000401", "Nendran Banana Chips 200g",
     "Snacks & Biscuits", "pack", 76.0, 95.0, 12.0, 40, 15),
    ("SKU-SNK-002", "890143000402", "Elite Dates & Carrot Cake 300g",
     "Snacks & Biscuits", "pack", 110.0, 135.0, 5.0, 5, 12),
    ("SKU-SNK-003", "890143000403", "Britannia Good Day 200g",
     "Snacks & Biscuits", "pack", 28.0, 35.0, 18.0, 24, 10),
    ("SKU-SNK-004", "890143000404", "Maggi Masala Noodles 280g",
     "Snacks & Biscuits", "pcs", 48.0, 58.0, 18.0, 30, 12),
    ("SKU-PER-001", "890143000501", "Chandrika Ayurvedic Soap 125g",
     "Personal Care", "pcs", 34.0, 42.0, 18.0, 32, 12),
    ("SKU-PER-002", "890143000502", "Medimix Classic Soap 125g",
     "Personal Care", "pcs", 36.0, 45.0, 18.0, 0, 10),
    ("SKU-PER-003", "890143000503", "Colgate Strong Teeth 200g",
     "Personal Care", "pcs", 88.0, 110.0, 18.0, 14, 8),
    ("SKU-HOU-001", "890143000601", "Ujala Liquid Supreme 250ml",
     "Household", "pack", 72.0, 88.0, 18.0, 17, 10),
    ("SKU-HOU-002", "890143000602", "Exo Dishwash Round Bar 500g",
     "Household", "pcs", 44.0, 54.0, 18.0, 8, 10),
    ("SKU-HOU-003", "890143000603", "Harpic Power Plus 500ml",
     "Household", "pcs", 82.0, 102.0, 18.0, 21, 10),
]

SUPPLIERS = [
    (
        "Thrissur Millers & Oils Co.",
        "9847101010",
        "orders@thrissurmillers.in",
        "32AABCT1234F1Z5",
        "Swaraj Round West, Thrissur",
    ),
    (
        "Cochin Dairy & Cold Chain",
        "9847202020",
        "supply@cochindairy.in",
        "32AADCK5678G1Z2",
        "Edappally Bypass, Kochi",
    ),
    (
        "Malabar Grains & Spices Pvt Ltd",
        "9847303030",
        "sales@malabargrains.in",
        "32AAECM9012H1Z8",
        "Market Road, Ernakulam",
    ),
    (
        "Travancore FMCG Agencies",
        "9847404040",
        "dispatch@travancorefmcg.in",
        "32AAHFT3456J1Z1",
        "Chalai Bazaar, Thiruvananthapuram",
    ),
]


def seed_database(db_path: Path | None = None, *, reset: bool = False) -> None:
    """Populate the local SQLite database with sample supermarket data."""
    target_path = db_path or get_database_path()
    if reset and target_path.exists():
        target_path.unlink()

    init_db(target_path)
    conn = connect_db(target_path)
    try:
        existing_products = conn.execute("SELECT COUNT(*) AS cnt FROM products").fetchone()["cnt"]
        if existing_products > 0 and not reset:
            return

        prod_svc = ProductService(conn)
        sup_svc = SupplierService(conn)
        pur_svc = PurchaseService(conn)
        inv_svc = InventoryService(conn)

        cat_ids: dict[str, int] = {}
        for name, desc in CATEGORIES:
            cat = prod_svc.create_category(name, desc)
            cat_ids[name] = int(cat["id"])

        product_ids: dict[str, int] = {}
        for sku, barcode, name, cat_name, unit, cost, sell, gst, qty, reorder in PRODUCTS:
            created = prod_svc.create_product(
                {
                    "sku": sku,
                    "barcode": barcode,
                    "name": name,
                    "category_id": cat_ids[cat_name],
                    "unit": unit,
                    "cost_price": cost,
                    "selling_price": sell,
                    "gst_rate": gst,
                    "stock_qty": qty,
                    "reorder_level": reorder,
                }
            )
            product_ids[sku] = int(created["id"])

        sup_ids: list[int] = []
        for name, phone, email, gstin, address in SUPPLIERS:
            sup = sup_svc.create_supplier(
                {
                    "name": name,
                    "phone": phone,
                    "email": email,
                    "gstin": gstin,
                    "address": address,
                }
            )
            sup_ids.append(int(sup["id"]))

        today = datetime.now(UTC).date()
        pur_svc.create_purchase(
            {
                "supplier_id": sup_ids[2],
                "supplier_invoice_no": "MG-2026-104",
                "purchase_date": (today - timedelta(days=3)).isoformat(),
                "payment_status": "PAID",
                "notes": "Weekly Jaya and Matta rice replenishment",
                "items": [
                    {
                        "product_id": product_ids["SKU-STP-001"],
                        "quantity": 10,
                        "unit_cost": 510.0,
                        "gst_rate": 5.0,
                    },
                    {
                        "product_id": product_ids["SKU-STP-002"],
                        "quantity": 12,
                        "unit_cost": 252.0,
                        "gst_rate": 5.0,
                    },
                ],
            }
        )
        pur_svc.create_purchase(
            {
                "supplier_id": sup_ids[0],
                "supplier_invoice_no": "TM-2026-812",
                "purchase_date": (today - timedelta(days=1)).isoformat(),
                "payment_status": "PENDING",
                "notes": "Nendran chips and mineral water delivery",
                "items": [
                    {
                        "product_id": product_ids["SKU-BEV-004"],
                        "quantity": 24,
                        "unit_cost": 14.0,
                        "gst_rate": 18.0,
                    },
                    {
                        "product_id": product_ids["SKU-SNK-001"],
                        "quantity": 15,
                        "unit_cost": 76.0,
                        "gst_rate": 12.0,
                    },
                ],
            }
        )

        inv_svc.adjust_stock(product_ids["SKU-DAI-004"], -2, "Damaged packaging write-off")

        now_iso = datetime.now(UTC).replace(microsecond=0).isoformat()
        conn.execute(
            """
            INSERT INTO customers (sync_uuid, name, phone, credit_balance, created_at, updated_at)
            VALUES (?, 'Ananya Menon', '9895001122', 340.0, ?, ?)
            """,
            (new_sync_uuid(), now_iso, now_iso),
        )
        cust_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]

        sample_sales = [
            (6, "INV-2026-1001", None, "CASH", 1420.0, 71.0, 1491.0, 1491.0, 0.0),
            (5, "INV-2026-1002", None, "DEBIT", 2180.0, 152.0, 2332.0, 2332.0, 0.0),
            (4, "INV-2026-1003", cust_id, "CREDIT", 680.0, 34.0, 714.0, 374.0, 340.0),
            (3, "INV-2026-1004", None, "CASH", 1850.0, 110.0, 1960.0, 1960.0, 0.0),
            (2, "INV-2026-1005", None, "DEBIT", 2940.0, 212.0, 3152.0, 3152.0, 0.0),
            (1, "INV-2026-1006", None, "CASH", 1620.0, 98.0, 1718.0, 1718.0, 0.0),
            (0, "INV-2026-1007", None, "DEBIT", 1190.0, 84.0, 1274.0, 1274.0, 0.0),
        ]
        for days_ago, inv_no, cid, mode, sub, tax, total, paid, cred in sample_sales:
            ts = f"{(today - timedelta(days=days_ago)).isoformat()}T11:30:00+00:00"
            conn.execute(
                """
                INSERT INTO sales (
                    sync_uuid, invoice_no, customer_id, payment_mode, subtotal,
                    tax_amount, total_amount, paid_amount, credit_amount, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (new_sync_uuid(), inv_no, cid, mode, sub, tax, total, paid, cred, ts),
            )

        conn.execute(
            """
            INSERT INTO customer_payments (
                sync_uuid, customer_id, amount, payment_mode, notes, created_at
            )
            VALUES (?, ?, 374.0, 'CASH', 'Part settlement against INV-2026-1003', ?)
            """,
            (new_sync_uuid(), cust_id, f"{(today - timedelta(days=1)).isoformat()}T17:15:00+00:00"),
        )
        conn.commit()
    finally:
        conn.close()


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed local supermarket SQLite database.")
    parser.add_argument("--reset", action="store_true", help="Drop existing DB before seeding.")
    args = parser.parse_args()
    seed_database(reset=args.reset)


if __name__ == "__main__":
    main()
