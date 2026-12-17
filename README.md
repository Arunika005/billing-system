# Kairali Fresh Supermarket Billing System

A local-first supermarket operations prototype for product catalogues, stock control, checkout, customer credit, purchasing, suppliers, and reports. The application uses INR (₹), supports Kerala GST rates, and runs with a local SQLite database without requiring cloud credentials.

## Features

- **Dashboard:** Live product and customer counts, today's sales and bill count, outstanding customer credit, low-stock alerts, and recent sales.
- **Products:** Create, edit, search, scan by SKU/barcode, and safely archive products that are already referenced by transactions.
- **Inventory:** Current balances, stock adjustments with reasons, movement history, low-stock alerts, and protection against negative stock.
- **Billing & Checkout:** Product search and barcode entry, quantity-managed cart, GST totals, Cash/Debit/Credit checkout, stock deduction, customer credit updates, and printable invoices. A sale and its stock/credit effects are committed atomically.
- **Customers:** Search and edit customer records, view sales and payment ledgers, track balances, and record payments with overpayment validation.
- **Purchases & Suppliers:** Manage suppliers and multi-item purchase orders; successful purchases update stock and retain purchase history.
- **Reports:** Daily sales, payment modes, purchases, transaction history, low stock, customer credit balances, CSV exports, and print views.
- **Local persistence:** Flask APIs use SQLite; sample data is seeded once for an empty database. Offline frontend demo data is available when the API cannot be reached.

## Technology

- Frontend: React 19, TypeScript, Vite, Tailwind CSS, Astryx design system
- Backend: Python, Flask
- Database: SQLite with foreign keys, WAL mode, and atomic transaction helpers
- Tests: Vitest / Testing Library and pytest; Ruff for Python linting

## Project structure

```text
backend/
  app.py                 Flask app factory and API registration
  db/                    SQLite schema, connection helpers, sample-data seeder
  routes/                JSON API endpoints
  services/              Product, inventory, billing, customer, purchase, and report logic
  tests/                 Backend service and API tests
frontend/
  src/api/               Typed API client and offline demo store
  src/components/        Shared layout and feature components
  src/pages/             Dashboard and operational screens
  src/theme/             Vellum-Cobalt design tokens and theme
docs/                    Product, architecture, design, and integration notes
run.py                   Local full-stack launcher
```

## Setup and start (Windows PowerShell)

Requirements: Python 3.11+ and Node.js 22+.

From the repository root:

```powershell
python -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Set-Location frontend
npm install
npm run build
Set-Location ..
backend\.venv\Scripts\python.exe run.py
```

Open **http://127.0.0.1:5000**. The first launch initializes `backend/instance/supermarket.db` and seeds sample products, suppliers, purchase records, stock history, customers, and sales. Later launches keep existing records and do not duplicate the seed data.

### Development mode

Start Flask from the repository root:

```powershell
backend\.venv\Scripts\python.exe run.py
```

In another terminal:

```powershell
Set-Location frontend
npm run dev
```

Open **http://localhost:5173**. Vite proxies `/api` requests to Flask on port 5000.

## Demonstration workflow

1. Start on **Dashboard** and review today's sales, transaction count, customer credit, and low-stock products.
2. Open **Products** to search the sample catalogue or create a product. Set opening stock on the product form, or adjust it from **Inventory**.
3. Open **Suppliers** and **Purchases** to select a supplier, add one or more products, save a purchase, and verify stock increases in Inventory.
4. Open **Customers** to create a sample customer and view the credit ledger.
5. Open **Billing**, add a product, adjust cart quantities, choose Cash or Debit, then complete checkout and print the invoice.
6. For a credit sale, choose **Credit**, select the customer, and complete checkout. Confirm that stock falls and the customer's balance rises.
7. In **Customers**, open that customer's ledger and record a payment no greater than the outstanding balance.
8. Open **Reports** to verify daily sales, payment summaries, purchase history, customer credit, and transaction history.

Use sample names and phone numbers for demonstrations; do not enter private customer information into shared demo environments.

## Tests and quality checks

From the repository root:

```powershell
Set-Location backend
.venv\Scripts\python.exe -m pytest
.venv\Scripts\ruff.exe check .
Set-Location ..\frontend
npm test
npx tsc --noEmit
npm run build
```

The backend integration tests exercise purchase → stock → credit sale → payment → daily report using an isolated test database.

## Database and sample data

The default SQLite file is `backend/instance/supermarket.db`. To use another local database file, set `SUPERMARKET_DB_PATH` before starting the app. Existing data is not reset automatically.

To explicitly recreate the sample database, stop the application and run:

```powershell
backend\.venv\Scripts\python.exe -m backend.db.seed --reset
```

`--reset` deletes the selected SQLite database file before reseeding; only use it when the existing local data is disposable.

## Further documentation

- [Product requirements](docs/PRD.md)
- [System architecture](docs/ARCHITECTURE.md)
- [Design system](docs/DESIGN.md)
- [Integration contract](docs/integration-contract.md)
- [Engineering rules](docs/RULES.md)
