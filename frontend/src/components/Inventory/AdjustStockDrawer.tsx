import { Banner } from "@astryxdesign/core/Banner";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Drawer, DrawerHeader } from "@astryxdesign/core/Drawer";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

import type { InventoryItem } from "@/api/types";
import { getMalayalamProductLabel } from "@/data/keralaLocale";
import { wouldStockBeNegative } from "@/lib/format";

interface AdjustStockDrawerProps {
  target: InventoryItem | null;
  delta: number;
  reason: string;
  adjustError: string | null;
  isAdjusting: boolean;
  onDeltaChange: (val: number) => void;
  onReasonChange: (val: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

/** Audited stock quantity sheet (Drawer >=768px, BottomSheet <768px) enforcing non-negative stock. */
export function AdjustStockDrawer({
  target,
  delta,
  reason,
  adjustError,
  isAdjusting,
  onDeltaChange,
  onReasonChange,
  onClose,
  onSubmit,
}: AdjustStockDrawerProps) {
  const isPhone = useMediaQuery("(max-width: 767px)");
  const projectedStock = target ? target.stock_qty + delta : 0;
  const isNegativeBlocked = target ? wouldStockBeNegative(target.stock_qty, delta) : false;

  const content = target && (
    <VStack gap={4}>
      <DrawerHeader
        title="Adjust Stock"
        subtitle={
          getMalayalamProductLabel(target.sku, target.name) ||
          `${target.name} (${target.sku})`
        }
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      />
      <Divider />
      <HStack justify="between">
        <Text>Current Stock</Text>
        <Text weight="semibold" className="tabular-mono">
          {target.stock_qty} {target.unit}
        </Text>
      </HStack>
      <FormLayout>
        <NumberInput
          label="Quantity Delta (+ to add, - to deduct)"
          isRequired
          isIntegerOnly
          value={delta}
          onChange={onDeltaChange}
          status={
            isNegativeBlocked
              ? { type: "error", message: "Resulting stock cannot go below 0." }
              : undefined
          }
        />
        <TextInput
          label="Audit Reason"
          isRequired
          placeholder="e.g. Damaged pack write-off or physical stock count"
          value={reason}
          onChange={onReasonChange}
        />
      </FormLayout>
      <HStack justify="between">
        <Text type="supporting">Projected Stock</Text>
        <Text
          weight="bold"
          className={`tabular-mono ${isNegativeBlocked ? "text-[var(--color-error)]" : "text-[var(--color-accent)]"}`}
        >
          {projectedStock} {target.unit}
        </Text>
      </HStack>
      {adjustError && <Banner status="error" title={adjustError} />}
      <HStack justify="end" gap={2}>
        <Button variant="secondary" label="Cancel" onClick={onClose} />
        <Button
          variant="primary"
          label="Save Adjustment"
          isLoading={isAdjusting}
          isDisabled={isNegativeBlocked}
          onClick={onSubmit}
        />
      </HStack>
    </VStack>
  );

  if (isPhone) {
    return (
      <BottomSheet
        isOpen={Boolean(target)}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        label="Adjust Product Stock"
        padding={5}
        purpose="form"
      >
        {content}
      </BottomSheet>
    );
  }

  return (
    <Drawer
      isOpen={Boolean(target)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label="Adjust Product Stock"
      width={420}
      padding={6}
      purpose="form"
    >
      {content}
    </Drawer>
  );
}
