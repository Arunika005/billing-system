# Person 1 Developer Handoff & Integration Contract

**Scope Split:**  
- **Person 2 (Complete & Ready for Review):** Product Catalog, Inventory & Stock Control (`InventoryService`), Purchase Orders & Wholesale Suppliers, Daily Sales / Payment / Purchase / Low-Stock Reports & History.
- **Person 1 (Remaining Work for Partner Developer):** Store Dashboard, Billing & POS Invoice Checkout, Customer Directory, and Customer Credit & Payment Collection.

Person 2's live production UI intentionally contains **only Person 2 modules** (no unfinished stub pages). All backend SQLite tables, stock-deduction transaction hooks, sync queue infrastructure, and frontend Astryx navigation extension points needed for Person 1 are already provisioned and documented below.

---

## 1. Repository Boundaries (Do Not Break Person 2)

| Layer | Person 2 Completed Files (Consume / Extend Safely) | Where Person 1 Should Add New Modules |
|---|---|---|
| **SQLite Schema** | `backend/db/schema.sql` (`categories`, `products`, `suppliers`, `purchases`, `purchase_items`, `stock_movements`, `sync_outbox`) | Same `schema.sql` **already includes** `customers`, `sales`, `sale_items`, and `customer_payments` — use these exact tables |
| **Backend Services** | `backend/services/product_service.py`, `inventory_service.py`, `purchase_service.py`, `supplier_service.py`, `report_service.py`, `sync_service.py` | Add `backend/services/billing_service.py` and `backend/services/customer_service.py` |
| **Flask Blueprints** | `backend/routes/{products,inventory,purchases,reports,sync}.py` registered in `backend/app.py` | Add `backend/routes/{dashboard,billing,customers}.py` and register them in `backend/app.py` |
| **Frontend Shell & Theme** | `frontend/src/App.tsx`, `frontend/src/components/Layout/AppFrame.tsx`, `frontend/src/theme/vellum-cobalt.theme.ts`, `frontend/src/context/ShortcutContext.tsx` | Add `DashboardPage.tsx`, `BillingPage.tsx`, `CustomersPage.tsx` under `frontend/src/pages/` and extend `AppRoute` |

---

## 2. Backend Integration Contract (Python Flask + SQLite)

### 2.1 Pre-Provisioned Person 1 Tables (`backend/db/schema.sql`)
1. **`customers`**: `id`, `sync_uuid`, `name`, `phone UNIQUE`, `credit_balance CHECK (credit_balance >= 0)`, `created_at`, `updated_at`
2. **`sales`**: `id`, `sync_uuid`, `invoice_no UNIQUE`, `customer_id FK -> customers`, `payment_mode ('CASH' | 'DEBIT' | 'CREDIT')`, `subtotal`, `tax_amount`, `total_amount`, `paid_amount`, `credit_amount`, `created_at`
3. **`sale_items`**: `id`, `sale_id FK -> sales ON DELETE CASCADE`, `product_id FK -> products`, `quantity CHECK (> 0)`, `unit_price`, `gst_rate`, `line_total`
4. **`customer_payments`**: `id`, `sync_uuid`, `customer_id FK -> customers`, `amount CHECK (> 0)`, `payment_mode ('CASH' | 'DEBIT' | 'CREDIT')`, `notes`, `created_at`

> **Important:** Person 2's Reports (`/api/reports/daily-sales`, `/api/reports/payment-summary`, `/api/reports/transactions`) already query `sales` and `customer_payments`. Writing clean records into these exact tables will automatically populate Person 2's Reports with zero extra report changes.

### 2.2 Mandatory Stock Deduction Hook on Billing Checkout
Never update `products.stock_qty` with raw SQL from a billing route. Inside a single atomic `transaction(conn)` block, call `InventoryService.deduct_stock_for_sale(...)`:

```python
from backend.db.connection import new_sync_uuid, transaction, utc_now_iso
from backend.services.inventory_service import InventoryService

with transaction(conn):
    # 1. Insert sale header into `sales` -> obtain `sale_id`
    # 2. Insert each cart row into `sale_items`
    # 3. Deduct inventory atomically & audit movement + outbox:
    InventoryService(conn).deduct_stock_for_sale(
        sale_id=sale_id,
        items=[{"product_id": row["product_id"], "quantity": row["quantity"]} for row in cart_items],
        conn=conn,
    )
    # 4. If credit_amount > 0, increment customers.credit_balance inside the same transaction
    # 5. Append `sales` and `customers` records to `sync_outbox`
```

- Raises `InsufficientStockError` (HTTP `409 Conflict`, `{"error": {"code": "INSUFFICIENT_STOCK", "message": "..."}}`) if `stock_qty - quantity < 0`, automatically rolling back the whole bill.
- Appends a `SALE` row in `stock_movements` and queues the product stock update in `sync_outbox`.

