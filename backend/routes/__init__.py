"""Flask Blueprint helpers for request-scoped SQLite connections."""

from __future__ import annotations

import sqlite3
from typing import Any

from flask import current_app, g, request

from backend.db.connection import connect_db
from backend.errors import ValidationError


def get_db_conn() -> sqlite3.Connection:
    """Return a request-scoped SQLite connection, creating it on first access."""
    conn: sqlite3.Connection | None = getattr(g, "db_conn", None)
    if conn is None:
        conn = connect_db(current_app.config["DATABASE_PATH"])
        g.db_conn = conn
    return conn


def close_db_conn(_exc: BaseException | None = None) -> None:
    """Close the request-scoped SQLite connection at teardown."""
    conn: sqlite3.Connection | None = getattr(g, "db_conn", None)
    if conn is not None:
        conn.close()
        g.db_conn = None


def require_json_body() -> dict[str, Any]:
    """Parse and validate a JSON object body from the incoming Flask request."""
    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        raise ValidationError("Request body must be a valid JSON object.")
    return data
