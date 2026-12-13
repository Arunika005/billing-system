"""TDD tests for supermarket seed data script."""

from __future__ import annotations

from pathlib import Path

from backend.db.connection import connect_db
from backend.db.seed import seed_database


def test_seed_database_populates_supermarket_dataset_idempotently(tmp_path: Path) -> None:
    db_file = tmp_path / "seeded.db"
    seed_database(db_path=db_file, reset=True)

    conn = connect_db(db_file)
    try:
        prod_count = conn.execute("SELECT COUNT(*) FROM products").fetchone()[0]
        sup_count = conn.execute("SELECT COUNT(*) FROM suppliers").fetchone()[0]
        pur_count = conn.execute("SELECT COUNT(*) FROM purchases").fetchone()[0]
        sales_count = conn.execute("SELECT COUNT(*) FROM sales").fetchone()[0]
        low_count = conn.execute(
            "SELECT COUNT(*) FROM products WHERE is_active = 1 AND stock_qty <= reorder_level"
        ).fetchone()[0]
    finally:
        conn.close()

    assert prod_count == 24
    assert sup_count == 4
    assert pur_count == 2
    assert sales_count == 7
    assert low_count >= 5

    # Re-running without reset must be a safe no-op
    seed_database(db_path=db_file, reset=False)
    conn2 = connect_db(db_file)
    try:
        assert conn2.execute("SELECT COUNT(*) FROM products").fetchone()[0] == 24
    finally:
        conn2.close()
