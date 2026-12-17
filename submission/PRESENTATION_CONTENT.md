# PowerPoint Presentation Content

Use a clean, consistent theme and sample data only. Do not include real customer or supplier contact information in slides.

## Slide 1 — Kairali Fresh Supermarket Billing System

- Internship project demonstration.
- Student/team member names and roll/registration numbers (fill in before presenting).
- Degree/department, college/university, project guide, internship company, and company supervisor (fill in).
- Project period/date (fill in accurately).

**Suggested visual:** Application dashboard with fictional/sample data.

**Speaker notes:** “Good morning. I will demonstrate Kairali Fresh, a local-first supermarket billing and inventory prototype developed as my internship project.”

## Slide 2 — Introduction

- One browser application for routine small-supermarket workflows.
- Connects products, stock, purchases, bills, customers, and reports.
- Designed for a clear local demonstration using sample records.

**Suggested visual:** Simple supermarket counter-to-stock workflow diagram.

**Speaker notes:** “The goal is to show how operational records can be connected instead of being maintained in separate manual lists.”

## Slide 3 — Problem Statement and Objectives

- Disconnected paper/spreadsheet records make reconciliation harder.
- Manual stock and customer-credit updates can become inconsistent.
- Objectives: centralize records, reduce repetitive calculation, and make transactions traceable.

**Suggested visual:** Two-column “separate records” versus “connected workflow” diagram.

**Speaker notes:** “This is a prototype to address routine record-keeping and stock-visibility challenges; it is not intended to replace every accounting or payment system.”

## Slide 4 — Proposed System

- Local-first application using a browser interface and a Flask API.
- Purchases increase stock; sales decrease stock.
- Credit sales and payments update the customer ledger.
- Reports read the same operational records.

**Suggested visual:** Purchase → Inventory → Checkout → Customer Ledger → Reports flow.

**Speaker notes:** “The proposed system keeps the key store workflows connected through a shared local database.”

## Slide 5 — Technology Stack

- React 19 and TypeScript.
- Vite and Tailwind CSS.
- Python and Flask.
- SQLite.
- Vitest/Testing Library, pytest, Ruff, TypeScript check, and production build.

**Suggested visual:** Technology logos or a clean layer stack.

**Speaker notes:** “The frontend and backend are separated by JSON API calls, while SQLite keeps the demo self-contained.”

## Slide 6 — System Architecture

- Browser renders React pages and shared UI components.
- Flask routes validate requests and call application services.
- Services enforce business rules and transaction boundaries.
- SQLite stores catalogue, inventory, purchases, sales, and customer ledgers.
- Vite proxies `/api` to Flask during development.

**Suggested visual:** Browser → Flask routes/services → SQLite diagram.

**Speaker notes:** “For the demonstration, the application can run locally without cloud credentials. The built-mode launcher uses Flask's development server and is not public-production hardened.”

## Slide 7 — Main Modules

- Dashboard and product catalogue.
- Inventory and supplier/purchase management.
- Billing, GST totals, and invoice printing.
- Customer ledger, credit, and payments.
- Sales, payment, purchase, low-stock, and customer-credit reports.

**Suggested visual:** One dashboard screenshot or a labeled module map.

**Speaker notes:** “These modules share data. For example, a purchase changes inventory, and a credit checkout changes both stock and the customer ledger.”

## Slide 8 — Demonstration Workflow

- Record a sample purchase.
- Verify the product's stock increase.
- Complete CASH, DEBIT, and CREDIT sales.
- Inspect invoices and stock deduction.
- Record a customer payment and verify reports.

**Suggested visual:** Numbered workflow with sample, non-sensitive data.

**Speaker notes:** “I will use a separate sample database so the demonstration does not affect real store records.”

## Slide 9 — Testing and Results

- Backend pytest suite uses temporary SQLite databases.
- Frontend behavior tested with Vitest and Testing Library.
- Ruff, TypeScript, and Vite build checks.
- Isolated browser checkout/purchase/payment/report smoke test.
- Results: 27 backend tests and 25 frontend tests passed.
- Ruff, TypeScript check, production build, and `git diff --check` passed.
- Vite reports a non-blocking large-bundle advisory; one frontend test emits a non-failing focus-return warning.

**Suggested visual:** Test summary graphic with exact final pass counts from the report.

**Speaker notes:** “The backend suite reported 27 passing tests and the frontend suite reported 25. Static analysis, type checking, and the production build also passed. The build has a large-chunk advisory, and one dialog test has a non-failing focus-return warning.”

## Slide 10 — Conclusion and Future Scope

- Demonstrates an integrated small-supermarket workflow.
- Local-first setup supports a simple internship presentation.
- Future scope: authentication, backup/recovery, tested synchronization, and deployment hardening.
- Further accounting, tax, payment, and hardware integration would require separate validation.

**Suggested visual:** Closing workflow image plus a short future-scope list.

**Speaker notes:** “The prototype demonstrates the core connected workflow. It would need additional security, operations, and compliance work before production use.”
