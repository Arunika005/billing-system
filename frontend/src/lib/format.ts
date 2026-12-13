export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface PurchaseLineInput {
  quantity: number;
  unit_cost: number;
  gst_rate: number;
}

export interface PurchaseTotals {
  subtotal: number;
  taxAmount: number;
  totalAmount: number;
}

/** Format an amount in Indian Rupees with two decimal places. */
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `₹${Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe)}`;
}

/** Round currency values cleanly to 2 decimal places. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/** Allocate integer percentages via largest-remainder so shares always sum to 100%. */
export function allocateRoundedPercentages(values: number[]): number[] {
  const sanitized = values.map((v) => Math.max(0, Number.isFinite(v) ? v : 0));
  const total = sanitized.reduce((sum, v) => sum + v, 0);
  if (total <= 0) {
    return sanitized.map(() => 0);
  }

  const exact = sanitized.map((v) => (v / total) * 100);
  const floors = exact.map((e) => Math.floor(e));
  let remainder = 100 - floors.reduce((sum, n) => sum + n, 0);

  const ranked = exact
    .map((e, index) => ({ index, frac: e - floors[index] }))
    .sort((a, b) => b.frac - a.frac);

  for (let i = 0; i < ranked.length && remainder > 0; i += 1) {
    floors[ranked[i].index] += 1;
    remainder -= 1;
  }
  return floors;
}

/** Compute purchase subtotal, GST tax amount, and grand total across line items. */
export function calculatePurchaseTotals(items: PurchaseLineInput[]): PurchaseTotals {
  let subtotal = 0;
  let taxAmount = 0;

  for (const item of items) {
    const qty = Math.max(0, Number(item.quantity) || 0);
    const cost = Math.max(0, Number(item.unit_cost) || 0);
    const gst = Math.max(0, Number(item.gst_rate) || 0);
    const lineBase = qty * cost;
    const lineTax = lineBase * (gst / 100);
    subtotal += lineBase;
    taxAmount += lineTax;
  }

  const roundedSub = roundMoney(subtotal);
  const roundedTax = roundMoney(taxAmount);
  return {
    subtotal: roundedSub,
    taxAmount: roundedTax,
    totalAmount: roundMoney(roundedSub + roundedTax),
  };
}

/** Classify inventory availability status against configured reorder level. */
export function classifyStockStatus(stockQty: number, reorderLevel: number): StockStatus {
  if (stockQty <= 0) {
    return "OUT_OF_STOCK";
  }
  if (stockQty <= reorderLevel) {
    return "LOW_STOCK";
  }
  return "IN_STOCK";
}

/** Guard against any adjustment that would yield negative stock. */
export function wouldStockBeNegative(currentQty: number, delta: number): boolean {
  return currentQty + delta < 0;
}
