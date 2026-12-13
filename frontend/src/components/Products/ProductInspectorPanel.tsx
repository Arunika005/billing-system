import { PencilSimple, ShoppingBag } from "@phosphor-icons/react";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { DrawerHeader } from "@astryxdesign/core/Drawer";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import type { Product } from "@/api/types";
import { getMalayalamProductLabel } from "@/data/keralaLocale";
import { classifyStockStatus, formatINR } from "@/lib/format";

interface ProductInspectorPanelProps {
  product: Product;
  onClose: () => void;
  onEdit: (product: Product) => void;
  onRestockProduct?: (productId: number) => void;
}

/** Shared body for docked >1440px LayoutPanel, 768-1440px Drawer, or <768px BottomSheet. */
export function ProductInspectorPanel({
  product,
  onClose,
  onEdit,
  onRestockProduct,
}: ProductInspectorPanelProps) {
  const status = classifyStockStatus(product.stock_qty, product.reorder_level);
  const badgeVariant =
    status === "OUT_OF_STOCK" ? "error" : status === "LOW_STOCK" ? "warning" : "success";

  return (
    <VStack gap={4}>
      <DrawerHeader
        title={product.name}
        subtitle={
          getMalayalamProductLabel(product.sku, product.name) ||
          `${product.sku}${product.barcode ? ` · ${product.barcode}` : ""}`
        }
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      />
      <HStack gap={2} align="center" wrap="wrap">
        <Badge variant="neutral" label={product.category_name} />
        <Text type="supporting" className="code-mono">
          {product.sku}
        </Text>
        <Badge
          variant={badgeVariant}
          label={`${product.stock_qty} ${product.unit}`}
          className="tabular-mono"
        />
      </HStack>
      <Divider />
      <MetadataList>
        <MetadataListItem label="Cost Price">
          <Text className="tabular-mono">{formatINR(product.cost_price)}</Text>
        </MetadataListItem>
        <MetadataListItem label="Selling Price">
          <Text weight="bold" className="tabular-mono">
            {formatINR(product.selling_price)}
          </Text>
        </MetadataListItem>
        <MetadataListItem label="GST Slab">
          <Text className="tabular-mono">{product.gst_rate}%</Text>
        </MetadataListItem>
        <MetadataListItem label="Barcode">
          <Text className="code-mono">{product.barcode ?? "Not assigned"}</Text>
        </MetadataListItem>
        <MetadataListItem label="Reorder Threshold">
          <Text className="tabular-mono">
            {product.reorder_level} {product.unit}
          </Text>
        </MetadataListItem>
      </MetadataList>
      <Divider />
      <HStack gap={2} justify="end">
        <Button
          variant="secondary"
          icon={<Icon icon={PencilSimple} size="sm" />}
          label="Edit Product"
          onClick={() => onEdit(product)}
        />
        {onRestockProduct && (
          <Button
            variant="primary"
            icon={<Icon icon={ShoppingBag} size="sm" />}
            label="Order Stock"
            onClick={() => {
              const id = product.id;
              onClose();
              onRestockProduct(id);
            }}
          />
        )}
      </HStack>
    </VStack>
  );
}
