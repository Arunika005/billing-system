import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { NewPurchasePage } from "./NewPurchasePage";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

describe("NewPurchasePage", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockImplementation((url: string) => {
      if (url.includes("/api/suppliers")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ id: 1, name: "Metro Wholesale", phone: "9847101010", is_active: 1 }],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 5,
              sku: "SKU-OIL-01",
              name: "Sunflower Oil 1L",
              unit: "ltr",
              cost_price: 120,
              selling_price: 145,
              gst_rate: 5,
              stock_qty: 4,
              reorder_level: 10,
            },
          ],
        }),
      });
    });
  });

  it("pre-populates restocked product and calculates live GST total", async () => {
    const onSaved = vi.fn();
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <NewPurchasePage preselectedProductId={5} onCancel={() => {}} onSaved={onSaved} />
      </Theme>,
    );

    await waitFor(() => {
      expect(screen.getByText("Sunflower Oil 1L")).toBeInTheDocument();
    });
    // 10 units * 120 INR = 1200 subtotal + 60 GST (5%) = 1260 total
    expect(screen.getByText("₹1,200.00")).toBeInTheDocument();
    expect(screen.getByText("₹60.00")).toBeInTheDocument();
    expect(screen.getAllByText("₹1,260.00").length).toBe(2);

    fireEvent.click(screen.getByRole("button", { name: /Back to Purchase History/i }));
  });
});
