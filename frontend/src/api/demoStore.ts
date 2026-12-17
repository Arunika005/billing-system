import type {
  Category,
  CreatePurchasePayload,
  CreateSalePayload,
  Customer,
  CustomerLedger,
  CustomerPayload,
  CustomerPayment,
  CustomerPaymentPayload,
  CustomerSaleSummary,
  DailySalesRow,
  InventoryItem,
  LowStockReportRow,
  PaymentSummaryRow,
  Product,
  ProductPayload,
  Purchase,
  PurchaseReportRow,
  Sale,
  SaleItem,
  StockMovement,
  Supplier,
  SupplierPayload,
  SyncStatus,
  TransactionHistoryRow,
} from "./types";
import { ApiError } from "./client";
import { calculatePurchaseTotals, classifyStockStatus, roundMoney } from "@/lib/format";

const CATEGORIES: Category[] = [
  { id: 1, name: "Dairy & Bakery", description: "Milk, butter, paneer, bread" },
  { id: 2, name: "Grains & Staples", description: "Rice, atta, dals, oils, sugar" },
  { id: 3, name: "Beverages", description: "Tea, coffee, juices, water" },
  { id: 4, name: "Snacks & Biscuits", description: "Biscuits, noodles, namkeen" },
  { id: 5, name: "Personal Care", description: "Soaps, oral care, shampoo" },
  { id: 6, name: "Household", description: "Detergents, dishwash, cleaners" },
];

