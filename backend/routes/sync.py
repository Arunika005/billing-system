"""Flask Blueprint for local storage outbox and optional sync status endpoints."""

from __future__ import annotations

from flask import Blueprint, current_app, jsonify

from backend.services.sync_service import SyncService

sync_bp = Blueprint("sync", __name__)


def _service() -> SyncService:
    return SyncService(
        db_path=current_app.config["DATABASE_PATH"],
        cloud_url=current_app.config.get("CLOUD_DATABASE_URL"),
    )


@sync_bp.get("/api/sync/status")
def sync_status():
    return jsonify(_service().get_status())


@sync_bp.post("/api/sync/now")
def sync_now():
    return jsonify(_service().sync_now())
