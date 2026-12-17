# Kairali Fresh Supermarket Billing System

## Submission Details — Complete Before Submission

- **Student name(s):** [Fill in]
- **Roll/registration number(s):** [Fill in]
- **Degree/programme and department:** [Fill in]
- **College/university:** [Fill in]
- **Project guide name and designation:** [Fill in]
- **Internship company:** [Fill in]
- **Company mentor/supervisor:** [Fill in]
- **Internship/project period:** [Fill in]
- **Submission date and academic year:** [Fill in]

## Introduction

Kairali Fresh is a local-first supermarket operations prototype built for an internship demonstration. It brings common counter and store tasks into one browser application: product and stock management, supplier purchases, billing, customer credit, and reports. The application uses sample store records and Indian Rupees (INR).

## Problem Statement

Small supermarkets may keep product, stock, purchase, bill, and customer-credit information in separate notebooks or spreadsheets. This makes it difficult to find current stock, trace a sale, and maintain an accurate outstanding balance. The project demonstrates a simple way to manage these activities in a connected application.

## Objectives

- Provide a single interface for routine supermarket operations.
- Keep product, inventory, purchase, sale, and customer-credit records consistent.
- Prevent a sale from reducing stock below zero.
- Make invoices and operational reports available to staff.
- Provide realistic sample records for a safe demonstration.

## Project Scope

The prototype includes a dashboard, product catalogue, inventory adjustments and movement history, supplier directory, purchase entry, checkout, invoice display and printing, customer directory and ledger, credit payments, and reports. It is designed for local demonstration and small-scale evaluation. It is not a payment-processing service or a hardened, internet-facing production deployment.

## Existing and Proposed Systems

**Existing approach:** Store staff may manage items, purchases, sales, and customer balances in separate paper or spreadsheet records. Linking a stock movement to its purchase or sale can require manual reconciliation.

**Proposed approach:** A browser-based application uses a Flask JSON API and a local SQLite database. Purchases increase stock, completed bills deduct stock, and credit sales/payments update a customer balance through the same records used by the reports.

## Technologies Used

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Astryx design components.
- **Backend:** Python and Flask.
- **Database:** SQLite.
- **Quality tools:** pytest, Vitest, Testing Library, TypeScript compiler, Ruff, and Vite production build.

## System Architecture

```text
Browser: React + TypeScript pages and shared components
             │ typed JSON requests to /api/*
             ▼
Flask application: routes / blueprints
             │ validation and service calls
             ▼
Domain services: products, inventory, purchases, billing,
                 customers, suppliers, and reports
             │ SQLite transactions
             ▼
Local SQLite database
```

In development, Vite serves the frontend on port 5173 and forwards `/api` requests to Flask on port 5000. For a built local demonstration, `run.py` initializes the database and Flask serves the built frontend. The default database is `backend/instance/supermarket.db`; `SUPERMARKET_DB_PATH` can point to another local file. No cloud credentials are required for local-ready operation. The Flask server launched by `run.py` is its built-in development server and is intended for local use, not public production hosting.

## Module Descriptions

1. **Dashboard:** Shows active product and customer counts, current-day sales and bill count, outstanding credit, low-stock items, and recent sales from application data.
2. **Product Management:** Supports product lookup, search, create and edit workflows, price and GST fields, and safe archival when a product is already referenced by transactions.
3. **Inventory Management:** Displays balances, low-stock and out-of-stock items, stock valuation, movement history, and reasoned adjustments. Negative stock is rejected.
4. **Supplier Management:** Maintains supplier contact and GST information and supports search and editing.
5. **Purchase Management:** Records a supplier, date, payment status, and item lines. A successful purchase increases stock and records purchase history.
6. **Billing and Checkout:** Finds products by text, SKU, or barcode; manages cart quantities; calculates subtotal and GST; and records CASH, DEBIT, or CREDIT sales. A customer is required for a credit sale.
7. **Invoice Generation and Printing:** Displays the invoice number, date, items, quantities, prices, GST, total, payment mode, and customer credit amount where applicable. Print styling isolates the invoice.
8. **Customer Management:** Supports customer search and editing and provides a ledger containing sales, payments, and outstanding credit.
9. **Credit and Payments:** Records customer payments and validates against the amount due. Credit changes are reflected in the customer ledger and credit report.
10. **Reports and Transaction History:** Includes daily sales, payment-mode summary, purchases, transaction history, low-stock reporting, customer credit, CSV export for supported reports, and print views.

