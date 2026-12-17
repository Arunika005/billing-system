import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LayerProvider } from "@astryxdesign/core/Layer";
import { Theme } from "@astryxdesign/core/theme";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { BillingPage } from "./BillingPage";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

const SAMPLE_PRODUCT = {
  id: 1,
  sync_uuid: "p-1",
  sku: "RICE-001",
  barcode: "890000000001",
  name: "Matta Rice 5kg",
  category_id: 1,
  category_name: "Grains",
  unit: "pack",
  cost_price: 250,
  selling_price: 300,
  gst_rate: 5,
  stock_qty: 10,
  reorder_level: 3,
  is_active: 1,
  created_at: "2026-12-01T09:00:00",
  updated_at: "2026-12-15T17:15:00",
};

const SAMPLE_SALE = {
  id: 1,
  sync_uuid: "sale-1",
  invoice_no: "INV-20261216-0001",
  customer_id: null,
  customer_name: null,
  customer_phone: null,
  payment_mode: "CASH" as const,
  subtotal: 300,
  tax_amount: 15,
  total_amount: 315,
  paid_amount: 315,
  credit_amount: 0,
  created_at: "2026-12-16T10:00:00",
  items: [
    {
      id: 1,
      sale_id: 1,
      product_id: 1,
      product_name: SAMPLE_PRODUCT.name,
      sku: SAMPLE_PRODUCT.sku,
      unit: SAMPLE_PRODUCT.unit,
      quantity: 1,
      unit_price: 300,
      gst_rate: 5,
      line_total: 315,
    },
  ],
};

function renderBillingPage(onSaleCompleted = vi.fn()) {
  return render(
    <Theme theme={vellumCobaltTheme} mode="light">
      <LayerProvider>
        <ShortcutProvider>
          <BillingPage onSaleCompleted={onSaleCompleted} />
        </ShortcutProvider>
      </LayerProvider>
    </Theme>,
  );
}

describe("BillingPage", () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    mockFetch.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url === "/api/products") {
        return { ok: true, json: async () => ({ items: [SAMPLE_PRODUCT] }) };
      }
      if (url === "/api/customers") {
        return { ok: true, json: async () => ({ items: [] }) };
      }
      if (url === "/api/billing/sales" && options?.method === "POST") {
        return { ok: true, json: async () => ({ item: SAMPLE_SALE }) };
      }
      throw new Error(`Unexpected request: ${options?.method ?? "GET"} ${url}`);
    });
  });

  it("renders the catalog and completes a cash checkout", async () => {
    const onSaleCompleted = vi.fn().mockResolvedValue(undefined);
    renderBillingPage(onSaleCompleted);

    expect(await screen.findByRole("heading", { name: "Billing & Checkout" })).toBeInTheDocument();
    expect(screen.getByText("Matta Rice 5kg")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Add" }));
    fireEvent.click(await screen.findByRole("button", { name: /Complete Sale/i }));

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/billing/sales",
        expect.objectContaining({
          method: "POST",
          body: JSON.stringify({
            payment_mode: "CASH",
            customer_id: null,
            items: [{ product_id: 1, quantity: 1 }],
          }),
        }),
      );
    });
    expect(await screen.findByText("Invoice INV-20261216-0001")).toBeInTheDocument();
    expect(onSaleCompleted).toHaveBeenCalledOnce();
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    expect(document.body).toHaveClass("print-invoice");
    expect(document.querySelector('[data-print-invoice="true"]')).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Print Invoice" }));
    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });
});
