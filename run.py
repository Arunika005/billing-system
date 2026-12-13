"""Single-command local launcher for HR review and everyday supermarket use."""

from __future__ import annotations

from backend.app import FRONTEND_DIST_DIR, create_app
from backend.config import get_database_path
from backend.db.seed import seed_database


def main() -> None:
    """Initialize SQLite seed data if empty and launch the local Flask + SPA server."""
    db_path = get_database_path()
    seed_database(db_path=db_path, reset=False)
    app = create_app()
    has_built_ui = (FRONTEND_DIST_DIR / "index.html").is_file()
    print("Kairali Fresh Supermarket Ledger (Person 2) running at http://127.0.0.1:5000")
    print(f"Local SQLite database: {db_path}")
    if not has_built_ui:
        print("Notice: frontend/dist not found. Run 'cd frontend && npm run build' for full UI.")
    app.run(host="127.0.0.1", port=5000, debug=False)


if __name__ == "__main__":
    main()
