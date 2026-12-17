# Internship Demonstration Script (5–7 Minutes)

Use a clean, isolated demo database and fictional sample data. Before the meeting, start the application and open **http://127.0.0.1:5000**. Check [INSTALLATION_GUIDE.md](./INSTALLATION_GUIDE.md) for a separate database path. Do not demonstrate against a database containing real customer or store records.

## 0:00–0:35 — Opening

- **Page:** Dashboard.
- **Action:** Introduce the project and point out the application name and module navigation.
- **Expected result:** The dashboard loads its store metrics and recent activity.
- **Explain:** “This is Kairali Fresh, a local-first supermarket billing prototype. It connects stock, purchases, sales, customer credit, and reports in one application.”

## 0:35–1:05 — Problem, Technologies, and Architecture

- **Page:** Stay on Dashboard.
- **Action:** Briefly explain the browser frontend, API, and local database layers.
- **Expected result:** The audience sees the current application and available module navigation.
- **Explain:** “The interface is React and TypeScript. It sends JSON requests to a Python Flask API, and the application stores its operational data in SQLite on this computer. The demo does not need a cloud account or payment gateway.”

## 1:05–1:45 — Dashboard and Product Catalogue

- **Page:** Dashboard, then Products.
- **Action:** Point to today's sales, transactions, outstanding credit, and low-stock indicators. Open Products and search for a sample product by name or SKU.
- **Expected result:** Current counts and a matching product row appear; product price, SKU, category, and stock details can be inspected.
- **Explain:** “The dashboard uses application records, and the product list provides a searchable catalogue. The same product record is used by purchase, billing, and inventory workflows.”

## 1:45–2:20 — Inventory

- **Page:** Inventory.
- **Action:** Search for the selected sample product and show its available quantity and movement history. Point out the low-stock filter or adjustment action.
- **Expected result:** The stock ledger displays the product and current quantity; an adjustment requires a reason.
- **Explain:** “Stock is tracked centrally. The system blocks an adjustment or sale that would take stock below zero, and stock movements provide a basic audit trail.”

## 2:20–3:10 — Supplier and Purchase

- **Page:** Suppliers, then Purchases → Record Purchase.
- **Action:** Use a seeded fictional supplier. Record a small purchase for the chosen sample product, review quantity, cost, GST, and total, then save.
- **Expected result:** A purchase record appears and the product's inventory quantity increases.
- **Explain:** “The purchase record and stock increase happen together. I can later find the order in purchase history and inspect its receipt.”

## 3:10–4:25 — Billing and Invoice

- **Page:** Billing.
- **Action:** Search for the product, add one unit, review the total, and complete a CASH bill. Show the invoice. If time permits, start a new bill and demonstrate DEBIT, then CREDIT with a selected sample customer.
- **Expected result:** Each completed transaction has an invoice number, item line, GST, total, and payment mode. The credit invoice identifies the amount assigned to the customer's balance.
- **Explain:** “The cart recalculates totals as items change. A successful checkout saves the sale and deducts stock. CREDIT requires a customer; CASH and DEBIT are recorded as payment modes but do not call a payment processor.”

## 4:25–5:15 — Customer Credit and Payment

- **Page:** Customers → Ledger.
- **Action:** Open the sample customer's ledger, show the balance and sale entry, then record a small payment within the outstanding amount.
- **Expected result:** A payment-history entry appears and the outstanding balance decreases.
- **Explain:** “The ledger brings credit sales and payments together. The application rejects a payment that exceeds the amount due.”

## 5:15–6:10 — Reports and History

- **Page:** Reports.
- **Action:** Show the Daily Sales and payment-mode tabs, then open Transaction History and Customer Credit.
- **Expected result:** The test sale/payment references and updated balance are visible in their reports.
- **Explain:** “Reports use the same local transaction records. Staff can filter by date and export supported report types.”

## 6:10–6:30 — Closing

- **Page:** Return to Dashboard.
- **Action:** Summarize the workflow from replenishment through sale and payment.
- **Expected result:** Dashboard returns with current sample-data metrics.
- **Explain:** “This prototype demonstrates connected supermarket operations. Before real operational use it would need authentication, backup/recovery, deployment hardening, and any required accounting or payment integrations.”

## Presenter Checklist

- Confirm the app opens before the presentation.
- Use a separate demo database and fictional contact information.
- Keep a product with enough stock for the planned sales.
- Avoid running a seed reset against an existing store database.
- Close dialogs and notifications before each screenshot or page transition.
- Do not show actual customer phone numbers, addresses, or account details.
