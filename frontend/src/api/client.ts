import { demoStore } from "./demoStore";
import type {
  Category,
  CreatePurchasePayload,
  CreateSalePayload,
  Customer,
  CustomerLedger,
  CustomerPayload,
  CustomerPayment,
  CustomerPaymentPayload,
  DailySalesRow,
  InventoryItem,
  LowStockReportRow,
  PaymentSummaryRow,
  Product,
  ProductPayload,
  Purchase,
  PurchaseReportRow,
  Sale,
  StockMovement,
  Supplier,
  SupplierPayload,
  SyncStatus,
  TransactionHistoryRow,
} from "./types";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let usingDemoFallback = false;

/** Indicates whether the frontend fell back to built-in Demo Store (when Flask is stopped). */
export function isDemoFallbackActive(): boolean {
  return usingDemoFallback;
}

function isProxyOrNetworkUnavailable(status: number, hasStructuredApiError: boolean): boolean {
  return status >= 502 || (status === 500 && !hasStructuredApiError);
}

async function requestOrDemo<T>(url: string, fallback: () => T, options?: RequestInit): Promise<T> {
  const isTestEnv = import.meta.env.MODE === "test";
  try {
    const response = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
      ...options,
    });

    const data = await response.json().catch(() => null);
    const hasStructuredError = Boolean(data && typeof data === "object" && "error" in data);

    if (!response.ok) {
      if (!isTestEnv && isProxyOrNetworkUnavailable(response.status, hasStructuredError)) {
        usingDemoFallback = true;
        return fallback();
      }
      const errObj = (data as { error?: { code?: string; message?: string } } | null)?.error;
      throw new ApiError(
        response.status,
        errObj?.code ?? "API_ERROR",
        errObj?.message ?? `Request failed (${response.status})`,
      );
    }

    usingDemoFallback = false;
    return data as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (!isTestEnv) {
      usingDemoFallback = true;
      return fallback();
    }
    throw err;
  }
}

