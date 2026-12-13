import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { InventoryPage } from "./InventoryPage";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

describe("InventoryPage (Mode A Operational Stock Ledger)", () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    mockFetch.mockImplementation((url: string) => {
      if (url.includes("/api/inventory/low-stock")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            count: 1,
            items: [
              {
                id: 2,
                sync_uuid: "u-2",
                sku: "SKU-STP-003",
                barcode: "890143000203",
                name: "Nirapara Puttu Podi 1kg",
                category_id: 2,
                category_name: "Grains & Staples",
                unit: "kg",
                cost_price: 64,
                selling_price: 78,
                gst_rate: 5,
                stock_qty: 4,
                reorder_level: 10,
                is_active: 1,
                created_at: "2026-12-12T10:00:00",
                updated_at: "2026-12-12T10:00:00",
                stock_value: 256,
                status: "LOW_STOCK",
              },
            ],
          }),
        });
      }
      if (url.includes("/api/inventory/movements")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [
              {
                id: 10,
                product_id: 2,
                product_name: "Nirapara Puttu Podi 1kg",
                sku: "SKU-STP-003",
                movement_type: "ADJUSTMENT",
                quantity_delta: 4,
                balance_after: 4,
                reference_type: "OPENING",
                reference_id: 2,
                reason: "Opening stock",
                created_at: "2026-12-12T09:00:00",
              },
            ],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          summary: {
            total_skus: 1,
            low_stock_count: 1,
            out_of_stock_count: 0,
            total_valuation: 256,
          },
          items: [
            {
              id: 2,
              sync_uuid: "u-2",
              sku: "SKU-STP-003",
              barcode: "890143000203",
              name: "Nirapara Puttu Podi 1kg",
              category_id: 2,
              category_name: "Grains & Staples",
              unit: "kg",
              cost_price: 64,
              selling_price: 78,
              gst_rate: 5,
              stock_qty: 4,
              reorder_level: 10,
              is_active: 1,
              created_at: "2026-12-12T10:00:00",
              updated_at: "2026-12-12T10:00:00",
              stock_value: 256,
              status: "LOW_STOCK",
            },
          ],
        }),
      });
    });
  });

  it("keeps operational stock screen free of card soup, uses Banner triage, and supports Adjust/Restock", async () => {
    const onRestock = vi.fn();
    const { container } = render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <ShortcutProvider>
          <InventoryPage onDataChanged={() => {}} onRestockProduct={onRestock} />
        </ShortcutProvider>
      </Theme>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("Nirapara Puttu Podi 1kg").length).toBeGreaterThanOrEqual(1);
    });

    expect(screen.getByText(/നിറപറ പുട്ടുപൊടി 1kg/i)).toBeInTheDocument();
    expect(container.querySelector(".astryx-card")).toBeNull();
    expect(container.querySelector(".astryx-banner")).not.toBeNull();
    expect(screen.queryByText(/1 low stock/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Restock/i }));
    expect(onRestock).toHaveBeenCalledWith(2);

    fireEvent.keyDown(document, { key: "Enter" });
    await waitFor(() => {
      expect(screen.getByText("Adjust Stock")).toBeInTheDocument();
    });
  });
});
