"""TDD tests for local-first outbox queuing and SyncService behavior."""

from __future__ import annotations

from backend.services.product_service import ProductService
from backend.services.sync_service import SyncService


def test_writes_enqueue_outbox_and_sync_service_runs_in_local_mode(db_conn, db_path) -> None:
    prod_svc = ProductService(db_conn)
    prod_svc.create_product(
        {
            "sku": "SKU-SYNC-1",
            "name": "Sync Test Salt 1kg",
            "category_id": 1,
            "unit": "pack",
            "cost_price": 18.0,
            "selling_price": 24.0,
            "gst_rate": 0.0,
            "stock_qty": 12,
        }
    )

    sync_svc = SyncService(db_path=db_path, cloud_url=None)
    status = sync_svc.get_status()
    assert status["mode"] == "LOCAL_READY"
    assert status["cloud_configured"] is False
    assert status["pending_count"] >= 1

    after = sync_svc.sync_now()
    assert after["mode"] == "LOCAL_READY"
    assert after["last_error"] is None
