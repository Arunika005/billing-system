# User Manual

This manual describes the local Kairali Fresh supermarket prototype. Use sample data during demonstrations and do not enter real customer information into a shared demo.

## 1. Start the Application

For the built local demonstration, follow [INSTALLATION_GUIDE.md](./INSTALLATION_GUIDE.md) and open **http://127.0.0.1:5000**. For development, run the Flask server and Vite as described in that guide, then open **http://localhost:5173**.

The application opens on the Dashboard. Use the top navigation to change modules.

## 2. Dashboard

1. Open **Dashboard** from the top navigation.
2. Review product and customer counts, today's sales and transaction count, outstanding credit, and low-stock products.
3. Select **New Sale**, **View Reports**, or **Inventory** to move to a related workflow.

The metrics are based on the configured database and its records.

## 3. Add and Manage Products

1. Open **Products**.
2. Use the search field to find a product by name, SKU, barcode, or supported Malayalam label.
3. Select **Add Product** to enter a product name, SKU, optional barcode, category, unit, cost and selling prices, GST rate, starting quantity, and reorder level.
4. Save the form. To change a product, select it and use its edit action.
5. Use the product details or restock action when available to inspect information or begin a purchase.
6. Products already referenced by transactions are archived rather than physically removed.

Use unique sample SKUs and barcodes. Do not overwrite or delete records in a database containing real store information.

## 4. Update Stock

1. Open **Inventory** and search for the desired product.
2. Use the adjustment action (or the **F2** shortcut when enabled) to enter a positive or negative quantity change and a reason.
3. Confirm the adjustment. The movement history records the change.
4. Stock cannot be adjusted below zero. For received goods, record a purchase rather than an unexplained manual increase.

## 5. Manage Suppliers

1. Open **Suppliers** and search by vendor, phone, or GSTIN.
2. Select **Add Supplier** to enter a supplier name and phone; email, GSTIN, and address are optional.
3. Save the record. Use **Edit** beside a supplier to update its details.
4. Select a supplier while recording a purchase.

Supplier contact fields may contain private business information; keep them out of presentation screenshots unless they are fictional demonstration values.

## 6. Record a Purchase

1. Open **Purchases**, then select **Record Purchase**.
2. Select a supplier and enter the purchase date. Supplier invoice number and notes are optional.
3. Select a product, choose **Add Item**, and enter quantity and unit cost. Add additional lines if needed.
4. Select the payment status and review the subtotal, GST, and grand total.
5. Select **Save Purchase & Update Stock**.
6. Confirm the purchase appears in purchase history and check the new balance in **Inventory**.

Saving a purchase updates inventory as part of the purchase workflow. Avoid recording the same supplier invoice more than once.

## 7. Generate a Bill

1. Open **Billing**.
2. Search by product name or SKU, or scan/type a barcode into the search field and press Enter.
3. Select **Add**. Use **Increase**, **Decrease**, or **Remove** to adjust the cart.
4. Review subtotal, GST, and grand total.
5. Select **Cash** or **Debit / UPI** for a paid sale. The application records the selected mode; it does not initiate a bank or UPI payment.
6. Select **Complete Sale**. A successful sale clears the cart, deducts stock, and opens the invoice.

If a product has insufficient stock, replenish it through **Purchases** or remove the item from the cart.

## 8. Print an Invoice

1. After checkout, review the invoice number, date, product lines, quantities, prices, tax, total, and payment mode.
2. For a credit sale, confirm the customer and credit amount.
3. Select **Print Invoice** and choose the available printer or save-to-PDF option in the browser's print dialog.
4. Select **New Bill** when ready to return to checkout.

Printing depends on a working browser and printer/PDF destination. Verify the print preview before printing.

## 9. Manage Customers

1. Open **Customers**.
2. Search by customer name or phone.
3. Select **Add Customer** to enter a sample name and phone number, or use **Edit** to update an existing record.
4. Use **Ledger** to review that account's outstanding balance, sales history, and payment history.

Do not use real customer details in the internship demo database or captured screenshots.

## 10. Track Credit and Record Payments

1. During checkout, select **Credit** and choose an existing customer. A credit sale cannot be completed without a customer.
2. Complete the sale and check the added credit on the invoice and customer ledger.
3. Open **Customers**, then select **Ledger** for the relevant account.
4. Enter a payment amount no greater than the outstanding balance, select a payment mode, and optionally add a note.
5. Select **Record Payment** and confirm the revised balance and payment-history entry.

An excessive or non-positive payment should be rejected. Use a sample amount and a non-sensitive note during demonstrations.

## 11. View Reports and Transaction History

1. Open **Reports**.
2. Select **Today**, **Last 7 Days**, or set the **From** and **To** dates.
3. Review the **Daily Sales**, **Cash / Debit / Credit**, **Purchase Reports**, **Transaction History**, **Low-Stock Report**, and **Customer Credit** tabs.
4. Select **Export CSV** where available or **Print Report** for a browser print view.
5. Confirm that the transaction history includes the expected sale or payment reference.

Customer-credit reports may contain names and phone numbers. Use only fictional sample accounts and redact contact details before sharing screenshots or exports.
