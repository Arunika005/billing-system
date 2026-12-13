# Product Requirements Document (PRD) — Person 2

**Project:** Supermarket Billing Software  
**Owner:** Person 2 (Product, Inventory, Purchase & Reporting)  
**Branch:** `feature/product-inventory-purchase-management`  
**Status:** Approved Specification  

---

## 1. Purpose & Target User

Deliver a practical, fast, offline-first back-office and inventory platform for a **small retail supermarket in Kerala** (store owner, inventory clerk, and shift supervisor) designed for 8–10 hour daily use under store lighting with local INR (`₹`) pricing, Kerala State GST (`32`) supplier tracking, and everyday Kerala staple inventory.  
The application runs **100% locally** with zero cloud credentials or internet dependency for HR evaluation and daily store reliability, while maintaining a sync-ready outbox for future cloud replication.

---

## 2. Work Division & Boundaries

### Person 2 Owns (This Scope)
1. **Product Management:** Catalog CRUD, categories, barcode/SKU search, cost & selling prices, GST slabs, reorder thresholds, input validation.
2. **Inventory & Stock Management:** Real-time stock visibility, automatic stock updates from purchases and sales, low-stock alerts, manual stock adjustments, immutable stock movement history, negative-stock prevention.
3. **Purchase & Supplier Management:** Supplier directory, multi-item purchase recording, tax/total calculation, automatic stock increments, purchase history.
4. **Reports & History:** Daily sales reports, Cash/Debit/Credit payment summaries, purchase reports, unified transaction/order history, low-stock reorder reports, print & CSV export.

### Person 1 Owns (Integration Boundary)
- Dashboard summary view, POS Billing & Invoice checkout, Customer directory, Customer Credit & Payment collection.
- Integration happens strictly through the shared SQLite schema and `InventoryService.deduct_stock_for_sale(...)`.

---

## 3. Functional Requirements

### 3.1 Product Management (`FR-PROD`)
- `FR-PROD-01`: Create, view, edit, and archive/delete products with `name`, `sku` (unique), `barcode` (unique, optional), `category_id`, `unit` (`pcs`, `kg`, `g`, `ltr`, `pack`), `cost_price`, `selling_price`, `gst_rate` (`0`, `5`, `12`, `18`, `28`), `stock_qty`, and `reorder_level`.
- `FR-PROD-02`: Search products instantaneously by partial name, SKU, or exact barcode scan (`Enter` key).
- `FR-PROD-03`: Reject invalid values (`cost_price < 0`, `selling_price < 0`, `stock_qty < 0`, duplicate `sku`/`barcode`, invalid `gst_rate`).
- `FR-PROD-04`: Prevent hard deletion of products referenced in sales, purchases, or stock movements; archive (`is_active = 0`) instead.

### 3.2 Inventory & Stock Management (`FR-INV`)
- `FR-INV-01`: Display current stock quantity, reorder level, stock valuation (`stock_qty * cost_price`), and status (`IN_STOCK`, `LOW_STOCK`, `OUT_OF_STOCK`).
- `FR-INV-02`: Raise low-stock alerts whenever active `stock_qty <= reorder_level` and expose live alert count in navigation.
- `FR-INV-03`: Automatically increment `stock_qty` on purchases and decrement `stock_qty` on sales inside the same database transaction.
- `FR-INV-04`: Strictly forbid negative stock (`stock_qty < 0`) at both the application service layer and SQLite `CHECK (stock_qty >= 0)` constraint.
- `FR-INV-05`: Support audited manual stock adjustments (damage, expiry, physical count) and persist every change in `stock_movements` with `quantity_delta`, `balance_after`, `movement_type`, `reference_id`, and `reason`.

### 3.3 Purchase & Supplier Management (`FR-PUR`)
- `FR-PUR-01`: Add, edit, search, and deactivate suppliers (`name`, `phone`, `email`, `gstin`, `address`).
- `FR-PUR-02`: Record multi-line purchases (`supplier_id`, `supplier_invoice_no`, `purchase_date`, line items with `product_id`, `quantity > 0`, `unit_cost >= 0`, `gst_rate`).
- `FR-PUR-03`: Auto-calculate line totals, subtotal, GST tax, and grand total; generate unique `purchase_no` (`PO-YYYYMMDD-NNNN`).
- `FR-PUR-04`: Atomically persist purchase records, increment `products.stock_qty`, and append `PURCHASE` entries to `stock_movements`.
- `FR-PUR-05`: View searchable purchase history by supplier and date range with line-item drill-down.

### 3.4 Reports & History (`FR-REP`)
- `FR-REP-01`: Generate daily sales reports (bill count, gross sales, tax collected, net sales) over preset or custom date ranges.
- `FR-REP-02`: Summarize collections across `CASH`, `DEBIT`, and `CREDIT` payment modes.
- `FR-REP-03`: Generate purchase spend reports by date range and supplier.
- `FR-REP-04`: Provide unified chronological transaction & order history (sales, purchases, customer payments).
- `FR-REP-05`: Generate actionable low-stock reorder reports with suggested restock quantities and estimated cost; support Print and CSV export.

---

## 4. Non-Functional Requirements

- **Offline-First & Zero Setup:** Runs completely locally via Python Flask + SQLite; zero external network or cloud DB required.
- **Data Integrity:** All stock and financial writes execute inside ACID SQLite transactions (`PRAGMA foreign_keys = ON`, `WAL` mode).
- **Performance:** Barcode/search queries under `50ms` on local supermarket catalog sizes (up to 10,000 SKUs).
- **Ergonomics & Accessibility:** Daylight-calibrated 3-color UI, `44px` minimum interactive targets, full keyboard navigation, WCAG 2.1 AA contrast.

---

## 5. Deliverable Milestones

1. **Prototype:** 3-color Astryx design system, navigation shell, and interactive frontend screens for all 4 Person 2 modules.
2. **Pilot Model:** Live Flask REST APIs, transactional SQLite services, and complete frontend-to-backend integration.
3. **Sample Data & Verification:** Seeded supermarket dataset (`backend/db/seed.py`), 80%+ automated test coverage, lint/typecheck clean, and HR-ready single-command startup.
