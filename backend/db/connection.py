"""SQLite connection management, transaction guard, and outbox helpers."""

from __future__ import annotations

import json
import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import UTC, datetime
from pathlib import Path
from typing import Any
from uuid import uuid4

SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"


def utc_now_iso() -> str:
    """Return current UTC timestamp in ISO-8601 format."""
    return datetime.now(UTC).replace(microsecond=0).isoformat()


def new_sync_uuid() -> str:
    """Generate a globally unique identifier for outbox/sync tracking."""
    return str(uuid4())


def connect_db(db_path: Path | str) -> sqlite3.Connection:
    """Open a SQLite connection with foreign keys and WAL mode enabled."""
    path_obj = Path(db_path)
    path_obj.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path_obj), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    return conn


def init_db(db_path: Path | str) -> None:
    """Apply the SQLite DDL schema idempotently."""
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    conn = connect_db(db_path)
    try:
        conn.executescript(schema_sql)
        conn.commit()
    finally:
        conn.close()


@contextmanager
def transaction(conn: sqlite3.Connection) -> Iterator[sqlite3.Connection]:
    """Execute a block inside an atomic SQLite transaction."""
    try:
        conn.execute("BEGIN IMMEDIATE;")
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise


def enqueue_outbox(
    conn: sqlite3.Connection,
    *,
    entity_type: str,
    entity_uuid: str,
    operation: str,
    payload: dict[str, Any],
) -> None:
    """Append a change record to sync_outbox within the caller's transaction."""
    conn.execute(
        """
        INSERT INTO sync_outbox (
            entity_type, entity_uuid, operation, payload_json, status, created_at
        )
        VALUES (?, ?, ?, ?, 'PENDING', ?)
        """,
        (entity_type, entity_uuid, operation, json.dumps(payload, default=str), utc_now_iso()),
    )
