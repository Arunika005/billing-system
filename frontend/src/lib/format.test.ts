import { describe, expect, it } from "vitest";
import {
  calculatePurchaseTotals,
  classifyStockStatus,
  formatINR,
  wouldStockBeNegative,
} from "./format";

describe("supermarket formatting and calculation helpers", () => {
  it("formats INR values with rupee symbol and Indian grouping", () => {
    expect(formatINR(12500.5)).toBe("₹12,500.50");
    expect(formatINR(0)).toBe("₹0.00");
  });

  it("calculates purchase subtotal, gst tax, and grand total accurately", () => {
    const totals = calculatePurchaseTotals([
      { quantity: 10, unit_cost: 50, gst_rate: 5 },
      { quantity: 2, unit_cost: 100, gst_rate: 18 },
    ]);
    expect(totals.subtotal).toBe(700);
    expect(totals.taxAmount).toBe(61);
    expect(totals.totalAmount).toBe(761);
  });

  it("classifies stock status accurately against reorder level", () => {
    expect(classifyStockStatus(0, 10)).toBe("OUT_OF_STOCK");
    expect(classifyStockStatus(5, 10)).toBe("LOW_STOCK");
    expect(classifyStockStatus(10, 10)).toBe("LOW_STOCK");
    expect(classifyStockStatus(24, 10)).toBe("IN_STOCK");
  });

  it("detects negative stock transitions before submitting adjustments", () => {
    expect(wouldStockBeNegative(5, -6)).toBe(true);
    expect(wouldStockBeNegative(5, -5)).toBe(false);
    expect(wouldStockBeNegative(0, 3)).toBe(false);
  });
});