function buildQuery(params: Record<string, string | number | boolean | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== "") {
      search.set(key, String(value));
    }
  }
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const api = {
  // Categories
  listCategories: () =>
    requestOrDemo<{ items: Category[] }>("/api/categories", () => demoStore.listCategories()),

  // Products
  listProducts: (params: { search?: string; category_id?: string; include_inactive?: boolean } = {}) =>
    requestOrDemo<{ items: Product[] }>(`/api/products${buildQuery(params)}`, () =>
      demoStore.listProducts(params),
    ),
  lookupProductByCode: (code: string) =>
    requestOrDemo<{ item: Product }>(`/api/products/lookup${buildQuery({ code })}`, () =>
      demoStore.lookupProductByCode(code),
    ),
  createProduct: (payload: ProductPayload) =>
    requestOrDemo<{ item: Product }>("/api/products", () => demoStore.createProduct(payload), {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateProduct: (id: number, payload: Partial<ProductPayload>) =>
    requestOrDemo<{ item: Product }>(
      `/api/products/${id}`,
      () => demoStore.updateProduct(id, payload),
      {
        method: "PUT",
        body: JSON.stringify(payload),
      },
    ),
  deleteProduct: (id: number) =>
    requestOrDemo<{ action: "deleted" | "archived"; id: number }>(
      `/api/products/${id}`,
      () => demoStore.deleteProduct(id),
      { method: "DELETE" },
    ),

  // Inventory
  listInventory: (params: { search?: string; filter?: string } = {}) =>
    requestOrDemo<{
      items: InventoryItem[];
      summary: { total_skus: number; low_stock_count: number; out_of_stock_count: number; total_valuation: number };
    }>(`/api/inventory${buildQuery(params)}`, () => demoStore.listInventory(params)),
  listLowStock: () =>
    requestOrDemo<{ items: InventoryItem[]; count: number }>("/api/inventory/low-stock", () =>
      demoStore.listLowStock(),
    ),
  adjustStock: (payload: { product_id: number; quantity_delta: number; reason: string }) =>
    requestOrDemo<{ item: InventoryItem; movement: StockMovement }>(
      "/api/inventory/adjust",
      () => demoStore.adjustStock(payload),
      { method: "POST", body: JSON.stringify(payload) },
    ),
  listMovements: (params: { product_id?: string; movement_type?: string } = {}) =>
    requestOrDemo<{ items: StockMovement[] }>(
      `/api/inventory/movements${buildQuery(params)}`,
      () => demoStore.listMovements(),
    ),

  // Suppliers & Purchases
  listSuppliers: (params: { search?: string } = {}) =>
    requestOrDemo<{ items: Supplier[] }>(`/api/suppliers${buildQuery(params)}`, () =>
      demoStore.listSuppliers(params),
    ),
  createSupplier: (payload: SupplierPayload) =>
    requestOrDemo<{ item: Supplier }>("/api/suppliers", () => demoStore.createSupplier(payload), {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateSupplier: (id: number, payload: Partial<SupplierPayload> & { is_active?: number }) =>
    requestOrDemo<{ item: Supplier }>(
      `/api/suppliers/${id}`,
      () => demoStore.updateSupplier(id, payload),
      { method: "PUT", body: JSON.stringify(payload) },
    ),
  listPurchases: (params: { supplier_id?: string; date_from?: string; date_to?: string } = {}) =>
    requestOrDemo<{ items: Purchase[] }>(`/api/purchases${buildQuery(params)}`, () =>
      demoStore.listPurchases(params),
    ),
  getPurchase: (id: number) =>
    requestOrDemo<{ item: Purchase }>(`/api/purchases/${id}`, () => demoStore.getPurchase(id)),
  createPurchase: (payload: CreatePurchasePayload) =>
    requestOrDemo<{ item: Purchase }>("/api/purchases", () => demoStore.createPurchase(payload), {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  // Reports
  getDailySales: (params: { date_from?: string; date_to?: string } = {}) =>
    requestOrDemo<{
      items: DailySalesRow[];
      totals: { bill_count: number; subtotal: number; tax_amount: number; total_sales: number };
    }>(`/api/reports/daily-sales${buildQuery(params)}`, () => demoStore.getDailySales(params)),
  getPaymentSummary: (params: { date_from?: string; date_to?: string } = {}) =>
    requestOrDemo<{ items: PaymentSummaryRow[]; grand_total: number }>(
      `/api/reports/payment-summary${buildQuery(params)}`,
      () => demoStore.getPaymentSummary(),
    ),
  getPurchaseReport: (params: { date_from?: string; date_to?: string; supplier_id?: string } = {}) =>
    requestOrDemo<{
      items: PurchaseReportRow[];
      totals: { order_count: number; total_spend: number; tax_amount: number };
    }>(`/api/reports/purchases${buildQuery(params)}`, () => demoStore.getPurchaseReport()),
  getTransactions: (params: { tx_type?: string; date_from?: string; date_to?: string; search?: string } = {}) =>
    requestOrDemo<{ items: TransactionHistoryRow[] }>(
      `/api/reports/transactions${buildQuery(params)}`,
      () => demoStore.getTransactions(params),
    ),
  getLowStockReport: () =>
    requestOrDemo<{ items: LowStockReportRow[]; total_estimated_cost: number }>(
      "/api/reports/low-stock",
      () => demoStore.getLowStockReport(),
    ),
  getExportCsvUrl: (reportType: string, params: { date_from?: string; date_to?: string } = {}) =>
    `/api/reports/export${buildQuery({ type: reportType, ...params })}`,

  // Local Backup / Sync Status
  getSyncStatus: () =>
    requestOrDemo<SyncStatus>("/api/sync/status", () => demoStore.getSyncStatus()),
  triggerSyncNow: () =>
    requestOrDemo<SyncStatus>("/api/sync/now", () => demoStore.getSyncStatus(), { method: "POST" }),

  // Customers & Credit
  listCustomers: (params: { search?: string; has_credit?: boolean } = {}) =>
    requestOrDemo<{ items: Customer[] }>(`/api/customers${buildQuery(params)}`, () =>
      demoStore.listCustomers(params),
    ),
  getCustomer: (id: number) =>
    requestOrDemo<{ item: Customer }>(`/api/customers/${id}`, () => demoStore.getCustomer(id)),
  createCustomer: (payload: CustomerPayload) =>
    requestOrDemo<{ item: Customer }>("/api/customers", () => demoStore.createCustomer(payload), {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCustomer: (id: number, payload: Partial<CustomerPayload>) =>
    requestOrDemo<{ item: Customer }>(
      `/api/customers/${id}`,
      () => demoStore.updateCustomer(id, payload),
      { method: "PUT", body: JSON.stringify(payload) },
    ),
  getCustomerLedger: (id: number) =>
    requestOrDemo<CustomerLedger>(`/api/customers/${id}/ledger`, () =>
      demoStore.getCustomerLedger(id),
    ),
  recordCustomerPayment: (id: number, payload: CustomerPaymentPayload) =>
    requestOrDemo<{ customer: Customer; payment: CustomerPayment }>(
      `/api/customers/${id}/payments`,
      () => demoStore.recordCustomerPayment(id, payload),
      { method: "POST", body: JSON.stringify(payload) },
    ),

  // Billing & Checkout
  listSales: (limit = 50) =>
    requestOrDemo<{ items: Sale[] }>(`/api/billing/sales${buildQuery({ limit })}`, () =>
      demoStore.listSales(),
    ),
  getSale: (id: number) =>
    requestOrDemo<{ item: Sale }>(`/api/billing/sales/${id}`, () => demoStore.getSale(id)),
  createSale: (payload: CreateSalePayload) =>
    requestOrDemo<{ item: Sale }>("/api/billing/sales", () => demoStore.createSale(payload), {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};
