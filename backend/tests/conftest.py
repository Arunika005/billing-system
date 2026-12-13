"""Shared pytest fixtures providing isolated temporary SQLite databases and Flask clients."""

from __future__ import annotations

import sqlite3
from pathlib import Path

import pytest
from backend.db.connection import connect_db, init_db, new_sync_uuid, utc_now_iso


@pytest.fixture
def db_path(tmp_path: Path) -> Path:
    """Create a fresh initialized SQLite database for a single test."""
    path = tmp_path / "test_supermarket.db"
    init_db(path)
    return path


@pytest.fixture
def db_conn(db_path: Path) -> sqlite3.Connection:
    """Provide an open SQLite connection with a default category seeded."""
    conn = connect_db(db_path)
    now = utc_now_iso()
    conn.execute(
        "INSERT INTO categories (sync_uuid, name, description, updated_at) VALUES (?, ?, ?, ?)",
        (new_sync_uuid(), "Staples", "Grains, oils, flours", now),
    )
    conn.commit()
    try:
        yield conn
    finally:
        conn.close()


@pytest.fixture
def client(db_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Return a Flask test client wired to the isolated temporary SQLite database."""
    monkeypatch.setenv("SUPERMARKET_DB_PATH", str(db_path))
    monkeypatch.delenv("CLOUD_DATABASE_URL", raising=False)
    from backend.app import create_app

    app = create_app({"TESTING": True, "DATABASE_PATH": db_path})
    with app.test_client() as test_client:
        yield test_client
