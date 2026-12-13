import { PencilSimple, Trash } from "@phosphor-icons/react";
import { Button } from "@astryxdesign/core/Button";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Link } from "@astryxdesign/core/Link";
import { Section } from "@astryxdesign/core/Section";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import type { TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import type { Product } from "@/api/types";
import { getMalayalamProductLabel } from "@/data/keralaLocale";
import { classifyStockStatus, formatINR } from "@/lib/format";

export type ProductTableRow = Product & { _isActiveRow: boolean };

interface BuildProductColumnsArgs {
  onInspect: (product: Product) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
}

/** Hairline catalog columns with bilingual Malayalam subtitles and active keyboard row cue. */
export function buildProductColumns({
  onInspect,
  onEdit,
  onDelete,
}: BuildProductColumnsArgs): TableColumn<ProductTableRow>[] {
  return [
    {
      key: "sku",
      header: "SKU / Barcode",
      renderCell: (row) => (
        <Section
          variant="transparent"
          padding={0}
          paddingInlineStart={2}
          dividers={row._isActiveRow ? ["start"] : undefined}
        >
          <VStack gap={0.5}>
            <Text weight="semibold" className="code-mono">
              {row.sku}
            </Text>
            {row.barcode && (
              <Text type="supporting" className="code-mono">
                {row.barcode}
              </Text>
            )}
          </VStack>
        </Section>
      ),
    },
    {
      key: "name",
      header: "Product (EN / മലയാളം)",
      renderCell: (row) => {
        const malayalam = getMalayalamProductLabel(row.sku, row.name);
        return (
          <VStack gap={0.5} align="start">
            <Link onClick={() => onInspect(row)}>
              <Text weight="semibold">{row.name}</Text>
            </Link>
            {malayalam && (
              <Text type="supporting" className="malayalam-label">
                {malayalam}
              </Text>
            )}
            <Text type="supporting">
              {row.category_name} · {row.unit}
            </Text>
          </VStack>
        );
      },
    },
    {
      key: "selling_price",
      header: "MRP / Cost",
      align: "end",
      renderCell: (row) => {
        const marginPct =
          row.selling_price > 0
            ? Math.round(((row.selling_price - row.cost_price) / row.selling_price) * 100)
            : 0;
        return (
          <VStack gap={0.5} align="end">
            <Text weight="semibold" className="tabular-mono">
              {formatINR(row.selling_price)}
            </Text>
            <Text type="supporting" className="tabular-mono">
              Cost {formatINR(row.cost_price)} ({marginPct}%)
            </Text>
          </VStack>
        );
      },
    },
    {
      key: "gst_rate",
      header: "GST",
      align: "end",
      renderCell: (row) => <Text className="tabular-mono">{row.gst_rate}%</Text>,
    },
    {
      key: "stock_qty",
      header: "Available Stock",
      renderCell: (row) => {
        const status = classifyStockStatus(row.stock_qty, row.reorder_level);
        const dotVariant =
          status === "OUT_OF_STOCK" ? "error" : status === "LOW_STOCK" ? "warning" : "success";
        const statusText =
          status === "OUT_OF_STOCK"
            ? "Out of stock"
            : status === "LOW_STOCK"
              ? "Low stock"
              : "In stock";
        return (
          <VStack gap={0.5}>
            <HStack gap={1.5} align="center">
              <StatusDot variant={dotVariant} label={statusText} />
              <Text weight="semibold" className="tabular-mono">
                {row.stock_qty} {row.unit}
              </Text>
            </HStack>
            <Text type="supporting" className="tabular-mono">
              Min {row.reorder_level} {row.unit}
            </Text>
          </VStack>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      renderCell: (row) => (
        <HStack gap={1} justify="end">
          <Button
            size="sm"
            variant="ghost"
            icon={<Icon icon={PencilSimple} size="sm" />}
            label="Edit"
            isIconOnly
            onClick={() => onEdit(row)}
          />
          <Button
            size="sm"
            variant="ghost"
            icon={<Icon icon={Trash} size="sm" />}
            label="Remove"
            isIconOnly
            onClick={() => onDelete(row)}
          />
        </HStack>
      ),
    },
  ];
}
