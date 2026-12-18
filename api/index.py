"""Vercel serverless entry point for the Flask API."""

from __future__ import annotations

import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parent.parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app import create_app  # noqa: E402
from backend.config import get_database_path  # noqa: E402
from backend.db.seed import seed_database  # noqa: E402

# On Vercel the database lives in /tmp and is temporary. Seed it on cold start.
seed_database(db_path=get_database_path(), reset=False)
app = create_app()
