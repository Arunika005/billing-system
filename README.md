# Kairali Fresh — Supermarket Billing & Inventory System (Person 2)

Production-ready local-first **Product, Inventory, Purchase & Reporting** system for small retail supermarkets (Kerala State GST `32` & INR `₹`), built on branch **`feature/product-inventory-purchase-management`**.

Designed cleanly as a **2-Mode Counter-First Astryx Neo-Ledger (`vellum-cobalt`)** application backed by Python **Flask + SQLite (`WAL`)** with a single-command launcher and explicit handoff documentation for the **Person 1** developer (**Dashboard, Billing POS & Customer Credit**).

---

## Implemented Modules (Person 2 Scope)

1. **Product Management (`ProductsPage`):**
   - Full catalog CRUD, categories, GST slabs (`0% / 5% / 12% / 18% / 28%`), unit pricing & profit margins, reorder thresholds, and safe archive-on-reference deletion (`is_active = 0`).
   - Instant bilingual search across English names, self-hosted **Noto Sans Malayalam** (`400–700`) labels, SKU, and barcode lookup (`/` or `F8` focus, `Enter` scan match).
2. **Inventory & Stock Control (`InventoryPage`):**
   - Live stock balances, cost valuation, `<Banner status="warning">` low-stock triage, and audited manual stock adjustments (`AdjustStockDrawer` / mobile `BottomSheet`).
   - Strict non-negative stock invariant enforced atomically in both `InventoryService` (`InsufficientStockError`, HTTP `409`) and SQLite `CHECK (stock_qty >= 0)`, plus immutable `stock_movements` history.
3. **Purchase & Supplier Management (`PurchasesPage`, `NewPurchasePage`, `SuppliersPage`):**
   - Wholesale vendor directory with State `32` GSTIN tracking.
   - Multi-line purchase entry with automatic GST tax calculation (`PO-YYYYMMDD-NNNN`), atomic stock increment, `PURCHASE` audit entries, and printable two-column wholesale receipt view.
4. **Reports & Store History (`ReportsPage`):**
   - `dashboard-scorecard` analytics isolating Chart.js daily sales bar & Cash/Debit/Credit doughnut charts, largest-remainder `100%` payment splits, unified transaction history, printable low-stock reorder schedules, and CSV export.
5. **Local-First Persistence & Outbox (`SyncService`):**
   - Operates 100% locally in `LOCAL_READY` mode with zero cloud credentials while logging idempotent `sync_uuid` records in `sync_outbox`.

---

## Quick Start on Your Desktop (Full Stack — Zero Cloud Needed)

Works offline out of the box on **Linux, macOS, and Windows** (`Python 3.11+` and `Node.js 22+` required).

### Option A — Single-Command Production Full Stack (`http://127.0.0.1:5000`)
Recommended for **manual end-to-end testing, HR evaluation, and verifying real SQLite persistence**:

**Linux / macOS:**
```bash
# 1. Build production React SPA into frontend/dist
cd frontend && npm install && npm run build && cd ..

# 2. Setup Python venv, auto-seed SQLite, and launch Flask + UI
python3 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt
backend/.venv/bin/python run.py
```

**Windows (PowerShell):**
```powershell
cd frontend; npm install; npm run build; cd ..
python -m venv backend\.venv
backend\.venv\Scripts\pip install -r backend\requirements.txt
backend\.venv\Scripts\python run.py
```

Open **http://127.0.0.1:5000** in your browser.  
`run.py` automatically creates `backend/instance/supermarket.db`, seeds 24 Kerala supermarket SKUs, 4 GST-registered suppliers, purchase orders, stock movements, and 7 days of Cash/Debit/Credit transactions, and serves the React UI. Confirm the top-right badge shows **`Local Ready`** (not `Demo Mode`).

### Option B — Developer Mode with Live Frontend Hot Reload (`http://localhost:5173`)
Recommended for **Person 1** while developing new billing/dashboard screens (`vite.config.ts` proxies `/api/*` to Flask `:5000`):
- **Terminal 1 (Backend):** `backend/.venv/bin/python run.py` (keeps Flask + SQLite running on `127.0.0.1:5000`)
- **Terminal 2 (Frontend):** `cd frontend && npm run dev` -> open **http://localhost:5173**

### Resetting Sample Database Anytime
```bash
backend/.venv/bin/python -m backend.db.seed --reset
```

---

## Manual Full-Stack Test Walkthrough (Human QA)

1. **Health & Live Connection:** Visit `http://127.0.0.1:5000/api/health` -> verify `{"status": "ok", "database": "ready"}`. In the app header, verify **`Local Ready`** status dot (`Sync` drawer shows SQLite local mode) and **only** Person 2's 5 tabs (`Products`, `Inventory`, `Purchases`, `Suppliers`, `Reports`).
2. **Product Catalog (`Products`):**
   - Press `/` to focus search -> type `മട്ട` or `Matta` or barcode `890143000202` -> press `Enter` -> SKU inspector opens.
   - Click **Add Product** (or press `n`), create a test SKU, press `F5` to refresh browser -> confirm it persists in SQLite.
3. **Inventory & Negative-Stock Guard (`Inventory`):**
   - Switch tabs (`All Stock`, `Low Stock`, `Out of Stock`, `Movement Audit`).
   - Open **Adjust** (`F2`), enter `-9999` -> verify **"Save Adjustment"** disables cleanly (`Resulting stock cannot go below 0.`). Enter `+5` with a reason -> save and verify the ledger + `Movement Audit` balance update.
4. **Purchases & Suppliers (`Suppliers`, `Purchases`):**
   - Click **`8 Low` -> Reorder** (or `Purchases -> Record Purchase`), submit a multi-item purchase -> confirm purchase order receipt renders with State `32` GSTIN and product `stock_qty` increased on `Inventory`.
5. **Reports & Exports (`Reports`):**
   - Filter date range (`Today`, `Last 7 Days`), verify `100%` Cash/Debit/Credit split, click **Low-Stock Report -> Export CSV** to verify downloadable backend CSV.

---

## Verification & Quality Gates

```bash
# Backend pytest suite (94%+ coverage) & Ruff lint
cd backend && .venv/bin/pytest -v --cov=. --cov-report=term-missing && .venv/bin/ruff check .

# Frontend TypeScript check, Vitest TDD suite, Astryx doctor & production build
cd frontend && npx tsc --noEmit && npm test && npm run build && npx astryx doctor --built dist
```

---

## Documentation & Person 1 Handoff

- **[Person 1 Developer Handoff & Integration Contract](docs/integration-contract.md)** — Step-by-step guide, pre-provisioned SQLite tables (`customers`, `sales`, `sale_items`, `customer_payments`), `InventoryService.deduct_stock_for_sale(...)` checkout transaction hook, reusable endpoints, and `AppFrame` routing instructions for Person 1.
- **[Product Requirements (PRD)](docs/PRD.md)**
- **[System Architecture](docs/ARCHITECTURE.md)**
- **[Design System (`vellum-cobalt`)](docs/DESIGN.md)**
- **[Engineering & TDD Rules](docs/RULES.md)**