const INITIAL_PRODUCTS: Product[] = [
  { id: 1, sync_uuid: "d-1", sku: "SKU-DAI-001", barcode: "890143000101", name: "Milma Toned Milk 500ml", category_id: 1, category_name: "Dairy & Bakery", unit: "pack", cost_price: 24, selling_price: 28, gst_rate: 0, stock_qty: 48, reorder_level: 15, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 2, sync_uuid: "d-2", sku: "SKU-DAI-002", barcode: "890143000102", name: "Milma Fresh Curd 400g", category_id: 1, category_name: "Dairy & Bakery", unit: "pack", cost_price: 28, selling_price: 34, gst_rate: 5, stock_qty: 6, reorder_level: 12, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 3, sync_uuid: "d-3", sku: "SKU-DAI-003", barcode: "890143000103", name: "Milma Pure Ghee 200ml", category_id: 1, category_name: "Dairy & Bakery", unit: "pack", cost_price: 126, selling_price: 148, gst_rate: 12, stock_qty: 0, reorder_level: 8, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 4, sync_uuid: "d-4", sku: "SKU-STP-001", barcode: "890143000201", name: "Pavizham Jaya Rice 10kg", category_id: 2, category_name: "Grains & Staples", unit: "pack", cost_price: 510, selling_price: 585, gst_rate: 5, stock_qty: 32, reorder_level: 8, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 5, sync_uuid: "d-5", sku: "SKU-STP-002", barcode: "890143000202", name: "Palakkad Matta Rice 5kg", category_id: 2, category_name: "Grains & Staples", unit: "pack", cost_price: 252, selling_price: 295, gst_rate: 5, stock_qty: 40, reorder_level: 10, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 6, sync_uuid: "d-6", sku: "SKU-STP-003", barcode: "890143000203", name: "Nirapara Puttu Podi 1kg", category_id: 2, category_name: "Grains & Staples", unit: "kg", cost_price: 64, selling_price: 78, gst_rate: 5, stock_qty: 7, reorder_level: 12, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 7, sync_uuid: "d-7", sku: "SKU-STP-004", barcode: "890143000204", name: "Kera Pure Coconut Oil 1L", category_id: 2, category_name: "Grains & Staples", unit: "ltr", cost_price: 205, selling_price: 235, gst_rate: 5, stock_qty: 34, reorder_level: 15, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 8, sync_uuid: "d-8", sku: "SKU-BEV-001", barcode: "890143000301", name: "Kanan Devan Tea Dust 500g", category_id: 3, category_name: "Beverages", unit: "pack", cost_price: 154, selling_price: 185, gst_rate: 5, stock_qty: 19, reorder_level: 10, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 9, sync_uuid: "d-9", sku: "SKU-BEV-002", barcode: "890143000302", name: "Bru Roast Coffee 200g", category_id: 3, category_name: "Beverages", unit: "pack", cost_price: 165, selling_price: 198, gst_rate: 18, stock_qty: 4, reorder_level: 8, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 10, sync_uuid: "d-10", sku: "SKU-BEV-004", barcode: "890143000304", name: "Bisleri Mineral Water 1L", category_id: 3, category_name: "Beverages", unit: "ltr", cost_price: 14, selling_price: 20, gst_rate: 18, stock_qty: 96, reorder_level: 24, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 11, sync_uuid: "d-11", sku: "SKU-SNK-001", barcode: "890143000401", name: "Nendran Banana Chips 200g", category_id: 4, category_name: "Snacks & Biscuits", unit: "pack", cost_price: 76, selling_price: 95, gst_rate: 12, stock_qty: 55, reorder_level: 15, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 12, sync_uuid: "d-12", sku: "SKU-SNK-002", barcode: "890143000402", name: "Elite Dates & Carrot Cake 300g", category_id: 4, category_name: "Snacks & Biscuits", unit: "pack", cost_price: 110, selling_price: 135, gst_rate: 5, stock_qty: 5, reorder_level: 12, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 13, sync_uuid: "d-13", sku: "SKU-PER-001", barcode: "890143000501", name: "Chandrika Ayurvedic Soap 125g", category_id: 5, category_name: "Personal Care", unit: "pcs", cost_price: 34, selling_price: 42, gst_rate: 18, stock_qty: 32, reorder_level: 12, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 14, sync_uuid: "d-14", sku: "SKU-PER-002", barcode: "890143000502", name: "Medimix Classic Soap 125g", category_id: 5, category_name: "Personal Care", unit: "pcs", cost_price: 36, selling_price: 45, gst_rate: 18, stock_qty: 0, reorder_level: 10, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 15, sync_uuid: "d-15", sku: "SKU-HOU-001", barcode: "890143000601", name: "Ujala Liquid Supreme 250ml", category_id: 6, category_name: "Household", unit: "pcs", cost_price: 72, selling_price: 88, gst_rate: 18, stock_qty: 17, reorder_level: 10, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
  { id: 16, sync_uuid: "d-16", sku: "SKU-HOU-002", barcode: "890143000602", name: "Exo Dishwash Round Bar 500g", category_id: 6, category_name: "Household", unit: "pcs", cost_price: 44, selling_price: 54, gst_rate: 18, stock_qty: 8, reorder_level: 10, is_active: 1, created_at: "2026-12-06T08:00:00", updated_at: "2026-12-12T08:00:00" },
];

const INITIAL_SUPPLIERS: Supplier[] = [
  { id: 1, sync_uuid: "s-1", name: "Thrissur Millers & Oils Co.", phone: "9847101010", email: "orders@thrissurmillers.in", gstin: "32AABCT1234F1Z5", address: "Swaraj Round West, Thrissur", is_active: 1, created_at: "2026-12-01T09:00:00", updated_at: "2026-12-01T09:00:00" },
  { id: 2, sync_uuid: "s-2", name: "Cochin Dairy & Cold Chain", phone: "9847202020", email: "supply@cochindairy.in", gstin: "32AADCK5678G1Z2", address: "Edappally Bypass, Kochi", is_active: 1, created_at: "2026-12-01T09:00:00", updated_at: "2026-12-01T09:00:00" },
  { id: 3, sync_uuid: "s-3", name: "Malabar Grains & Spices Pvt Ltd", phone: "9847303030", email: "sales@malabargrains.in", gstin: "32AAECM9012H1Z8", address: "Market Road, Ernakulam", is_active: 1, created_at: "2026-12-01T09:00:00", updated_at: "2026-12-01T09:00:00" },
  { id: 4, sync_uuid: "s-4", name: "Travancore FMCG Agencies", phone: "9847404040", email: "dispatch@travancorefmcg.in", gstin: "32AAHFT3456J1Z1", address: "Chalai Bazaar, Thiruvananthapuram", is_active: 1, created_at: "2026-12-01T09:00:00", updated_at: "2026-12-01T09:00:00" },
];

function dateShift(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

const INITIAL_PURCHASES: Purchase[] = [
  {
    id: 1,
    sync_uuid: "p-1",
    purchase_no: `PO-${dateShift(3).replaceAll("-", "")}-0001`,
    supplier_id: 3,
    supplier_name: "Malabar Grains & Spices Pvt Ltd",
    supplier_invoice_no: "MG-2026-104",
    purchase_date: dateShift(3),
    subtotal: 8124,
    tax_amount: 406.2,
    total_amount: 8530.2,
    payment_status: "PAID",
    notes: "Weekly Jaya & Matta rice stock replenishment",
    created_at: `${dateShift(3)}T10:15:00`,
    items: [
      { id: 1, product_id: 4, product_name: "Pavizham Jaya Rice 10kg", sku: "SKU-STP-001", unit: "pack", quantity: 10, unit_cost: 510, gst_rate: 5, line_total: 5355 },
      { id: 2, product_id: 5, product_name: "Palakkad Matta Rice 5kg", sku: "SKU-STP-002", unit: "pack", quantity: 12, unit_cost: 252, gst_rate: 5, line_total: 3175.2 },
    ],
  },
  {
    id: 2,
    sync_uuid: "p-2",
    purchase_no: `PO-${dateShift(1).replaceAll("-", "")}-0001`,
    supplier_id: 1,
    supplier_name: "Thrissur Millers & Oils Co.",
    supplier_invoice_no: "TM-2026-812",
    purchase_date: dateShift(1),
    subtotal: 1476,
    tax_amount: 197.28,
    total_amount: 1673.28,
    payment_status: "PENDING",
    notes: "Nendran chips and mineral water delivery",
    created_at: `${dateShift(1)}T15:40:00`,
    items: [
      { id: 3, product_id: 10, product_name: "Bisleri Mineral Water 1L", sku: "SKU-BEV-004", unit: "ltr", quantity: 24, unit_cost: 14, gst_rate: 18, line_total: 396.48 },
      { id: 4, product_id: 11, product_name: "Nendran Banana Chips 200g", sku: "SKU-SNK-001", unit: "pack", quantity: 15, unit_cost: 76, gst_rate: 12, line_total: 1276.8 },
    ],
  },
];

const INITIAL_MOVEMENTS: StockMovement[] = [
  { id: 1, product_id: 10, product_name: "Bisleri Mineral Water 1L", sku: "SKU-BEV-004", movement_type: "PURCHASE", quantity_delta: 24, balance_after: 96, reference_type: "PURCHASE", reference_id: 2, reason: "Purchase TM-2026-812", created_at: `${dateShift(1)}T15:40:00` },
  { id: 2, product_id: 11, product_name: "Nendran Banana Chips 200g", sku: "SKU-SNK-001", movement_type: "PURCHASE", quantity_delta: 15, balance_after: 55, reference_type: "PURCHASE", reference_id: 2, reason: "Purchase TM-2026-812", created_at: `${dateShift(1)}T15:40:00` },
  { id: 3, product_id: 4, product_name: "Pavizham Jaya Rice 10kg", sku: "SKU-STP-001", movement_type: "PURCHASE", quantity_delta: 10, balance_after: 32, reference_type: "PURCHASE", reference_id: 1, reason: "Purchase MG-2026-104", created_at: `${dateShift(3)}T10:15:00` },
  { id: 4, product_id: 2, product_name: "Milma Fresh Curd 400g", sku: "SKU-DAI-002", movement_type: "SALE", quantity_delta: -4, balance_after: 6, reference_type: "SALE", reference_id: 104, reason: "Sale #104", created_at: `${dateShift(0)}T11:20:00` },
];

const DAILY_SALES_SEED: DailySalesRow[] = [
  { sale_date: dateShift(0), bill_count: 14, subtotal: 4280, tax_amount: 312, total_sales: 4592 },
  { sale_date: dateShift(1), bill_count: 18, subtotal: 5640, tax_amount: 418, total_sales: 6058 },
  { sale_date: dateShift(2), bill_count: 16, subtotal: 4920, tax_amount: 345, total_sales: 5265 },
  { sale_date: dateShift(3), bill_count: 12, subtotal: 3710, tax_amount: 268, total_sales: 3978 },
  { sale_date: dateShift(4), bill_count: 11, subtotal: 3180, tax_amount: 224, total_sales: 3404 },
  { sale_date: dateShift(5), bill_count: 19, subtotal: 6150, tax_amount: 455, total_sales: 6605 },
  { sale_date: dateShift(6), bill_count: 15, subtotal: 4410, tax_amount: 318, total_sales: 4728 },
];

const PAYMENT_SUMMARY_SEED: PaymentSummaryRow[] = [
  { payment_mode: "CASH", bill_count: 54, total_amount: 16840 },
  { payment_mode: "DEBIT", bill_count: 39, total_amount: 14120 },
  { payment_mode: "CREDIT", bill_count: 12, total_amount: 3670 },
];

const INITIAL_CUSTOMERS: Customer[] = [
  { id: 1, sync_uuid: "c-1", name: "Ananya Menon", phone: "9847001122", credit_balance: 450, created_at: "2026-12-01T09:00:00", updated_at: "2026-12-15T17:15:00" },
  { id: 2, sync_uuid: "c-2", name: "Ramesh Nair", phone: "9847002233", credit_balance: 0, created_at: "2026-12-03T10:30:00", updated_at: "2026-12-10T11:20:00" },
  { id: 3, sync_uuid: "c-3", name: "Deepak Varma", phone: "9847003344", credit_balance: 820, created_at: "2026-12-05T14:00:00", updated_at: "2026-12-14T18:45:00" },
];

const INITIAL_CUSTOMER_SALES: Record<number, CustomerSaleSummary[]> = {
  1: [
    { id: 101, sync_uuid: "cs-1", invoice_no: "INV-20261214-0001", payment_mode: "CREDIT", subtotal: 784.76, tax_amount: 39.24, total_amount: 824, paid_amount: 0, credit_amount: 824, created_at: `${dateShift(2)}T16:10:00` },
  ],
  3: [
    { id: 102, sync_uuid: "cs-2", invoice_no: "INV-20261215-0003", payment_mode: "CREDIT", subtotal: 780.95, tax_amount: 39.05, total_amount: 820, paid_amount: 0, credit_amount: 820, created_at: `${dateShift(1)}T18:45:00` },
  ],
};

const INITIAL_CUSTOMER_PAYMENTS: Record<number, CustomerPayment[]> = {
  1: [
    { id: 1, sync_uuid: "cp-1", customer_id: 1, amount: 374, payment_mode: "CASH", notes: "Partial counter settlement", created_at: `${dateShift(1)}T17:15:00` },
  ],
};

class DemoStore {
  private categories = [...CATEGORIES];
  private products = structuredClone(INITIAL_PRODUCTS);
  private suppliers = structuredClone(INITIAL_SUPPLIERS);
  private purchases = structuredClone(INITIAL_PURCHASES);
  private movements = structuredClone(INITIAL_MOVEMENTS);
  private customers = structuredClone(INITIAL_CUSTOMERS);
  private customerSales = structuredClone(INITIAL_CUSTOMER_SALES);
  private customerPayments = structuredClone(INITIAL_CUSTOMER_PAYMENTS);
  private sales: Sale[] = [];
  private nextId = 200;

  private inventoryItem(p: Product): InventoryItem {
    return {
      ...p,
      stock_value: roundMoney(p.stock_qty * p.cost_price),
      status: classifyStockStatus(p.stock_qty, p.reorder_level),
    };
  }

  listCategories() {
    return { items: [...this.categories] };
  }

  listProducts(params: { search?: string; category_id?: string; include_inactive?: boolean } = {}) {
    const q = (params.search ?? "").trim().toLowerCase();
    const catId = params.category_id ? Number(params.category_id) : null;
    const items = this.products.filter((p) => {
      if (!params.include_inactive && p.is_active !== 1) return false;
      if (catId && p.category_id !== catId) return false;
      if (q) {
        const hay = `${p.name} ${p.sku} ${p.barcode ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return { items };
  }

  lookupProductByCode(code: string) {
    const clean = code.trim().toLowerCase();
    const match = this.products.find(
      (p) => p.is_active === 1 && (p.barcode?.toLowerCase() === clean || p.sku.toLowerCase() === clean),
    );
    if (!match) {
      throw new ApiError(404, "NOT_FOUND", `No active product found for code '${code}'.`);
    }
    return { item: match };
  }

  createProduct(payload: ProductPayload) {
    const sku = payload.sku.trim().toUpperCase();
    if (this.products.some((p) => p.sku === sku)) {
      throw new ApiError(409, "CONFLICT", "A product with the same SKU already exists.");
    }
    const cat = this.categories.find((c) => c.id === payload.category_id) ?? this.categories[0];
    const now = new Date().toISOString().slice(0, 19);
    const created: Product = {
      id: ++this.nextId,
      sync_uuid: `demo-${this.nextId}`,
      sku,
      barcode: payload.barcode ?? null,
      name: payload.name.trim(),
      category_id: cat.id,
      category_name: cat.name,
      unit: payload.unit,
      cost_price: payload.cost_price,
      selling_price: payload.selling_price,
      gst_rate: payload.gst_rate,
      stock_qty: payload.stock_qty ?? 0,
      reorder_level: payload.reorder_level,
      is_active: 1,
      created_at: now,
      updated_at: now,
    };
    this.products.unshift(created);
    return { item: created };
  }

  updateProduct(id: number, payload: Partial<ProductPayload>) {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new ApiError(404, "NOT_FOUND", `Product ${id} not found.`);
    const cat = payload.category_id
      ? (this.categories.find((c) => c.id === payload.category_id) ?? this.categories[0])
      : null;
    const updated: Product = {
      ...this.products[idx],
      ...payload,
      category_name: cat ? cat.name : this.products[idx].category_name,
      updated_at: new Date().toISOString().slice(0, 19),
    };
    this.products[idx] = updated;
    return { item: updated };
  }

  deleteProduct(id: number): { action: "deleted" | "archived"; id: number } {
    const idx = this.products.findIndex((p) => p.id === id);
    if (idx === -1) throw new ApiError(404, "NOT_FOUND", `Product ${id} not found.`);
    this.products[idx] = { ...this.products[idx], is_active: 0 };
    return { action: "archived", id };
  }

  listInventory(params: { search?: string; filter?: string } = {}) {
    const active = this.products.filter((p) => p.is_active === 1).map((p) => this.inventoryItem(p));
    const lowCount = active.filter((i) => i.status === "LOW_STOCK").length;
    const outCount = active.filter((i) => i.status === "OUT_OF_STOCK").length;
    const totalValuation = roundMoney(active.reduce((sum, i) => sum + i.stock_value, 0));
    const q = (params.search ?? "").trim().toLowerCase();

    const filtered = active.filter((item) => {
      if (params.filter === "low" && item.status !== "LOW_STOCK") return false;
      if (params.filter === "out" && item.status !== "OUT_OF_STOCK") return false;
      if (q && !`${item.name} ${item.sku} ${item.barcode ?? ""}`.toLowerCase().includes(q)) return false;
      return true;
    });

    return {
      items: filtered,
      summary: {
        total_skus: active.length,
        low_stock_count: lowCount,
        out_of_stock_count: outCount,
        total_valuation: totalValuation,
      },
    };
  }

  listLowStock() {
    const items = this.products
      .filter((p) => p.is_active === 1 && p.stock_qty <= p.reorder_level)
      .map((p) => this.inventoryItem(p))
      .sort((a, b) => a.stock_qty - b.stock_qty);
    return { items, count: items.length };
  }

  adjustStock(payload: { product_id: number; quantity_delta: number; reason: string }) {
    const idx = this.products.findIndex((p) => p.id === payload.product_id);
    if (idx === -1) throw new ApiError(404, "NOT_FOUND", "Product not found.");
    const target = this.products[idx];
    const nextQty = target.stock_qty + payload.quantity_delta;
    if (nextQty < 0) {
      throw new ApiError(
        409,
        "INSUFFICIENT_STOCK",
        `Product '${target.name}' has ${target.stock_qty} units; cannot deduct ${Math.abs(payload.quantity_delta)}.`,
      );
    }
    this.products[idx] = { ...target, stock_qty: nextQty, updated_at: new Date().toISOString().slice(0, 19) };
    const movement: StockMovement = {
      id: ++this.nextId,
      product_id: target.id,
      product_name: target.name,
      sku: target.sku,
      movement_type: "ADJUSTMENT",
      quantity_delta: payload.quantity_delta,
      balance_after: nextQty,
      reference_type: "MANUAL",
      reference_id: null,
      reason: payload.reason,
      created_at: new Date().toISOString().slice(0, 19),
    };
    this.movements.unshift(movement);
    return { item: this.inventoryItem(this.products[idx]), movement };
  }

  listMovements() {
    return { items: [...this.movements] };
  }

  listSuppliers(params: { search?: string } = {}) {
    const q = (params.search ?? "").trim().toLowerCase();
    const items = this.suppliers.filter((s) =>
      q ? `${s.name} ${s.phone} ${s.gstin ?? ""}`.toLowerCase().includes(q) : true,
    );
    return { items };
  }

  createSupplier(payload: SupplierPayload) {
    const now = new Date().toISOString().slice(0, 19);
    const created: Supplier = {
      id: ++this.nextId,
      sync_uuid: `sup-${this.nextId}`,
      name: payload.name.trim(),
      phone: payload.phone.trim(),
      email: payload.email || null,
      gstin: payload.gstin ? payload.gstin.toUpperCase() : null,
      address: payload.address || null,
      is_active: 1,
      created_at: now,
      updated_at: now,
    };
    this.suppliers.unshift(created);
    return { item: created };
  }

  updateSupplier(id: number, payload: Partial<SupplierPayload>) {
    const idx = this.suppliers.findIndex((s) => s.id === id);
    if (idx === -1) throw new ApiError(404, "NOT_FOUND", "Supplier not found.");
    this.suppliers[idx] = {
      ...this.suppliers[idx],
      ...payload,
      updated_at: new Date().toISOString().slice(0, 19),
    };
    return { item: this.suppliers[idx] };
  }

  listPurchases(params: { supplier_id?: string } = {}) {
    const sid = params.supplier_id ? Number(params.supplier_id) : null;
    const items = this.purchases.filter((p) => (sid ? p.supplier_id === sid : true));
    return { items };
  }

  getPurchase(id: number) {
    const match = this.purchases.find((p) => p.id === id);
    if (!match) throw new ApiError(404, "NOT_FOUND", "Purchase not found.");
    return { item: match };
  }

  createPurchase(payload: CreatePurchasePayload) {
    const supplier = this.suppliers.find((s) => s.id === payload.supplier_id);
    if (!supplier) throw new ApiError(422, "VALIDATION_ERROR", "Supplier not found.");
    const totals = calculatePurchaseTotals(payload.items);
    const id = ++this.nextId;
    const poNo = `PO-${payload.purchase_date.replaceAll("-", "")}-${String(id).slice(-4)}`;
    const now = new Date().toISOString().slice(0, 19);

    const lineItems = payload.items.map((item, idx) => {
      const pIdx = this.products.findIndex((p) => p.id === item.product_id);
      const prod = this.products[pIdx];
      const nextStock = prod.stock_qty + item.quantity;
      this.products[pIdx] = { ...prod, stock_qty: nextStock, cost_price: item.unit_cost, updated_at: now };
      this.movements.unshift({
        id: ++this.nextId,
        product_id: prod.id,
        product_name: prod.name,
        sku: prod.sku,
        movement_type: "PURCHASE",
        quantity_delta: item.quantity,
        balance_after: nextStock,
        reference_type: "PURCHASE",
        reference_id: id,
        reason: `Purchase ${poNo}`,
        created_at: now,
      });
      return {
        id: idx + 1,
        product_id: prod.id,
        product_name: prod.name,
        sku: prod.sku,
        unit: prod.unit,
        quantity: item.quantity,
        unit_cost: item.unit_cost,
        gst_rate: item.gst_rate,
        line_total: roundMoney(item.quantity * item.unit_cost * (1 + item.gst_rate / 100)),
      };
    });

    const created: Purchase = {
      id,
      sync_uuid: `pur-${id}`,
      purchase_no: poNo,
      supplier_id: supplier.id,
      supplier_name: supplier.name,
      supplier_invoice_no: payload.supplier_invoice_no ?? null,
      purchase_date: payload.purchase_date,
      subtotal: totals.subtotal,
      tax_amount: totals.taxAmount,
      total_amount: totals.totalAmount,
      payment_status: payload.payment_status,
      notes: payload.notes ?? null,
      created_at: now,
      items: lineItems,
    };
    this.purchases.unshift(created);
    return { item: created };
  }

  getDailySales(params: { date_from?: string; date_to?: string } = {}) {
    const dailySales = new Map(DAILY_SALES_SEED.map((row) => [row.sale_date, { ...row }]));
    for (const sale of this.sales) {
      const saleDate = sale.created_at.slice(0, 10);
      const row = dailySales.get(saleDate) ?? {
        sale_date: saleDate,
        bill_count: 0,
        subtotal: 0,
        tax_amount: 0,
        total_sales: 0,
      };
      row.bill_count += 1;
      row.subtotal = roundMoney(row.subtotal + sale.subtotal);
      row.tax_amount = roundMoney(row.tax_amount + sale.tax_amount);
      row.total_sales = roundMoney(row.total_sales + sale.total_amount);
      dailySales.set(saleDate, row);
    }
    const items = [...dailySales.values()]
      .filter(
        (row) =>
          (!params.date_from || row.sale_date >= params.date_from) &&
          (!params.date_to || row.sale_date <= params.date_to),
      )
      .sort((a, b) => b.sale_date.localeCompare(a.sale_date));
    return {
      items,
      totals: {
        bill_count: items.reduce((sum, row) => sum + row.bill_count, 0),
        subtotal: roundMoney(items.reduce((sum, row) => sum + row.subtotal, 0)),
        tax_amount: roundMoney(items.reduce((sum, row) => sum + row.tax_amount, 0)),
        total_sales: roundMoney(items.reduce((sum, row) => sum + row.total_sales, 0)),
      },
    };
  }

  getPaymentSummary() {
    return {
      items: PAYMENT_SUMMARY_SEED,
      grand_total: roundMoney(PAYMENT_SUMMARY_SEED.reduce((s, r) => s + r.total_amount, 0)),
    };
  }

  getPurchaseReport() {
    const items: PurchaseReportRow[] = this.purchases.map((p) => ({
      purchase_date: p.purchase_date,
      order_count: 1,
      subtotal: p.subtotal,
      tax_amount: p.tax_amount,
      total_spend: p.total_amount,
    }));
    return {
      items,
      totals: {
        order_count: items.length,
        total_spend: roundMoney(items.reduce((s, r) => s + r.total_spend, 0)),
        tax_amount: roundMoney(items.reduce((s, r) => s + r.tax_amount, 0)),
      },
    };
  }

  getTransactions(params: {
    tx_type?: string;
    date_from?: string;
    date_to?: string;
    search?: string;
  } = {}): { items: TransactionHistoryRow[] } {
    const purchaseTx: TransactionHistoryRow[] = this.purchases.map((p) => ({
      tx_type: "PURCHASE",
      reference_no: p.purchase_no,
      party_name: p.supplier_name,
      payment_mode: p.payment_status,
      amount: p.total_amount,
      created_at: p.created_at,
    }));
    const sampleSales: TransactionHistoryRow[] = [
      { tx_type: "SALE", reference_no: "INV-2026-1007", party_name: "Walk-in Customer", payment_mode: "DEBIT", amount: 1274, created_at: `${dateShift(0)}T11:30:00` },
      { tx_type: "SALE", reference_no: "INV-2026-1006", party_name: "Walk-in Customer", payment_mode: "CASH", amount: 1718, created_at: `${dateShift(1)}T11:30:00` },
    ];
    const liveSaleIds = new Set(this.sales.map((sale) => sale.id));
    const customerSales: TransactionHistoryRow[] = Object.values(this.customerSales)
      .flat()
      .filter((sale) => !liveSaleIds.has(sale.id))
      .map((sale) => {
        const customer = this.customers.find((item) =>
          this.customerSales[item.id]?.some((customerSale) => customerSale.id === sale.id),
        );
        return {
          tx_type: "SALE",
          reference_no: sale.invoice_no,
          party_name: customer?.name ?? "Customer",
          payment_mode: sale.payment_mode,
          amount: sale.total_amount,
          created_at: sale.created_at,
        };
      });
    const liveSales: TransactionHistoryRow[] = this.sales.map((sale) => ({
      tx_type: "SALE",
      reference_no: sale.invoice_no,
      party_name: sale.customer_name ?? "Walk-in Customer",
      payment_mode: sale.payment_mode,
      amount: sale.total_amount,
      created_at: sale.created_at,
    }));
    const payments: TransactionHistoryRow[] = Object.values(this.customerPayments)
      .flat()
      .map((payment) => ({
        tx_type: "PAYMENT",
        reference_no: `PAY-${payment.id}`,
        party_name:
          this.customers.find((customer) => customer.id === payment.customer_id)?.name ?? "Customer",
        payment_mode: payment.payment_mode,
        amount: payment.amount,
        created_at: payment.created_at,
      }));
    const search = params.search?.trim().toLowerCase();
    const items = [...purchaseTx, ...sampleSales, ...customerSales, ...liveSales, ...payments]
      .filter((row) => !params.tx_type || params.tx_type.toUpperCase() === "ALL" || row.tx_type === params.tx_type?.toUpperCase())
      .filter((row) => !params.date_from || row.created_at.slice(0, 10) >= params.date_from)
      .filter((row) => !params.date_to || row.created_at.slice(0, 10) <= params.date_to)
      .filter(
        (row) =>
          !search ||
          row.reference_no.toLowerCase().includes(search) ||
          row.party_name.toLowerCase().includes(search),
      )
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, 200);
    return { items };
  }

  getLowStockReport(): { items: LowStockReportRow[]; total_estimated_cost: number } {
    const items = this.products
      .filter((p) => p.is_active === 1 && p.stock_qty <= p.reorder_level)
      .map((p) => {
        const target = Math.max(p.reorder_level * 2, 10);
        const suggested = Math.max(1, target - p.stock_qty);
        return {
          id: p.id,
          sku: p.sku,
          name: p.name,
          category_name: p.category_name,
          unit: p.unit,
          stock_qty: p.stock_qty,
          reorder_level: p.reorder_level,
          suggested_order_qty: suggested,
          estimated_cost: roundMoney(suggested * p.cost_price),
        };
      });
    return {
      items,
      total_estimated_cost: roundMoney(items.reduce((s, r) => s + r.estimated_cost, 0)),
    };
  }

  getSyncStatus(): SyncStatus {
    return {
      mode: "LOCAL_READY",
      cloud_configured: false,
      pending_count: 0,
      last_synced_at: null,
      last_error: null,
    };
  }

  listCustomers(params: { search?: string; has_credit?: boolean } = {}): { items: Customer[] } {
    const q = (params.search ?? "").trim().toLowerCase();
    const items = this.customers
      .filter((c) => {
        if (params.has_credit && c.credit_balance <= 0) return false;
        if (!q) return true;
        return c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q);
      })
      .sort((a, b) => b.credit_balance - a.credit_balance || a.name.localeCompare(b.name));
    return { items: structuredClone(items) };
  }

  getCustomer(id: number): { item: Customer } {
    const found = this.customers.find((c) => c.id === id);
    if (!found) throw new ApiError(404, "NOT_FOUND", `Customer ${id} not found.`);
    return { item: structuredClone(found) };
  }

  createCustomer(payload: CustomerPayload): { item: Customer } {
    const name = payload.name.trim();
    const phone = payload.phone.replaceAll(/[\s\-().]+/g, "").trim();
    if (!name || !phone) {
      throw new ApiError(422, "VALIDATION_ERROR", "Customer name and phone are required.");
    }
    if (this.customers.some((c) => c.phone === phone)) {
      throw new ApiError(409, "CONFLICT", `Customer with phone '${phone}' already exists.`);
    }
    const now = new Date().toISOString();
    const created: Customer = {
      id: ++this.nextId,
      sync_uuid: `demo-c-${this.nextId}`,
      name,
      phone,
      credit_balance: 0,
      created_at: now,
      updated_at: now,
    };
    this.customers.push(created);
    return { item: structuredClone(created) };
  }

  updateCustomer(id: number, payload: Partial<CustomerPayload>): { item: Customer } {
    const target = this.customers.find((c) => c.id === id);
    if (!target) throw new ApiError(404, "NOT_FOUND", `Customer ${id} not found.`);
    const name = (payload.name ?? target.name).trim();
    const phone = (payload.phone ?? target.phone).replaceAll(/[\s\-().]+/g, "").trim();
    if (!name || !phone) {
      throw new ApiError(422, "VALIDATION_ERROR", "Customer name and phone are required.");
    }
    if (this.customers.some((c) => c.id !== id && c.phone === phone)) {
      throw new ApiError(409, "CONFLICT", `Customer with phone '${phone}' already exists.`);
    }
    target.name = name;
    target.phone = phone;
    target.updated_at = new Date().toISOString();
    return { item: structuredClone(target) };
  }

  getCustomerLedger(id: number): CustomerLedger {
    const { item } = this.getCustomer(id);
    return {
      customer: item,
      sales: structuredClone(this.customerSales[id] ?? []),
      payments: structuredClone(this.customerPayments[id] ?? []),
    };
  }

  recordCustomerPayment(
    id: number,
    payload: CustomerPaymentPayload,
  ): { customer: Customer; payment: CustomerPayment } {
    const target = this.customers.find((c) => c.id === id);
    if (!target) throw new ApiError(404, "NOT_FOUND", `Customer ${id} not found.`);
    const amount = roundMoney(payload.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ApiError(422, "VALIDATION_ERROR", "Payment amount must be greater than zero.");
    }
    if (amount > target.credit_balance) {
      throw new ApiError(
        422,
        "VALIDATION_ERROR",
        `Payment amount (${amount.toFixed(2)}) exceeds current credit balance (${target.credit_balance.toFixed(2)}).`,
      );
    }
    const now = new Date().toISOString();
    target.credit_balance = Math.max(0, roundMoney(target.credit_balance - amount));
    target.updated_at = now;
    const payment: CustomerPayment = {
      id: ++this.nextId,
      sync_uuid: `demo-cp-${this.nextId}`,
      customer_id: id,
      amount,
      payment_mode: payload.payment_mode,
      notes: payload.notes?.trim() || null,
      created_at: now,
    };
    this.customerPayments[id] = [payment, ...(this.customerPayments[id] ?? [])];
    return { customer: structuredClone(target), payment: structuredClone(payment) };
  }

  listSales(): { items: Sale[] } {
    return { items: structuredClone(this.sales) };
  }

  getSale(id: number): { item: Sale } {
    const found = this.sales.find((s) => s.id === id);
    if (!found) throw new ApiError(404, "NOT_FOUND", `Sale ${id} not found.`);
    return { item: structuredClone(found) };
  }

  createSale(payload: CreateSalePayload): { item: Sale } {
    if (!payload.items.length) {
      throw new ApiError(422, "VALIDATION_ERROR", "Cart must contain at least one product.");
    }
    let customer: Customer | undefined;
    if (payload.customer_id) {
      customer = this.customers.find((c) => c.id === payload.customer_id);
      if (!customer) throw new ApiError(404, "NOT_FOUND", `Customer ${payload.customer_id} not found.`);
    }
    if (payload.payment_mode === "CREDIT" && !customer) {
      throw new ApiError(422, "VALIDATION_ERROR", "Customer selection is required for CREDIT sales.");
    }

    const mergedQuantities = new Map<number, number>();
    for (const row of payload.items) {
      if (!Number.isInteger(row.quantity) || row.quantity <= 0) {
        throw new ApiError(422, "VALIDATION_ERROR", "Quantity must be a positive whole number.");
      }
      mergedQuantities.set(
        row.product_id,
        (mergedQuantities.get(row.product_id) ?? 0) + row.quantity,
      );
    }

    const lines: SaleItem[] = [];
    let subtotal = 0;
    let taxAmount = 0;
    for (const [productId, quantity] of mergedQuantities) {
      const product = this.products.find((p) => p.id === productId && p.is_active === 1);
      if (!product) throw new ApiError(404, "NOT_FOUND", `Active product ${productId} not found.`);
      if (product.stock_qty < quantity) {
        throw new ApiError(
          409,
          "INSUFFICIENT_STOCK",
          `Product '${product.name}' has ${product.stock_qty} units available; cannot deduct ${quantity}.`,
        );
      }
      const lineBase = roundMoney(quantity * product.selling_price);
      const lineTax = roundMoney(lineBase * (product.gst_rate / 100));
      const lineTotal = roundMoney(lineBase + lineTax);
      subtotal = roundMoney(subtotal + lineBase);
      taxAmount = roundMoney(taxAmount + lineTax);
      lines.push({
        id: ++this.nextId,
        sale_id: 0,
        product_id: product.id,
        product_name: product.name,
        sku: product.sku,
        unit: product.unit,
        quantity,
        unit_price: product.selling_price,
        gst_rate: product.gst_rate,
        line_total: lineTotal,
      });
    }

    const totalAmount = roundMoney(subtotal + taxAmount);
    const now = new Date().toISOString();
    const saleId = ++this.nextId;
    const invoiceNo = `INV-${now.slice(0, 10).replaceAll("-", "")}-${String(this.sales.length + 1).padStart(4, "0")}`;

    for (const line of lines) {
      line.sale_id = saleId;
      const product = this.products.find((p) => p.id === line.product_id)!;
      product.stock_qty -= line.quantity;
      this.movements.unshift({
        id: ++this.nextId,
        product_id: product.id,
        product_name: product.name,
        sku: product.sku,
        movement_type: "SALE",
        quantity_delta: -line.quantity,
        balance_after: product.stock_qty,
        reference_type: "SALE",
        reference_id: saleId,
        reason: `Sale ${invoiceNo}`,
        created_at: now,
      });
    }

    const isCredit = payload.payment_mode === "CREDIT";
    if (isCredit && customer) {
      customer.credit_balance = roundMoney(customer.credit_balance + totalAmount);
      customer.updated_at = now;
    }

    const sale: Sale = {
      id: saleId,
      sync_uuid: `demo-sale-${saleId}`,
      invoice_no: invoiceNo,
      customer_id: customer?.id ?? null,
      customer_name: customer?.name ?? null,
      customer_phone: customer?.phone ?? null,
      payment_mode: payload.payment_mode,
      subtotal,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      paid_amount: isCredit ? 0 : totalAmount,
      credit_amount: isCredit ? totalAmount : 0,
      created_at: now,
      items: lines,
    };
    this.sales.unshift(sale);
    if (customer) {
      const customerSale: CustomerSaleSummary = {
        id: sale.id,
        sync_uuid: sale.sync_uuid,
        invoice_no: sale.invoice_no,
        payment_mode: sale.payment_mode,
        subtotal: sale.subtotal,
        tax_amount: sale.tax_amount,
        total_amount: sale.total_amount,
        paid_amount: sale.paid_amount,
        credit_amount: sale.credit_amount,
        created_at: sale.created_at,
      };
      this.customerSales[customer.id] = [
        customerSale,
        ...(this.customerSales[customer.id] ?? []),
      ];
    }
    return { item: structuredClone(sale) };
  }
}

export const demoStore = new DemoStore();
