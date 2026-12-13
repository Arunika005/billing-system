"""Flask Blueprint for Reports, Analytics, Transaction History, and CSV Exports."""

from __future__ import annotations

from flask import Blueprint, Response, jsonify, request

from backend.routes import get_db_conn
from backend.services.report_service import ReportService

reports_bp = Blueprint("reports", __name__)


@reports_bp.get("/api/reports/daily-sales")
def daily_sales_report():
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    return jsonify(ReportService(get_db_conn()).get_daily_sales_report(date_from, date_to))


@reports_bp.get("/api/reports/payment-summary")
def payment_summary_report():
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    return jsonify(ReportService(get_db_conn()).get_payment_summary(date_from, date_to))


@reports_bp.get("/api/reports/purchases")
def purchase_report():
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    raw_sid = request.args.get("supplier_id")
    supplier_id = int(raw_sid) if raw_sid and raw_sid.isdigit() else None
    return jsonify(
        ReportService(get_db_conn()).get_purchase_report(date_from, date_to, supplier_id)
    )


@reports_bp.get("/api/reports/transactions")
def transaction_history():
    tx_type = request.args.get("tx_type")
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    search = request.args.get("search")
    items = ReportService(get_db_conn()).get_transaction_history(
        tx_type=tx_type,
        date_from=date_from,
        date_to=date_to,
        search=search,
    )
    return jsonify({"items": items})


@reports_bp.get("/api/reports/low-stock")
def low_stock_report():
    return jsonify(ReportService(get_db_conn()).get_low_stock_report())


@reports_bp.get("/api/reports/export")
def export_report_csv():
    report_type = request.args.get("type", "daily-sales")
    date_from = request.args.get("date_from")
    date_to = request.args.get("date_to")
    csv_body = ReportService(get_db_conn()).export_report_csv(report_type, date_from, date_to)
    return Response(
        csv_body,
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename={report_type}-report.csv"},
    )
