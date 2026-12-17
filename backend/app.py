"""Flask application factory serving Person 2 APIs and built React SPA."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from flask import Flask, jsonify, send_from_directory
from flask_cors import CORS

from backend.config import get_cloud_database_url, get_database_path
from backend.db.connection import init_db
from backend.errors import AppError
from backend.routes import close_db_conn, get_db_conn
from backend.routes.billing import billing_bp
from backend.routes.customers import customers_bp
from backend.routes.inventory import inventory_bp
from backend.routes.products import products_bp
from backend.routes.purchases import purchases_bp
from backend.routes.reports import reports_bp
from backend.routes.sync import sync_bp

FRONTEND_DIST_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"


def create_app(test_config: dict[str, Any] | None = None) -> Flask:
    """Create and configure the Flask application instance."""
    app = Flask(__name__, static_folder=None)
    app.config["DATABASE_PATH"] = get_database_path()
    app.config["CLOUD_DATABASE_URL"] = get_cloud_database_url()

    if test_config:
        app.config.update(test_config)

    CORS(app, resources={r"/api/*": {"origins": "*"}})
    init_db(app.config["DATABASE_PATH"])

    app.teardown_appcontext(close_db_conn)
    app.register_blueprint(products_bp)
    app.register_blueprint(inventory_bp)
    app.register_blueprint(purchases_bp)
    app.register_blueprint(reports_bp)
    app.register_blueprint(sync_bp)
    app.register_blueprint(customers_bp)
    app.register_blueprint(billing_bp)

    @app.errorhandler(AppError)
    def handle_app_error(err: AppError):
        return jsonify({"error": {"code": err.code, "message": err.message}}), err.status_code

    @app.errorhandler(ValueError)
    def handle_value_error(err: ValueError):
        return jsonify({"error": {"code": "VALIDATION_ERROR", "message": str(err)}}), 422

    @app.get("/api/health")
    def health_check():
        get_db_conn().execute("SELECT 1 FROM products LIMIT 1").fetchone()
        return jsonify({"status": "ok", "database": "ready"})

    @app.get("/")
    @app.get("/<path:path>")
    def serve_frontend(path: str = ""):
        if path.startswith("api/"):
            return (
                jsonify({"error": {"code": "NOT_FOUND", "message": "API endpoint not found"}}),
                404,
            )
        if FRONTEND_DIST_DIR.exists():
            candidate = FRONTEND_DIST_DIR / path
            if path and candidate.is_file():
                return send_from_directory(FRONTEND_DIST_DIR, path)
            index_file = FRONTEND_DIST_DIR / "index.html"
            if index_file.is_file():
                return send_from_directory(FRONTEND_DIST_DIR, "index.html")
        return jsonify({"status": "backend_ready", "message": "Build frontend/dist to serve UI."})

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(host="127.0.0.1", port=5000, debug=False)
