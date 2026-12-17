import { useCallback, useEffect, useState } from "react";
import { ArrowRight, WarningCircle } from "@phosphor-icons/react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import { api } from "@/api/client";
import type { Customer, LowStockReportRow, Product, TransactionHistoryRow } from "@/api/types";
import type { AppRoute } from "@/components/Layout/AppFrame";
import { formatINR, roundMoney } from "@/lib/format";

interface DashboardPageProps {
  onNavigate: (route: AppRoute) => void;
}

interface DashboardData {
  products: Product[];
  customers: Customer[];
  todaySales: number;
  todayTransactions: number;
  lowStock: LowStockReportRow[];
  recentSales: TransactionHistoryRow[];
}

function getToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function formatTimestamp(value: string): string {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? value
    : parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const today = getToday();
      const [products, customers, sales, lowStock, transactions] = await Promise.all([
        api.listProducts(),
        api.listCustomers(),
        api.getDailySales({ date_from: today, date_to: today }),
        api.getLowStockReport(),
        api.getTransactions({ tx_type: "SALE" }),
      ]);
      setData({
        products: products.items,
        customers: customers.items,
        todaySales: sales.totals.total_sales,
        todayTransactions: sales.totals.bill_count,
        lowStock: lowStock.items,
        recentSales: transactions.items.slice(0, 5),
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Could not load store overview.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const columns: TableColumn<TransactionHistoryRow>[] = [
    {
      key: "created_at",
      header: "Date",
      renderCell: (sale) => (
        <Text type="supporting" className="tabular-mono">
          {formatTimestamp(sale.created_at)}
        </Text>
      ),
    },
    {
      key: "reference_no",
      header: "Invoice",
      renderCell: (sale) => (
        <Text weight="semibold" className="code-mono">
          {sale.reference_no}
        </Text>
      ),
    },
    {
      key: "party_name",
      header: "Customer",
      renderCell: (sale) => <Text>{sale.party_name}</Text>,
    },
    {
      key: "payment_mode",
      header: "Payment",
      renderCell: (sale) => <Text>{sale.payment_mode}</Text>,
    },
    {
      key: "amount",
      header: "Total",
      align: "end",
      renderCell: (sale) => (
        <Text weight="bold" className="tabular-mono">
          {formatINR(sale.amount)}
        </Text>
      ),
    },
  ];

  const outstandingCredit = roundMoney(
    (data?.customers ?? []).reduce((total, customer) => total + customer.credit_balance, 0),
  );

  return (
    <VStack gap={4}>
      <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
        <HStack justify="between" align="end" wrap="wrap" gap={3}>
          <VStack gap={1}>
            <Heading level={1} weight="bold">
              Store Dashboard
            </Heading>
            <Text type="supporting">Today&apos;s performance and current store activity.</Text>
          </VStack>
          <HStack gap={2} wrap="wrap">
            <Button
              variant="secondary"
              label="New Sale"
              icon={<Icon icon={ArrowRight} size="sm" />}
              onClick={() => onNavigate("billing")}
            />
            <Button
              variant="primary"
              label="View Reports"
              onClick={() => onNavigate("reports")}
            />
          </HStack>
        </HStack>
      </Section>

      {loadError && (
        <Banner
          status="error"
          title="Could not load store overview"
          description={loadError}
          endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadDashboard} />}
        />
      )}

      <Grid gap={3} columns={{ minWidth: 180, max: 3, repeat: "fit" }}>
        <Metric label="Active Products" value={isLoading ? null : String(data?.products.length ?? 0)} />
        <Metric label="Customers" value={isLoading ? null : String(data?.customers.length ?? 0)} />
        <Metric label="Today's Sales" value={isLoading ? null : formatINR(data?.todaySales ?? 0)} />
        <Metric
          label="Today's Transactions"
          value={isLoading ? null : String(data?.todayTransactions ?? 0)}
        />
        <Metric label="Outstanding Credit" value={isLoading ? null : formatINR(outstandingCredit)} />
        <Metric label="Low-Stock Products" value={isLoading ? null : String(data?.lowStock.length ?? 0)} />
      </Grid>

      <Grid gap={4} columns={{ minWidth: 480, max: 2 }}>
        <Section padding={4}>
          <VStack gap={3}>
            <HStack justify="between" align="center">
              <Heading level={2} weight="bold">
                Recent Sales
              </Heading>
              <Button
                size="sm"
                variant="ghost"
                label="All Reports"
                onClick={() => onNavigate("reports")}
              />
            </HStack>
            {isLoading ? (
              <VStack gap={2}>
                <Skeleton height={44} />
                <Skeleton height={44} />
                <Skeleton height={44} />
              </VStack>
            ) : (
              <div className="ledger-sheet pos-table-scroll dashboard-sales-table">
                <Table
                  data={data?.recentSales ?? []}
                  columns={columns}
                  idKey="reference_no"
                  density="balanced"
                  emptyState={
                    <EmptyState
                      title="No sales yet"
                      description="Completed checkout invoices will appear here."
                      actions={
                        <Button
                          variant="secondary"
                          label="Start a Sale"
                          onClick={() => onNavigate("billing")}
                        />
                      }
                    />
                  }
                />
              </div>
            )}
          </VStack>
        </Section>

        <Section padding={4}>
          <VStack gap={3}>
            <HStack justify="between" align="center">
              <HStack gap={2} align="center">
                <Icon icon={WarningCircle} color="accent" size="sm" />
                <Heading level={2} weight="bold">
                  Stock Attention
                </Heading>
              </HStack>
              <Button
                size="sm"
                variant="ghost"
                label="Inventory"
                onClick={() => onNavigate("inventory")}
              />
            </HStack>
            {isLoading ? (
              <VStack gap={2}>
                <Skeleton height={44} />
                <Skeleton height={44} />
              </VStack>
            ) : data?.lowStock.length ? (
              <VStack gap={2}>
                {data.lowStock.slice(0, 5).map((product) => (
                  <HStack key={product.id} justify="between" align="center" gap={3}>
                    <VStack gap={0.5}>
                      <Text weight="semibold">{product.name}</Text>
                      <Text type="supporting" className="code-mono">
                        {product.sku}
                      </Text>
                    </VStack>
                    <Text weight="semibold" className="tabular-mono">
                      {product.stock_qty} / {product.reorder_level} {product.unit}
                    </Text>
                  </HStack>
                ))}
              </VStack>
            ) : (
              <EmptyState
                title="Stock levels look good"
                description="Products at or below their reorder level will be listed here."
              />
            )}
          </VStack>
        </Section>
      </Grid>
    </VStack>
  );
}

function Metric({ label, value }: { label: string; value: string | null }) {
  return (
    <Section padding={4}>
      <VStack gap={1}>
        <Text type="supporting" weight="semibold">
          {label}
        </Text>
        {value === null ? (
          <Skeleton height={32} />
        ) : (
          <Heading level={2} weight="bold" className="tabular-mono">
            {value}
          </Heading>
        )}
      </VStack>
    </Section>
  );
}