### 2.3 Flask Blueprint & Error Pattern
Follow `backend/routes/products.py` and `backend/routes/purchases.py`:
- Use `get_db_conn()` and `require_json_body()` from `backend/routes/__init__.py`.
- Raise domain errors from `backend/errors.py` (`ValidationError` -> `422`, `NotFoundError` -> `404`, `ConflictError` -> `409`) so `create_app()` formats uniform JSON errors.
- Register new blueprints in `backend/app.py`:
  ```python
  app.register_blueprint(billing_bp)
  app.register_blueprint(customers_bp)
  ```

### 2.4 Existing Person 2 APIs Ready for Person 1 to Consume
- `GET /api/products/lookup?code=<barcode_or_sku>` — instant POS barcode scanner resolution
- `GET /api/products?search=<query>` — fast live cart autocomplete search
- `GET /api/inventory/low-stock` — feeds Person 1's Dashboard low-stock summary card
- `GET /api/reports/daily-sales?date_from=...&date_to=...` — daily counter sales summary for Dashboard
- `GET /api/health` — returns `{"status": "ok", "database": "ready"}`

---

## 3. Frontend Integration Guide (`frontend/src/`)

### 3.1 Adding Person 1 Routes to `AppFrame` & `App.tsx`
1. Extend `AppRoute` in [AppFrame.tsx](file:///home/joel/Projects/Varts/billing-system/frontend/src/components/Layout/AppFrame.tsx):
   ```tsx
   export type AppRoute =
     | "dashboard"
     | "billing"
     | "customers"
     | "products"
     | "inventory"
     | "purchases"
     | "new-purchase"
     | "suppliers"
     | "reports";
   ```
2. Add crisp `<TopNavItem>` buttons for `Dashboard`, `Billing`, and `Customers` inside `AppFrame.tsx`'s `startContent` (or place `Billing` first for cashier speed).
3. Mount `<DashboardPage />`, `<BillingPage />`, and `<CustomersPage />` inside [App.tsx](file:///home/joel/Projects/Varts/billing-system/frontend/src/App.tsx), passing `onSaleCompleted={refreshGlobalStatus}` so `lowStockCount` in the `TopNav` updates immediately after checkout.
4. Keep `frontend/src/api/client.ts` structured with `requestOrDemo(...)` and `types.ts` strict (no `any`).

### 3.2 Following the Design & Accessibility Rules (`docs/DESIGN.md` & `docs/RULES.md`)
- **Theme:** Do not create separate CSS palettes; render inside `vellumCobaltTheme` (`#F6F3E8` Rice-Vellum, `#FFFDF7` Ivory Paper, `#171513` Espresso ink, `#183BF0` Electric Klein Cobalt).
- **Billing & POS Checkout (`Mode A Operational Layout`):**
  - Keep the checkout screen **strictly operational** — zero charts, zero stacked KPI card boxes, zero `HoverCard` tooltips.
  - Prioritize barcode scan focus (`/`, `F8`, `Enter` to add item), `useRowEnterShortcut` from `ShortcutContext.tsx` (never swallow native `Enter` on `<button>`/`<Link>`), and reuse `matchesBilingualProductSearch` (`keralaLocale.ts`) + `formatINR` / `roundMoney` (`format.ts`).
  - Preserve `>= 1441px` wide split vs `1366×768` Drawer/Sheet vs `<768px` `List` + `BottomSheet` responsiveness with `0px` horizontal overflow.
- **Dashboard (`Mode B Analytical Layout`):**
  - Place daily sales KPIs, bill counts, and low-stock summary tiles cleanly on `DashboardPage` following the borderless `MetadataList` + `Section` hierarchy used in `ReportAnalyticsGrid.tsx`.
- **Astryx Component Discipline:** Check `npx astryx component <Name>` before using new components, use `<Icon icon={...} />`, avoid raw `<div>` / `<span>` wrappers or hardcoded hex/px, and keep every `.tsx` file under **600 lines**.

---

## 4. Running Full-Stack Locally on Your Desktop (Person 1 Setup)

After pulling branch `feature/product-inventory-purchase-management` (or branching from it):
1. Follow **Quick Start (Option B — Developer Mode)** in [README.md](../README.md) so Flask + SQLite runs on `http://127.0.0.1:5000` (`backend/.venv/bin/python run.py`) while Vite HMR serves `http://localhost:5173` (`cd frontend && npm run dev`) with `/api/*` proxied automatically.
2. Run the **Manual Full-Stack Test Walkthrough** in [README.md](../README.md) before writing code to verify `Local Ready` mode and live SQLite persistence on your machine.
3. Reset sample seed data anytime via:
   ```bash
   backend/.venv/bin/python -m backend.db.seed --reset
   ```

---

## 5. Verification Checklist Before Merging Person 1 Work
Run all Person 2 + Person 1 gates together to confirm zero regressions:
```bash
# Backend (from backend/)
.venv/bin/pytest -v --cov=. --cov-report=term-missing && .venv/bin/ruff check .

# Frontend (from frontend/)
npx tsc --noEmit && npm test && npm run build && npx astryx doctor --built dist
```
