import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { ReportsPage } from "./ReportsPage";

vi.mock("react-chartjs-2", () => ({
  Bar: () => <div data-testid="daily-sales-chart" />,
  Doughnut: () => <div data-testid="payment-split-chart" />,
}));

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

describe("ReportsPage", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    mockFetch.mockImplementation((url: string) => {
      if (url.includes("/api/reports/daily-sales")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ sale_date: "2026-12-12", bill_count: 3, subtotal: 1000, tax_amount: 50, total_sales: 1050 }],
            totals: { bill_count: 3, subtotal: 1000, tax_amount: 50, total_sales: 1050 },
          }),
        });
      }
      if (url.includes("/api/reports/payment-summary")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ payment_mode: "CASH", bill_count: 2, total_amount: 700 }],
            grand_total: 700,
          }),
        });
      }
      if (url.includes("/api/reports/purchases")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ purchase_date: "2026-12-12", order_count: 1, subtotal: 500, tax_amount: 25, total_spend: 525 }],
            totals: { order_count: 1, total_spend: 525, tax_amount: 25 },
          }),
        });
      }
      if (url.includes("/api/reports/transactions")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [
              {
                tx_type: "SALE",
                reference_no: "INV-1001",
                party_name: "Walk-in Customer",
                payment_mode: "CASH",
                amount: 350,
                created_at: "2026-12-12T10:00:00",
              },
            ],
          }),
        });
      }
      if (url === "/api/customers") {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [
              {
                id: 1,
                sync_uuid: "customer-1",
                name: "Ananya Menon",
                phone: "9847001122",
                credit_balance: 450,
                created_at: "2026-12-01T09:00:00",
                updated_at: "2026-12-15T17:15:00",
              },
            ],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 2,
              sku: "SKU-OIL-01",
              name: "Sunflower Oil 1L",
              category_name: "Staples",
              unit: "ltr",
              stock_qty: 3,
              reorder_level: 10,
              suggested_order_qty: 17,
              estimated_cost: 2210,
            },
          ],
          total_estimated_cost: 2210,
        }),
      });
    });
  });

  it("renders report charts, KPI metrics, and switches report tabs", async () => {
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <ReportsPage />
      </Theme>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("daily-sales-chart")).toBeInTheDocument();
    });
    expect(screen.getByTestId("payment-split-chart")).toBeInTheDocument();

    fireEvent.click(screen.getAllByText(/Low-Stock Report/i)[0]);
    await waitFor(() => {
      expect(screen.getByText("Sunflower Oil 1L")).toBeInTheDocument();
    });

    fireEvent.click(screen.getAllByText("Customer Credit")[0]);
    expect(screen.getByText("Ananya Menon")).toBeInTheDocument();
    expect(screen.getAllByText("₹450.00")).toHaveLength(2);
  });
});
