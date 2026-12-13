import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { allocateRoundedPercentages } from "@/lib/format";
import { ReportAnalyticsGrid } from "./ReportAnalyticsGrid";

vi.mock("react-chartjs-2", () => ({
  Bar: () => <div data-testid="daily-sales-chart" />,
  Doughnut: () => <div data-testid="payment-split-chart" />,
}));

describe("ReportAnalyticsGrid accuracy", () => {
  it("rounds payment mode percentages via largest-remainder so total always equals 100%", () => {
    const pcts = allocateRoundedPercentages([16840, 14120, 3670]);
    expect(pcts.reduce((sum, n) => sum + n, 0)).toBe(100);
    expect(pcts).toEqual([49, 41, 10]);

    expect(allocateRoundedPercentages([0, 0, 0])).toEqual([0, 0, 0]);
  });

  it("renders exact financial numbers with no spring drift when mounted", () => {
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <ReportAnalyticsGrid
          isLoading={false}
          dailySales={[{ sale_date: "2026-12-12", bill_count: 10, subtotal: 33000, tax_amount: 1630, total_sales: 34630 }]}
          salesTotals={{ bill_count: 10, subtotal: 33000, tax_amount: 1630, total_sales: 34630 }}
          payments={[
            { payment_mode: "CASH", bill_count: 5, total_amount: 16840 },
            { payment_mode: "DEBIT", bill_count: 4, total_amount: 14120 },
            { payment_mode: "CREDIT", bill_count: 1, total_amount: 3670 },
          ]}
          purchaseTotals={{ order_count: 2, total_spend: 10203.48, tax_amount: 603.48 }}
          lowStockRows={[]}
        />
      </Theme>,
    );

    expect(screen.getByText(/49%/)).toBeInTheDocument();
    expect(screen.getByText(/41%/)).toBeInTheDocument();
    expect(screen.getByText(/10%/)).toBeInTheDocument();
    expect(screen.queryByText(/11%/)).not.toBeInTheDocument();
  });
});
