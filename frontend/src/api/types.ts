import type { StockStatus } from "@/lib/format";

export type ISODateString = `${number}${number}${number}${number}-${number}${number}-${number}${number}`;

export type Category = {
  id: number;
  name: string;
  description: string;
};

export type Product = {
  id: number;
  sync_uuid: string;
  sku: string;
  barcode: string | null;
  name: string;
  category_id: number;
  category_name: string;
  unit: string;
  cost_price: number;
  selling_price: number;
  gst_rate: number;
  stock_qty: number;
  reorder_level: number;
  is_active: number;
  created_at: string;
  updated_at: string;
};

export type ProductPayload = {
  sku: string;
  barcode?: string | null;
  name: string;
  category_id: number;
  unit: string;
  cost_price: number;
  selling_price: number;
  gst_rate: number;
  stock_qty?: number;
  reorder_level: number;
};

export type InventoryItem = Product & {
  stock_value: number;
  status: StockStatus;
};

export type StockMovement = {
  id: number;
  product_id: number;
  product_name: string;
  sku: string;
  movement_type: "PURCHASE" | "SALE" | "ADJUSTMENT" | "RETURN";
  quantity_delta: number;
  balance_after: number;
  reference_type: string | null;
  reference_id: number | null;
  reason: string | null;
  created_at: string;
};

export type Supplier = {
  id: number;
  sync_uuid: string;
  name: string;
  phone: string;
  email: string | null;
  gstin: string | null;
  address: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
};

export type SupplierPayload = {
  name: string;
  phone: string;
  email?: string;
  gstin?: string;
  address?: string;
};

export type PurchaseItem = {
  id: number;
  product_id: number;
  product_name: string;
  sku: string;
  unit: string;
  quantity: number;
  unit_cost: number;
  gst_rate: number;
  line_total: number;
};

export type Purchase = {
  id: number;
  sync_uuid: string;
  purchase_no: string;
  supplier_id: number;
  supplier_name: string;
  supplier_invoice_no: string | null;
  purchase_date: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  payment_status: "PAID" | "PENDING" | "PARTIAL";
  notes: string | null;
  created_at: string;
  items?: PurchaseItem[];
};

export type CreatePurchasePayload = {
  supplier_id: number;
  supplier_invoice_no?: string;
  purchase_date: string;
  payment_status: "PAID" | "PENDING" | "PARTIAL";
  notes?: string;
  items: Array<{
    product_id: number;
    quantity: number;
    unit_cost: number;
    gst_rate: number;
  }>;
};

export type DailySalesRow = {
  sale_date: string;
  bill_count: number;
  subtotal: number;
  tax_amount: number;
  total_sales: number;
};

export type PaymentSummaryRow = {
  payment_mode: "CASH" | "DEBIT" | "CREDIT";
  bill_count: number;
  total_amount: number;
};

export type PurchaseReportRow = {
  purchase_date: string;
  order_count: number;
  subtotal: number;
  tax_amount: number;
  total_spend: number;
};

export type TransactionHistoryRow = {
  tx_type: "SALE" | "PURCHASE" | "PAYMENT";
  reference_no: string;
  party_name: string;
  payment_mode: string;
  amount: number;
  created_at: string;
};

export type LowStockReportRow = {
  id: number;
  sku: string;
  name: string;
  category_name: string;
  unit: string;
  stock_qty: number;
  reorder_level: number;
  suggested_order_qty: number;
  estimated_cost: number;
};

export type SyncStatus = {
  mode: "LOCAL_READY" | "CLOUD_SYNCED" | "OFFLINE_QUEUED";
  cloud_configured: boolean;
  pending_count: number;
  last_synced_at: string | null;
  last_error: string | null;
};

export type Customer = {
  id: number;
  sync_uuid: string;
  name: string;
  phone: string;
  credit_balance: number;
  created_at: string;
  updated_at: string;
};

export type CustomerPayload = {
  name: string;
  phone: string;
};

export type CustomerSaleSummary = {
  id: number;
  sync_uuid: string;
  invoice_no: string;
  payment_mode: "CASH" | "DEBIT" | "CREDIT";
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  credit_amount: number;
  created_at: string;
};

export type CustomerPayment = {
  id: number;
  sync_uuid: string;
  customer_id: number;
  amount: number;
  payment_mode: "CASH" | "DEBIT" | "CREDIT";
  notes: string | null;
  created_at: string;
};

export type CustomerPaymentPayload = {
  amount: number;
  payment_mode: "CASH" | "DEBIT";
  notes?: string;
};

export type CustomerLedger = {
  customer: Customer;
  sales: CustomerSaleSummary[];
  payments: CustomerPayment[];
};

export type SaleItem = {
  id: number;
  sale_id: number;
  product_id: number;
  product_name: string;
  sku: string;
  unit: string;
  quantity: number;
  unit_price: number;
  gst_rate: number;
  line_total: number;
};

export type Sale = {
  id: number;
  sync_uuid: string;
  invoice_no: string;
  customer_id: number | null;
  customer_name: string | null;
  customer_phone: string | null;
  payment_mode: "CASH" | "DEBIT" | "CREDIT";
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  credit_amount: number;
  created_at: string;
  items: SaleItem[];
};

export type CreateSalePayload = {
  payment_mode: "CASH" | "DEBIT" | "CREDIT";
  customer_id?: number | null;
  items: Array<{
    product_id: number;
    quantity: number;
  }>;
};
