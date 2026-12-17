import { useCallback, useEffect, useState } from "react";
import { DownloadSimple, Printer } from "@phosphor-icons/react";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import { api } from "@/api/client";
import type {
  Customer,
  DailySalesRow,
  ISODateString,
  LowStockReportRow,
  PaymentSummaryRow,
  PurchaseReportRow,
  TransactionHistoryRow,
} from "@/api/types";
import { ReportAnalyticsGrid } from "@/components/Reports/ReportAnalyticsGrid";
import { getMalayalamProductLabel } from "@/data/keralaLocale";
import { formatINR, roundMoney } from "@/lib/format";

type ReportTab =
  | "sales"
  | "payments"
  | "purchases"
  | "transactions"
  | "low-stock"
  | "customer-credit";

function getIsoOffset(daysAgo: number): ISODateString {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  return date.toISOString().slice(0, 10) as ISODateString;
}

/**
 * Mode B dashboard-scorecard Reports & History:
 * Consolidates all charts, NumberTicker scorecards, written audit commentary, CSV exports,
 * and printable Low-Stock reorder schedules without polluting counter screens.
 */
export function ReportsPage() {
  const [activeTab, setActiveTab] = useState<ReportTab>("sales");
  const [dateFrom, setDateFrom] = useState<ISODateString | undefined>(() => getIsoOffset(30));
  const [dateTo, setDateTo] = useState<ISODateString | undefined>(() => getIsoOffset(0));
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [dailySales, setDailySales] = useState<DailySalesRow[]>([]);
  const [salesTotals, setSalesTotals] = useState({
    bill_count: 0,
    subtotal: 0,
    tax_amount: 0,
    total_sales: 0,
  });
  const [payments, setPayments] = useState<PaymentSummaryRow[]>([]);
  const [purchaseReport, setPurchaseReport] = useState<PurchaseReportRow[]>([]);
  const [purchaseTotals, setPurchaseTotals] = useState({
    order_count: 0,
    total_spend: 0,
    tax_amount: 0,
  });
  const [transactions, setTransactions] = useState<TransactionHistoryRow[]>([]);
  const [lowStockRows, setLowStockRows] = useState<LowStockReportRow[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);

  const loadReports = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const range = { date_from: dateFrom || undefined, date_to: dateTo || undefined };
      const [salesRes, payRes, purRes, txRes, lowRes, customerRes] = await Promise.all([
        api.getDailySales(range),
        api.getPaymentSummary(range),
        api.getPurchaseReport(range),
        api.getTransactions(range),
        api.getLowStockReport(),
        api.listCustomers(),
      ]);
      setDailySales(salesRes.items);
      setSalesTotals(salesRes.totals);
      setPayments(payRes.items);
      setPurchaseReport(purRes.items);
      setPurchaseTotals(purRes.totals);
      setTransactions(txRes.items);
      setLowStockRows(lowRes.items);
      setCustomers(customerRes.items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load reports");
    } finally {
      setIsLoading(false);
    }
  }, [dateFrom, dateTo]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const resetDateFilter = () => {
    setDateFrom(getIsoOffset(30));
    setDateTo(getIsoOffset(0));
  };

  const salesColumns: TableColumn<DailySalesRow>[] = [
    {
      key: "sale_date",
      header: "Date",
      renderCell: (row) => (
        <Text weight="semibold" className="tabular-mono">
          {row.sale_date}
        </Text>
      ),
    },
    {
      key: "bill_count",
      header: "Bills",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{row.bill_count}</Text>,
    },
    {
      key: "subtotal",
      header: "Subtotal",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{formatINR(row.subtotal)}</Text>,
    },
    {
      key: "tax_amount",
      header: "GST",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{formatINR(row.tax_amount)}</Text>,
    },
    {
      key: "total_sales",
      header: "Total Sales",
      align: "end",
      renderCell: (row) => (
        <Text weight="bold" className="tabular-mono">
          {formatINR(row.total_sales)}
        </Text>
      ),
    },
  ];

  const paymentColumns: TableColumn<PaymentSummaryRow>[] = [
    {
      key: "payment_mode",
      header: "Payment Mode",
      renderCell: (row) => <Badge variant="neutral" label={row.payment_mode} />,
    },
    {
      key: "bill_count",
      header: "Transactions",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{row.bill_count}</Text>,
    },
    {
      key: "total_amount",
      header: "Amount",
      align: "end",
      renderCell: (row) => (
        <Text weight="bold" className="tabular-mono">
          {formatINR(row.total_amount)}
        </Text>
      ),
    },
  ];

  const purchaseColumns: TableColumn<PurchaseReportRow>[] = [
    {
      key: "purchase_date",
      header: "Date",
      renderCell: (row) => (
        <Text weight="semibold" className="tabular-mono">
          {row.purchase_date}
        </Text>
      ),
    },
    {
      key: "order_count",
      header: "Orders",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{row.order_count}</Text>,
    },
    {
      key: "tax_amount",
      header: "GST Tax",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{formatINR(row.tax_amount)}</Text>,
    },
    {
      key: "total_spend",
      header: "Total Spend",
      align: "end",
      renderCell: (row) => (
        <Text weight="bold" className="tabular-mono">
          {formatINR(row.total_spend)}
        </Text>
      ),
    },
  ];

  const transactionColumns: TableColumn<TransactionHistoryRow>[] = [
    {
      key: "created_at",
      header: "Timestamp",
      renderCell: (row) => (
        <Text type="supporting" className="tabular-mono">
          {row.created_at.slice(0, 16).replace("T", " ")}
        </Text>
      ),
    },
    {
      key: "tx_type",
      header: "Type",
      renderCell: (row) => (
        <Badge
          variant={row.tx_type === "SALE" ? "success" : row.tx_type === "PURCHASE" ? "warning" : "neutral"}
          label={row.tx_type}
        />
      ),
    },
    {
      key: "reference_no",
      header: "Reference",
      renderCell: (row) => (
        <Text weight="semibold" className="code-mono">
          {row.reference_no}
        </Text>
      ),
    },
    {
      key: "party_name",
      header: "Party",
      renderCell: (row) => <Text>{row.party_name}</Text>,
    },
    {
      key: "payment_mode",
      header: "Mode / Status",
      renderCell: (row) => <Text>{row.payment_mode}</Text>,
    },
    {
      key: "amount",
      header: "Amount",
      align: "end",
      renderCell: (row) => (
        <Text weight="bold" className="tabular-mono">
          {formatINR(row.amount)}
        </Text>
      ),
    },
  ];

  const lowStockColumns: TableColumn<LowStockReportRow>[] = [
    {
      key: "sku",
      header: "SKU",
      renderCell: (row) => <Text className="code-mono">{row.sku}</Text>,
    },
    {
      key: "name",
      header: "Product (EN / മലയാളം)",
      renderCell: (row) => {
        const ml = getMalayalamProductLabel(row.sku, row.name);
        return (
          <VStack gap={0.5}>
            <Text weight="semibold">{row.name}</Text>
            {ml && (
              <Text type="supporting" className="malayalam-label">
                {ml}
              </Text>
            )}
            <Text type="supporting">{row.category_name}</Text>
          </VStack>
        );
      },
    },
    {
      key: "stock_qty",
      header: "Current",
      align: "end",
      renderCell: (row) => (
        <HStack gap={1.5} align="center" justify="end">
          <StatusDot
            variant={row.stock_qty === 0 ? "error" : "warning"}
            label={row.stock_qty === 0 ? "Out of stock" : "Low stock"}
          />
          <Text weight="semibold" className="tabular-mono">
            {row.stock_qty} {row.unit}
          </Text>
        </HStack>
      ),
    },
    {
      key: "reorder_level",
      header: "Reorder Level",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{row.reorder_level}</Text>,
    },
    {
      key: "suggested_order_qty",
      header: "Suggested Order",
      align: "end",
      renderCell: (row) => (
        <Text weight="semibold" className="tabular-mono">
          {row.suggested_order_qty} {row.unit}
        </Text>
      ),
    },
    {
      key: "estimated_cost",
      header: "Est. Cost",
      align: "end",
      renderCell: (row) => (
        <Text weight="bold" className="tabular-mono">
          {formatINR(row.estimated_cost)}
        </Text>
      ),
    },
  ];

  const creditColumns: TableColumn<Customer>[] = [
    {
      key: "name",
      header: "Customer",
      renderCell: (customer) => <Text weight="semibold">{customer.name}</Text>,
    },
    {
      key: "phone",
      header: "Phone",
      renderCell: (customer) => <Text className="tabular-mono">{customer.phone}</Text>,
    },
    {
      key: "credit_balance",
      header: "Outstanding Credit",
      align: "end",
      renderCell: (customer) => (
        <Text weight="bold" className="tabular-mono">
          {formatINR(customer.credit_balance)}
        </Text>
      ),
    },
  ];

  const csvTypeMap: Record<Exclude<ReportTab, "customer-credit">, string> = {
    sales: "daily-sales",
    payments: "payment-summary",
    purchases: "purchases",
    transactions: "transactions",
    "low-stock": "low-stock",
  };

  return (
    <VStack gap={4}>
      <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
        <HStack justify="between" align="end" wrap="wrap" gap={3} data-no-print="true">
          <VStack gap={1}>
            <Heading level={1} weight="bold">
              Reports &amp; Store History
            </Heading>
            <Text type="supporting">
              Daily sales performance, payment mode breakdown, transaction ledger, and reorder sheets.
            </Text>
          </VStack>

          <HStack gap={2} wrap="wrap" align="end">
            {activeTab !== "customer-credit" && (
              <>
                <DateInput label="From" value={dateFrom} onChange={(val) => setDateFrom(val)} />
                <DateInput label="To" value={dateTo} onChange={(val) => setDateTo(val)} />
                <Button
                  size="sm"
                  variant="secondary"
                  label="Today"
                  onClick={() => {
                    const today = getIsoOffset(0);
                    setDateFrom(today);
                    setDateTo(today);
                  }}
                />
                <Button
                  size="sm"
                  variant="secondary"
                  label="Last 7 Days"
                  onClick={() => {
                    setDateFrom(getIsoOffset(7));
                    setDateTo(getIsoOffset(0));
                  }}
                />
              </>
            )}
            <Button
              variant="secondary"
              icon={<Icon icon={Printer} size="sm" />}
              label="Print Report"
              onClick={() => window.print()}
            />
            {activeTab !== "customer-credit" && (
              <Button
                variant="primary"
                icon={<Icon icon={DownloadSimple} size="sm" />}
                label="Export CSV"
                href={api.getExportCsvUrl(csvTypeMap[activeTab], {
                  date_from: dateFrom || undefined,
                  date_to: dateTo || undefined,
                })}
              />
            )}
          </HStack>
        </HStack>
      </Section>

      {loadError && (
        <Banner
          status="error"
          title="Could not load report metrics"
          description={loadError}
          endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadReports} />}
        />
      )}

      <ReportAnalyticsGrid
        isLoading={isLoading}
        dailySales={dailySales}
        salesTotals={salesTotals}
        payments={payments}
        purchaseTotals={purchaseTotals}
        lowStockRows={lowStockRows}
      />

      <div className="pos-segmented-scroll max-w-full overflow-x-auto">
        <TabList value={activeTab} onChange={(val) => setActiveTab(val as ReportTab)} hasDivider>
          <Tab value="sales" label="Daily Sales" />
          <Tab value="payments" label="Cash / Debit / Credit" />
          <Tab value="purchases" label="Purchase Reports" />
          <Tab value="transactions" label="Transaction History" />
          <Tab value="low-stock" label="Low-Stock Report" />
          <Tab value="customer-credit" label="Customer Credit" />
        </TabList>
      </div>

      {isLoading ? (
        <VStack gap={2}>
          <Skeleton height={48} />
          <Skeleton height={48} />
        </VStack>
      ) : (
        <div className="ledger-sheet pos-table-scroll">
          {activeTab === "sales" && (
            <Table
              data={dailySales}
              columns={salesColumns}
              idKey="sale_date"
              hasHover
              density="balanced"
              emptyState={
                <EmptyState
                  title="No sales in selected date range"
                  actions={<Button variant="secondary" label="Last 30 Days" onClick={resetDateFilter} />}
                />
              }
            />
          )}
          {activeTab === "payments" && (
            <Table
              data={payments}
              columns={paymentColumns}
              idKey="payment_mode"
              hasHover
              density="balanced"
              emptyState={
                <EmptyState
                  title="No payment records in selected range"
                  actions={<Button variant="secondary" label="Last 30 Days" onClick={resetDateFilter} />}
                />
              }
            />
          )}
          {activeTab === "purchases" && (
            <Table
              data={purchaseReport}
              columns={purchaseColumns}
              idKey="purchase_date"
              hasHover
              density="balanced"
              emptyState={
                <EmptyState
                  title="No purchases in selected date range"
                  actions={<Button variant="secondary" label="Last 30 Days" onClick={resetDateFilter} />}
                />
              }
            />
          )}
          {activeTab === "transactions" && (
            <Table
              data={transactions}
              columns={transactionColumns}
              idKey={(r) => `${r.tx_type}-${r.reference_no}`}
              hasHover
              density="balanced"
              emptyState={
                <EmptyState
                  title="No transactions in selected date range"
                  actions={<Button variant="secondary" label="Last 30 Days" onClick={resetDateFilter} />}
                />
              }
            />
          )}
          {activeTab === "low-stock" && (
            <Table
              data={lowStockRows}
              columns={lowStockColumns}
              idKey="id"
              hasHover
              density="balanced"
              emptyState={
                <EmptyState
                  title="All products are stocked above reorder level"
                  actions={<Button variant="secondary" label="Refresh Report" onClick={loadReports} />}
                />
              }
            />
          )}
          {activeTab === "customer-credit" && (
            <VStack gap={3}>
              <Section padding={4}>
                <HStack justify="between" align="center">
                  <Text weight="semibold">Total Outstanding Customer Credit</Text>
                  <Heading level={3} weight="bold" className="tabular-mono">
                    {formatINR(
                      roundMoney(
                        customers.reduce((total, customer) => total + customer.credit_balance, 0),
                      ),
                    )}
                  </Heading>
                </HStack>
              </Section>
              <Table
                data={customers.filter((customer) => customer.credit_balance > 0)}
                columns={creditColumns}
                idKey="id"
                hasHover
                density="balanced"
                emptyState={
                  <EmptyState
                    title="No outstanding customer credit"
                    description="Credit balances will appear here after credit sales are recorded."
                  />
                }
              />
            </VStack>
          )}
        </div>
      )}
    </VStack>
  );
}
