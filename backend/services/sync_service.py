"""Local-first sync outbox status and optional future Cloud PostgreSQL synchronization."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from backend.db.connection import connect_db, utc_now_iso


class SyncService:
    """Reports local outbox queue health and supports optional cloud sync when configured."""

    def __init__(self, *, db_path: Path | str, cloud_url: str | None = None) -> None:
        self.db_path = Path(db_path)
        self.cloud_url = cloud_url.strip() if cloud_url else None

    def get_status(self) -> dict[str, Any]:
        """Return current local-first and optional cloud sync status."""
        conn = connect_db(self.db_path)
        try:
            pending_row = conn.execute(
                "SELECT COUNT(*) AS cnt FROM sync_outbox WHERE status = 'PENDING'"
            ).fetchone()
            pending_count = int(pending_row["cnt"] or 0)

            last_sync_row = conn.execute(
                "SELECT value FROM sync_state WHERE key = 'last_synced_at'"
            ).fetchone()
            last_err_row = conn.execute(
                "SELECT value FROM sync_state WHERE key = 'last_error'"
            ).fetchone()
        finally:
            conn.close()

        if not self.cloud_url:
            mode = "LOCAL_READY"
        elif pending_count > 0:
            mode = "OFFLINE_QUEUED"
        else:
            mode = "CLOUD_SYNCED"

        return {
            "mode": mode,
            "cloud_configured": bool(self.cloud_url),
            "pending_count": pending_count,
            "last_synced_at": last_sync_row["value"] if last_sync_row else None,
            "last_error": last_err_row["value"] if last_err_row else None,
        }

    def sync_now(self) -> dict[str, Any]:
        """Run a sync check; in local HR mode records a clean check without failing."""
        if not self.cloud_url:
            conn = connect_db(self.db_path)
            try:
                conn.execute("DELETE FROM sync_state WHERE key = 'last_error'")
                conn.execute(
                    """
                    INSERT INTO sync_state (key, value) VALUES ('last_checked_at', ?)
                    ON CONFLICT(key) DO UPDATE SET value = excluded.value
                    """,
                    (utc_now_iso(),),
                )
                conn.commit()
            finally:
                conn.close()
            return self.get_status()

        # Future Cloud PostgreSQL adapter hook when CLOUD_DATABASE_URL is configured.
        return self.get_status()
