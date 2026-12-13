# System Architecture — Person 2

**Scope:** Frontend-to-Backend Architecture, Local SQLite Schema, Sync-Ready Outbox, and Person 1 Integration Boundary (`docs/integration-contract.md`).

---

## 1. Directory Structure

Keep the repository flat, predictable, and free of generated junk:

```text
billing-system/
├── docs/                  # PRD, Architecture, Design System, Engineering Rules
├── frontend/              # React + TypeScript + Vite (Astryx + 21st.dev + Chart.js)
│   └── src/
│       ├── api/           # Typed REST fetch client + offline Kerala demoStore fallback
│       ├── components/    # Shell (AppFrame), Inventory, Products & Reports UI modules
│       ├── context/       # Shared WCAG 2.1.4 keyboard shortcut state
│       ├── data/          # Kerala bilingual Malayalam + English SKU lookup helpers
│       ├── pages/         # Products, Inventory, Purchases, NewPurchase, Suppliers, Reports
│       └── theme/         # Custom 3-color Astryx vellum-cobalt theme definition
├── backend/               # Python Flask API + Services + SQLite
│   ├── db/                # schema.sql, connection.py, seed.py
│   ├── routes/            # Flask Blueprints (/api/*)
│   ├── services/          # Business rules & atomic transactions
│   ├── tests/             # pytest unit & integration suite
│   ├── app.py             # Flask app factory & static SPA host
│   └── config.py          # Typed configuration & constants
└── run.py                 # Single-command local launcher (auto-init & seed)
```

---

## 2. Layered Runtime Flow

```text
Browser (Astryx + 21st.dev + Chart.js)
   │  REST JSON (/api/*)
   ▼
Flask Blueprints (backend/routes/*.py)
   │  Request validation & HTTP mapping (200/201/400/404/409/422)
   ▼
Domain Services (backend/services/*.py)
   │  Business invariants & atomic transaction(conn)
   ▼
SQLite WAL (backend/instance/supermarket.db)
   ├── Core Tables (products, categories, suppliers, purchases, stock_movements, ...)
   └── sync_outbox (atomic change queue; local-ready today, Cloud Postgres optional later)
```

- **Local-First Principle:** All reads and writes resolve directly against local SQLite. When `CLOUD_DATABASE_URL` is unset (HR/offline mode), `SyncService` operates in `LOCAL_READY` mode with zero network calls and zero error states.
- **Future Cloud Sync Hook:** Every write appends an idempotent `sync_uuid` record to `sync_outbox`. Catalog entities use Last-Write-Wins (`updated_at`); financial and stock ledgers (`purchases`, `stock_movements`, `sales`, `customer_payments`) sync append-only so stock quantities never double-count.

---

## 3. Shared SQLite Schema Contract

Every table enables `PRAGMA foreign_keys = ON`. Money defaults to INR (`₹`).

### Person 2 Owned Tables
- `categories (id, sync_uuid, name UNIQUE, description, updated_at)`
- `products (id, sync_uuid, sku UNIQUE, barcode UNIQUE, name, category_id FK, unit, cost_price CHECK >= 0, selling_price CHECK >= 0, gst_rate, stock_qty CHECK >= 0, reorder_level CHECK >= 0, is_active, created_at, updated_at)`
- `suppliers (id, sync_uuid, name, phone, email, gstin, address, is_active, created_at, updated_at)`
- `purchases (id, sync_uuid, purchase_no UNIQUE, supplier_id FK, supplier_invoice_no, purchase_date, subtotal, tax_amount, total_amount, payment_status, notes, created_at)`
- `purchase_items (id, purchase_id FK, product_id FK, quantity CHECK > 0, unit_cost CHECK >= 0, gst_rate, line_total)`
- `stock_movements (id, sync_uuid, product_id FK, movement_type, quantity_delta, balance_after CHECK >= 0, reference_type, reference_id, reason, created_at)`
- `sync_outbox (id, entity_type, entity_uuid, operation, payload_json, status, retry_count, created_at, synced_at)`

### Person 1 Boundary Tables (Defined in `schema.sql` for Cross-Module Reports)
- `customers (id, sync_uuid, name, phone UNIQUE, credit_balance CHECK >= 0, created_at, updated_at)`
- `sales (id, sync_uuid, invoice_no UNIQUE, customer_id FK, payment_mode, subtotal, tax_amount, total_amount, paid_amount, credit_amount, created_at)`
- `sale_items (id, sale_id FK, product_id FK, quantity CHECK > 0, unit_price, gst_rate, line_total)`
- `customer_payments (id, sync_uuid, customer_id FK, amount CHECK > 0, payment_mode, notes, created_at)`

---

## 4. Stock Integrity & Person 1 Integration Contract

1. **Single Stock Mutation Path:** No route or external module may `UPDATE products SET stock_qty = ...` directly. All stock changes flow through `InventoryService`:
   - Purchases call `InventoryService.adjust_stock(..., movement_type="PURCHASE", conn=conn)`.
   - Person 1's Billing checkout calls `InventoryService.deduct_stock_for_sale(sale_id=..., items=..., conn=conn)` inside the checkout transaction.
   - Manual audits/damage write-offs call `InventoryService.adjust_stock(..., movement_type="ADJUSTMENT", conn=conn)`.
2. **Negative Stock Prevention:** `InventoryService` verifies `current_qty + delta >= 0` before updating and raises `InsufficientStockError` (HTTP `409 Conflict`), rolling back the entire transaction (so multi-item bills or purchases never partially commit).
3. **API Error Envelope:** All `/api/*` errors return consistent JSON:
   ```json
   {
     "error": {
       "code": "INSUFFICIENT_STOCK",
       "message": "Product 'Basmati Rice 5kg' has 2 units available, requested 5."
     }
   }
   ```
4. **Shared Navigation Extension Point:** `AppFrame` (`frontend/src/components/Layout/AppFrame.tsx`) uses a slim `TopNav` containing only Person 2's active routes (`Products`, `Inventory`, `Purchases`, `Suppliers`, `Reports`) with no stub pages; Person 1 extends `AppRoute` and `TopNav`'s `startContent` with `Dashboard`, `Billing`, and `Customers` per `docs/integration-contract.md`.
