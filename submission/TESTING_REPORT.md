# Testing Report

## Testing Methodology

Validation combines backend tests using isolated temporary SQLite databases, frontend component/page tests using Vitest and Testing Library, lint/type/build checks, and a browser workflow using a separate seeded SQLite database. The user's default database was not used for the browser workflow.

The isolated browser walkthrough used `SUPERMARKET_DB_PATH` set to a session-specific file outside the repository. The test data included the normal sample catalogue, suppliers, and customer. No production/customer database was modified.

## Automated Results

- Backend pytest suite: **27 passed**.
- Ruff (`ruff check .`): **passed**.
- Frontend Vitest suite: **14 test files and 25 tests passed**.
- TypeScript check (`npx tsc --noEmit`): **passed**.
- Production build (`npm run build`): **passed**; Vite reported the existing large-chunk advisory (largest JavaScript bundle approximately 1.88 MB before gzip).
- `git diff --check`: **passed**. A separate trailing-whitespace scan of the new Markdown files also passed.
- Combined built-mode startup (`run.py`) on an isolated SQLite file: **passed**; `/api/health` returned ready, `/` served the built UI, and the isolated database was seeded with 24 sample products.

The customer-dialog test emitted a non-failing design-system focus-return warning. No test failed.

## Browser Smoke-Test Results

The live browser walkthrough was completed against the isolated database using the React/Vite frontend and Flask API:

1. Opened the dashboard and confirmed it loaded live product/customer/sales/credit/low-stock metrics.
2. Opened product and inventory screens and checked the catalogue and stock ledger.
3. Used an existing seeded supplier to record a purchase of a previously out-of-stock product. The purchase history showed the new order, and both the product list and inventory API showed stock increasing from 0 to 5.
4. Completed one CASH sale, one DEBIT sale, and one CREDIT sale for the same sample product. Each produced an invoice with the correct mode, item line, INR total, and GST calculation.
5. Verified the product quantity reduced from 5 to 2 after the three one-unit sales.
6. Verified the credit transaction increased the selected sample customer's starting balance from ₹340.00 by the ₹165.76 bill amount.
7. Recorded a sample payment of ₹100 through the customer ledger; the balance changed from ₹505.76 to ₹405.76 and the payment appeared in payment history.
8. Confirmed the invoice is visible in print media, the rest of the application is hidden, and non-print invoice controls are removed from the print view.
9. Opened transaction history and customer-credit reports and confirmed that the sale references and updated balance were present.
10. Checked the application at a 390-pixel viewport; the page body had no horizontal overflow. Reloaded the dashboard and observed no browser console errors.

The isolated workflow ended with the sample product at 2 units, a ₹100 payment recorded, and the associated sale/payment references in reports. Daily sales showed ₹1,771.28 across four bills for the test date, including the seeded sample sale. This was a browser smoke test, not a formal usability study or printer-hardware test.

## Important Scenarios Covered

- Product, inventory, supplier, purchase, report, and sync API integration.
- Purchase stock increase and sale stock deduction.
- CASH, DEBIT, and CREDIT checkout.
- Customer required for credit sales.
- Invoice retrieval and display.
- Credit balance increase and payment balance reduction.
- Daily sales and transaction reports.
- Low-stock handling, negative-stock prevention, validation errors, and product archival.
- Search/filter, page rendering, keyboard shortcut behavior, and form interactions represented in existing frontend tests.

## Known Limitations

- Browser print CSS was verified in print media; no physical printer was available for hardware validation.
- The browser workflow used sample data and one workstation. Multi-user concurrency and multi-device synchronization were not tested.
- Payment modes are recorded in the ledger; no card/UPI gateway was involved.
- The local built-mode launcher uses Flask's development server and is not suitable for public production hosting.
- The successful production build reports Vite's advisory about a JavaScript chunk larger than 500 kB; it does not fail the build.
- The design-system focus-return warning emitted by one existing customer-dialog frontend test is non-failing.
