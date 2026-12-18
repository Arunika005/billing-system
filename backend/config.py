"""Application configuration and domain constants."""

from __future__ import annotations

import os
import tempfile
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DEFAULT_DB_PATH = BASE_DIR / "instance" / "supermarket.db"

ALLOWED_GST_RATES: tuple[float, ...] = (0.0, 5.0, 12.0, 18.0, 28.0)
ALLOWED_UNITS: tuple[str, ...] = ("pcs", "kg", "g", "ltr", "pack")
PAYMENT_MODES: tuple[str, ...] = ("CASH", "DEBIT", "CREDIT")
PURCHASE_PAYMENT_STATUSES: tuple[str, ...] = ("PAID", "PENDING", "PARTIAL")
MOVEMENT_TYPES: tuple[str, ...] = ("PURCHASE", "SALE", "ADJUSTMENT", "RETURN")

DEFAULT_CURRENCY_CODE = "INR"
DEFAULT_CURRENCY_SYMBOL = "₹"
DEFAULT_REORDER_LEVEL = 10


def get_database_path() -> Path:
    """Resolve the active SQLite database path from environment or default."""
    env_path = os.environ.get("SUPERMARKET_DB_PATH")
    if env_path:
        return Path(env_path)
    if os.environ.get("VERCEL"):
        # Vercel functions have a read-only filesystem except for /tmp.
        return Path(tempfile.gettempdir()) / "supermarket.db"
    return DEFAULT_DB_PATH


def get_cloud_database_url() -> str | None:
    """Return optional Cloud PostgreSQL connection string if configured."""
    url = os.environ.get("CLOUD_DATABASE_URL", "").strip()
    return url or None
