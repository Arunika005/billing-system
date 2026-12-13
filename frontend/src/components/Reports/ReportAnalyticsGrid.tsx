import { useMemo } from "react";
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip as ChartTooltip,
} from "chart.js";
import { Bar, Doughnut } from "react-chartjs-2";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import type { DailySalesRow, LowStockReportRow, PaymentSummaryRow } from "@/api/types";
import { NumberTicker } from "@/components/magicui/number-ticker";
import { allocateRoundedPercentages, formatINR } from "@/lib/format";

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, ChartTooltip, Legend);

interface ReportAnalyticsGridProps {
  isLoading: boolean;
  dailySales: DailySalesRow[];
  salesTotals: {
    bill_count: number;
    subtotal: number;
    tax_amount: number;
    total_sales: number;
  };
  payments: PaymentSummaryRow[];
  purchaseTotals: {
    order_count: number;
    total_spend: number;
    tax_amount: number;
  };
  lowStockRows: LowStockReportRow[];
}

/**
 * Mode B dashboard-scorecard analytical grid:
 * Uses largest-remainder integer rounding so payment percentages always sum to 100%,
 * deterministic NumberTicker figures, and responsive Chart.js tick padding.
 */
export function ReportAnalyticsGrid({
  isLoading,
  dailySales,
  salesTotals,
  payments,
  purchaseTotals,
  lowStockRows,
}: ReportAnalyticsGridProps) {
  const isPhone = useMediaQuery("(max-width: 639px)");

  const dailySalesChartData = useMemo(() => {
    const ordered = [...dailySales].reverse();
    return {
      labels: ordered.map((r) => r.sale_date),
      datasets: [
        {
          label: "Daily Sales (INR)",
          data: ordered.map((r) => r.total_sales),
          backgroundColor: "#171513",
          hoverBackgroundColor: "#183BF0",
          borderRadius: 6,
        },
      ],
    };
  }, [dailySales]);

  const paymentChartData = useMemo(() => {
    const modeColorMap: Record<string, string> = {
      CASH: "#171513",
      DEBIT: "#183BF0",
      CREDIT: "#948C78",
    };
    return {
      labels: payments.map((p) => p.payment_mode),
      datasets: [
        {
          data: payments.map((p) => p.total_amount),
          backgroundColor: payments.map((p) => modeColorMap[p.payment_mode] ?? "#8B836E"),
          borderColor: "#FFFDF7",
          borderWidth: 2,
        },
      ],
    };
  }, [payments]);

  const paymentShares = useMemo(
    () => allocateRoundedPercentages(payments.map((p) => p.total_amount)),
    [payments],
  );

  const estimatedReorderCost = useMemo(
    () => lowStockRows.reduce((sum, row) => sum + row.estimated_cost, 0),
    [lowStockRows],
  );

  const topPaymentMode = useMemo(() => {
    if (payments.length === 0) return null;
    return [...payments].sort((a, b) => b.total_amount - a.total_amount)[0];
  }, [payments]);

  return (
    <VStack gap={4}>
      <Section padding={4} dividers={["top", "bottom"]}>
        {isLoading ? (
          <Skeleton height={52} />
        ) : (
          <Grid gap={4} columns={{ minWidth: 160, max: 4, repeat: "fit" }}>
            <VStack gap={0.5}>
              <Text type="supporting" weight="semibold">
                Total Sales
              </Text>
              <Heading level={2} className="kpi-value">
                <NumberTicker value={salesTotals.total_sales} prefix="₹" decimalPlaces={2} />
              </Heading>
            </VStack>
            <VStack gap={0.5}>
              <Text type="supporting" weight="semibold">
                Bills Generated
              </Text>
              <Heading level={2} className="kpi-value">
                <NumberTicker value={salesTotals.bill_count} />
              </Heading>
            </VStack>
            <VStack gap={0.5}>
              <Text type="supporting" weight="semibold">
                Purchase Spend
              </Text>
              <Heading level={2} className="kpi-value">
                <NumberTicker value={purchaseTotals.total_spend} prefix="₹" decimalPlaces={2} />
              </Heading>
            </VStack>
            <VStack gap={0.5}>
              <Text type="supporting" weight="semibold">
                Low-Stock SKUs
              </Text>
              <Heading level={2} className="kpi-value">
                <NumberTicker value={lowStockRows.length} />
              </Heading>
            </VStack>
          </Grid>
        )}
      </Section>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_330px]">
        <Section padding={4}>
          <VStack gap={3}>
            <Heading level={3}>Daily Sales Trend</Heading>
            {isLoading ? (
              <Skeleton height={240} />
            ) : (
              <div className="h-[240px]">
                <Bar
                  data={dailySalesChartData}
                  options={{
                    responsive: true,
                    maintainAspectRatio: false,
                    layout: { padding: { bottom: 10 } },
                    plugins: { legend: { display: false } },
                    scales: {
                      x: {
                        ticks: {
                          color: "#565047",
                          maxRotation: isPhone ? 45 : 30,
                          autoSkip: true,
                          font: { family: '"Plus Jakarta Sans", sans-serif', size: 11 },
                        },
                        grid: { display: false },
                      },
                      y: {
                        ticks: {
                          color: "#565047",
                          font: { family: '"Plus Jakarta Sans", sans-serif', size: 11 },
                        },
                        grid: { color: "#EAE4D2" },
                      },
                    },
                  }}
                />
              </div>
            )}
          </VStack>
        </Section>

        <Section padding={4}>
          <VStack gap={3}>
            <Heading level={3}>Cash, Debit &amp; Credit Split</Heading>
            {isLoading ? (
              <Skeleton height={240} />
            ) : (
              <Grid gap={3} columns={{ minWidth: 150 }}>
                <div className="h-[210px]">
                  <Doughnut
                    data={paymentChartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: {
                        legend: {
                          position: "bottom",
                          labels: {
                            color: "#171513",
                            font: { family: '"Plus Jakarta Sans", sans-serif', size: 12 },
                          },
                        },
                      },
                    }}
                  />
                </div>
                <VStack gap={3} justify="center">
                  {payments.map((p, idx) => {
                    const pct = paymentShares[idx] ?? 0;
                    const variant =
                      p.payment_mode === "CASH"
                        ? "accent"
                        : p.payment_mode === "DEBIT"
                          ? "warning"
                          : "neutral";
                    return (
                      <VStack key={p.payment_mode} gap={1}>
                        <HStack justify="between" align="center" gap={2}>
                          <Text weight="semibold">{p.payment_mode}</Text>
                          <HStack gap={1} align="center">
                            <Text className="tabular-mono">{formatINR(p.total_amount)}</Text>
                            <Text type="supporting" className="tabular-mono">
                              ({pct}%)
                            </Text>
                          </HStack>
                        </HStack>
                        <ProgressBar
                          label={`${p.payment_mode} share`}
                          isLabelHidden
                          value={pct}
                          max={100}
                          variant={variant}
                        />
                      </VStack>
                    );
                  })}
                </VStack>
              </Grid>
            )}
          </VStack>
        </Section>

        <Section padding={4}>
          <VStack gap={3}>
            <Heading level={3}>Store Audit Summary</Heading>
            <Text type="supporting">
              Period snapshot across sales GST, wholesale procurement, and urgent shelf restock outlay.
            </Text>
            <Divider />
            <MetadataList>
              <MetadataListItem label="Output GST">
                <Text weight="semibold" className="tabular-mono">
                  {formatINR(salesTotals.tax_amount)}
                </Text>
              </MetadataListItem>
              <MetadataListItem label="Input GST">
                <Text weight="semibold" className="tabular-mono">
                  {formatINR(purchaseTotals.tax_amount)}
                </Text>
              </MetadataListItem>
              <MetadataListItem label="Lead Payment">
                <Text weight="semibold" maxLines={1} className="tabular-mono">
                  {topPaymentMode
                    ? `${topPaymentMode.payment_mode} · ${formatINR(topPaymentMode.total_amount)}`
                    : "None"}
                </Text>
              </MetadataListItem>
              <MetadataListItem label="Reorder Outlay">
                <Text weight="bold" color="accent" className="tabular-mono">
                  {formatINR(estimatedReorderCost)}
                </Text>
              </MetadataListItem>
            </MetadataList>
          </VStack>
        </Section>
      </div>
    </VStack>
  );
}
