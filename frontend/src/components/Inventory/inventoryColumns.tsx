import { ArrowsLeftRight, ShoppingBag } from "@phosphor-icons/react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Section } from "@astryxdesign/core/Section";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import type { TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import type { InventoryItem, StockMovement } from "@/api/types";
import { getMalayalamProductLabel } from "@/data/keralaLocale";
import { formatINR } from "@/lib/format";

export type InventoryTableRow = InventoryItem & { _isActiveRow: boolean };

interface BuildStockColumnsArgs {
  onAdjust: (item: InventoryItem) => void;
  onRestock: (productId: number) => void;
}

/** Hairline stock ledger columns with bilingual Malayalam subtitles and keyboard active row cue. */
export function buildStockColumns({
  onAdjust,
  onRestock,
}: BuildStockColumnsArgs): TableColumn<InventoryTableRow>[] {
  return [
    {
      key: "sku",
      header: "SKU",
      renderCell: (row) => (
        <Section
          variant="transparent"
          padding={0}
          paddingInlineStart={2}
          dividers={row._isActiveRow ? ["start"] : undefined}
        >
          <Text className="code-mono">{row.sku}</Text>
        </Section>
      ),
    },
    {
      key: "name",
      header: "Product (EN / മലയാളം)",
      renderCell: (row) => {
        const malayalam = getMalayalamProductLabel(row.sku, row.name);
        return (
          <VStack gap={0.5}>
            <Text weight="semibold">{row.name}</Text>
            {malayalam && (
              <Text type="supporting" className="malayalam-label">
                {malayalam}
              </Text>
            )}
            <Text type="supporting">
              {row.category_name} · Min {row.reorder_level} {row.unit}
            </Text>
          </VStack>
        );
      },
    },
    {
      key: "stock_qty",
      header: "Available",
      align: "end",
      renderCell: (row) => (
        <Text weight="semibold" className="tabular-mono">
          {row.stock_qty} {row.unit}
        </Text>
      ),
    },
    {
      key: "stock_value",
      header: "Cost Valuation",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{formatINR(row.stock_value)}</Text>,
    },
    {
      key: "status",
      header: "Status",
      renderCell: (row) => {
        const variant =
          row.status === "OUT_OF_STOCK"
            ? "error"
            : row.status === "LOW_STOCK"
              ? "warning"
              : "success";
        const label =
          row.status === "OUT_OF_STOCK"
            ? "Out of stock"
            : row.status === "LOW_STOCK"
              ? "Low stock"
              : "In stock";
        return (
          <HStack gap={1.5} align="center">
            <StatusDot variant={variant} label={label} />
            <Text type="supporting" weight="semibold">
              {label}
            </Text>
          </HStack>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      renderCell: (row) => (
        <HStack gap={1.5} justify="end">
          <Button
            size="sm"
            variant="secondary"
            icon={<Icon icon={ArrowsLeftRight} size="sm" />}
            label="Adjust"
            isIconOnly
            onClick={() => onAdjust(row)}
          />
          {row.status !== "IN_STOCK" && (
            <Button
              size="sm"
              variant="primary"
              icon={<Icon icon={ShoppingBag} size="sm" />}
              label="Restock"
              isIconOnly
              onClick={() => onRestock(row.id)}
            />
          )}
        </HStack>
      ),
    },
  ];
}

/** Audit trail columns for stock purchases, billing sales, and manual adjustments. */
export function buildMovementColumns(): TableColumn<StockMovement>[] {
  return [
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
      key: "product_name",
      header: "Product",
      renderCell: (row) => {
        const ml = getMalayalamProductLabel(row.sku, row.product_name);
        return (
          <VStack gap={0.5}>
            <Text weight="semibold">{row.product_name}</Text>
            {ml && (
              <Text type="supporting" className="malayalam-label">
                {ml}
              </Text>
            )}
            <Text type="supporting" className="code-mono">
              {row.sku}
            </Text>
          </VStack>
        );
      },
    },
    {
      key: "movement_type",
      header: "Type",
      renderCell: (row) => (
        <Badge
          variant={
            row.movement_type === "PURCHASE"
              ? "success"
              : row.movement_type === "SALE"
                ? "warning"
                : "neutral"
          }
          label={row.movement_type}
        />
      ),
    },
    {
      key: "quantity_delta",
      header: "Change",
      align: "end",
      renderCell: (row) => (
        <Text
          weight="semibold"
          className={`tabular-mono ${row.quantity_delta >= 0 ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}
        >
          {row.quantity_delta > 0 ? `+${row.quantity_delta}` : row.quantity_delta}
        </Text>
      ),
    },
    {
      key: "balance_after",
      header: "Balance",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{row.balance_after}</Text>,
    },
    {
      key: "reason",
      header: "Reason",
      renderCell: (row) => <Text type="supporting">{row.reason ?? "-"}</Text>,
    },
  ];
}