## Database Overview

The schema includes:

- `categories` and `products` for the catalogue.
- `suppliers`, `purchases`, and `purchase_items` for supplier orders and received goods.
- `stock_movements` for purchase, sale, and manual inventory changes.
- `customers`, `sales`, `sale_items`, and `customer_payments` for bills and customer ledgers.
- `sync_outbox` and `sync_state` for local sync-ready state.

Foreign keys and database constraints protect record relationships and basic quantity/balance rules. Sale checkout and purchase recording use database transactions so the associated sale/purchase and stock effects are committed together or rolled back on failure. SQLite is the local data store; the project does not provide database encryption or a hosted database service.

## Main Workflows

### Purchase and Replenishment

Select a supplier, enter purchase details and item quantities/costs, then save. The purchase record and stock movement are created together, and the product balance increases.

### Checkout

Search or scan a product, add it to the cart, and select CASH, DEBIT, or CREDIT. Checkout validates stock and saves sale items while reducing inventory. A CREDIT checkout also requires a selected customer and updates that account's balance.

### Customer Payment

Open the customer ledger, enter a payment amount and payment mode, and record the payment. The ledger displays the payment history and the reduced outstanding balance.

### Reporting

Choose a report tab and date range to inspect sales, payment modes, purchases, transactions, low-stock items, or customer balances.

## Testing and Validation

The backend tests use temporary SQLite databases, the frontend tests use Vitest and Testing Library, and static checks/builds cover Ruff, TypeScript, and Vite. A separate browser walkthrough used an isolated seeded SQLite file to verify a purchase, CASH/DEBIT/CREDIT sales, invoice display, print styling, stock deduction, customer credit/payment, and report visibility. Exact final outcomes are recorded in [TESTING_REPORT.md](./TESTING_REPORT.md).

## Advantages

- Local operation without requiring cloud credentials.
- Stock, purchase, sale, and customer-credit records share one database.
- Atomic checkout/purchase workflows reduce partial updates.
- Clear invoice, customer-ledger, and report screens.
- Seed data supports repeatable demonstrations without adding a new dependency.

## Limitations

- The application is a prototype and has no user authentication or role permissions.
- It uses a local SQLite file and does not provide automated backup, multi-terminal synchronization, or tested cloud synchronization.
- CASH and DEBIT identify the recorded payment mode; the application does not process a cash drawer, bank card, or UPI payment.
- The local Flask launcher uses Flask's development server and should not be exposed directly to the public internet.
- The system has no dedicated hardware integration for barcode scanners or receipt printers; compatible scanners that type into the focused field may be used.
- Financial values are represented in SQLite using the current schema's numeric columns; this project has not undergone accounting or tax-compliance certification.

## Future Enhancements

- Add authenticated staff accounts and permission levels.
- Add tested backup/restore and multi-device synchronization.
- Add payment-gateway or point-of-sale hardware integration if required.
- Strengthen financial audit exports and tax/accounting review.
- Add deployment hardening, monitoring, and operational recovery procedures.

## Conclusion

Kairali Fresh demonstrates an integrated workflow for a small supermarket: catalogue and stock maintenance, supplier purchases, billing, customer credit, and reporting. Its local-first setup and sample data make it suitable for a controlled internship presentation. Further security, backup, accounting, and deployment work would be required before operational production use.
