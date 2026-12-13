import { render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { PurchasesPage } from "./PurchasesPage";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

describe("PurchasesPage (Mode B detail-page Wholesale Invoice)", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockImplementation((url: string) => {
      if (url.includes("/api/suppliers")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [
              {
                id: 1,
                name: "Thrissur Millers & Oils Co.",
                phone: "9847101010",
                gstin: "32AABCT1234F1Z5",
                address: "Swaraj Round West, Thrissur",
                is_active: 1,
              },
            ],
          }),
        });
      }
      if (url.includes("/api/purchases/1")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            item: {
              id: 1,
              sync_uuid: "p-1",
              purchase_no: "PO-20261212-0001",
              supplier_id: 1,
              supplier_name: "Thrissur Millers & Oils Co.",
              supplier_invoice_no: "TM-2026-812",
              purchase_date: "2026-12-12",
              subtotal: 1200,
              tax_amount: 60,
              total_amount: 1260,
              payment_status: "PAID",
              notes: "Morning stock arrival",
              created_at: "2026-12-12T09:00:00",
              items: [
                {
                  id: 1,
                  product_id: 7,
                  product_name: "Kera Pure Coconut Oil 1L",
                  sku: "SKU-STP-004",
                  unit: "ltr",
                  quantity: 6,
                  unit_cost: 200,
                  gst_rate: 5,
                  line_total: 1260,
                },
              ],
            },
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 1,
              sync_uuid: "p-1",
              purchase_no: "PO-20261212-0001",
              supplier_id: 1,
              supplier_name: "Thrissur Millers & Oils Co.",
              supplier_invoice_no: "TM-2026-812",
              purchase_date: "2026-12-12",
              subtotal: 1200,
              tax_amount: 60,
              total_amount: 1260,
              payment_status: "PAID",
              notes: "Morning stock arrival",
              created_at: "2026-12-12T09:00:00",
            },
          ],
        }),
      });
    });
  });

  it("renders PO ledger beside a two-column wholesale receipt with Supplier GSTIN 32 metadata", async () => {
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <PurchasesPage onNewPurchase={() => {}} />
      </Theme>,
    );

    await waitFor(() => {
      expect(screen.getAllByText("PO-20261212-0001").length).toBeGreaterThanOrEqual(1);
    });
    expect(screen.getByText(/32AABCT1234F1Z5/)).toBeInTheDocument();
    expect(screen.getByText(/Kera Pure Coconut Oil 1L/)).toBeInTheDocument();
    expect(screen.getByText(/കേര ശുദ്ധ വെളിച്ചെണ്ണ 1L/i)).toBeInTheDocument();
  });
});
