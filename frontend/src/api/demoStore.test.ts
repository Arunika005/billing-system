import { describe, expect, it } from "vitest";
import { demoStore } from "./demoStore";

describe("DemoStore checkout integration", () => {
  it("updates stock, credit ledger, movements, daily totals, and recent sales", () => {
    const product = demoStore.listProducts().items[0];
    const customer = demoStore.getCustomer(1).item;
    const stockBefore = product.stock_qty;
    const creditBefore = customer.credit_balance;
    const today = new Date().toISOString().slice(0, 10);
    const salesBefore = demoStore.getDailySales({ date_from: today, date_to: today }).totals;

    const sale = demoStore.createSale({
      payment_mode: "CREDIT",
      customer_id: customer.id,
      items: [
        { product_id: product.id, quantity: 1 },
        { product_id: product.id, quantity: 1 },
      ],
    }).item;

    expect(sale.items).toHaveLength(1);
    expect(sale.items[0].quantity).toBe(2);
    expect(demoStore.listProducts().items.find((item) => item.id === product.id)?.stock_qty).toBe(
      stockBefore - 2,
    );
    expect(demoStore.getCustomer(customer.id).item.credit_balance).toBe(
      creditBefore + sale.total_amount,
    );
    expect(demoStore.getCustomerLedger(customer.id).sales[0].invoice_no).toBe(sale.invoice_no);
    const payment = demoStore.recordCustomerPayment(customer.id, {
      amount: 100,
      payment_mode: "CASH",
      notes: "Demo settlement",
    });
    expect(payment.customer.credit_balance).toBe(creditBefore + sale.total_amount - 100);
    expect(demoStore.getCustomerLedger(customer.id).payments[0].id).toBe(payment.payment.id);
    expect(
      demoStore
        .getTransactions({ tx_type: "PAYMENT" })
        .items.some((transaction) => transaction.reference_no === `PAY-${payment.payment.id}`),
    ).toBe(true);
    expect(
      demoStore
        .listMovements()
        .items.some(
          (movement) =>
            movement.reference_id === sale.id &&
            movement.movement_type === "SALE" &&
            movement.quantity_delta === -2,
        ),
    ).toBe(true);

    const salesAfter = demoStore.getDailySales({ date_from: today, date_to: today }).totals;
    expect(salesAfter.bill_count).toBe(salesBefore.bill_count + 1);
    expect(salesAfter.total_sales).toBe(salesBefore.total_sales + sale.total_amount);
    expect(
      demoStore
        .getTransactions({ tx_type: "SALE" })
        .items.filter((transaction) => transaction.reference_no === sale.invoice_no),
    ).toHaveLength(1);
  });

  it("rejects duplicate cart lines that exceed stock without partial updates", () => {
    const product = demoStore.listProducts().items[0];
    const stockBefore = product.stock_qty;
    const saleCountBefore = demoStore.listSales().items.length;

    expect(() =>
      demoStore.createSale({
        payment_mode: "CASH",
        items: [
          { product_id: product.id, quantity: stockBefore },
          { product_id: product.id, quantity: 1 },
        ],
      }),
    ).toThrow(/cannot deduct/i);
    expect(demoStore.listProducts().items.find((item) => item.id === product.id)?.stock_qty).toBe(
      stockBefore,
    );
    expect(demoStore.listSales().items).toHaveLength(saleCountBefore);
  });
});
