import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Grid } from "@astryxdesign/core/Grid";
import { HStack } from "@astryxdesign/core/HStack";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Selector } from "@astryxdesign/core/Selector";
import { TextInput } from "@astryxdesign/core/TextInput";
import { VStack } from "@astryxdesign/core/VStack";

import type { Product, ProductPayload } from "@/api/types";

const UNIT_OPTIONS = [
  { value: "pcs", label: "Pieces (pcs)" },
  { value: "kg", label: "Kilogram (kg)" },
  { value: "g", label: "Grams (g)" },
  { value: "ltr", label: "Litre (ltr)" },
  { value: "pack", label: "Pack (pack)" },
];

const GST_OPTIONS = [
  { value: "0", label: "0% (Exempt / Fresh)" },
  { value: "5", label: "5% GST" },
  { value: "12", label: "12% GST" },
  { value: "18", label: "18% GST" },
  { value: "28", label: "28% GST" },
];

interface ProductFormDialogProps {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  editingProduct: Product | null;
  formState: ProductPayload;
  onChange: (updater: (prev: ProductPayload) => ProductPayload) => void;
  categoryOptions: Array<{ value: string; label: string }>;
  defaultCategoryId: number;
  formError: string | null;
  isSaving: boolean;
  onSave: () => void;
}

/** Focused create/edit modal for catalog SKUs with GST slab and barcode validation. */
export function ProductFormDialog({
  isOpen,
  onOpenChange,
  editingProduct,
  formState,
  onChange,
  categoryOptions,
  defaultCategoryId,
  formError,
  isSaving,
  onSave,
}: ProductFormDialogProps) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} width={560} padding={6} purpose="form">
      <VStack gap={4}>
        <DialogHeader
          title={editingProduct ? "Edit Product" : "Add New Product"}
          subtitle="Supports English & Malayalam item names with INR pricing and GST slabs."
          onOpenChange={onOpenChange}
          hasDivider
        />
        {formError && <Banner status="error" title={formError} />}
        <FormLayout>
          <Grid gap={3} columns={{ minWidth: 200 }}>
            <TextInput
              label="SKU"
              isRequired
              placeholder="SKU-STP-007"
              value={formState.sku}
              onChange={(val) => onChange((prev) => ({ ...prev, sku: val }))}
            />
            <TextInput
              label="Barcode (EAN / UPC)"
              isOptional
              placeholder="890143000299"
              value={formState.barcode ?? ""}
              onChange={(val) => onChange((prev) => ({ ...prev, barcode: val }))}
            />
          </Grid>
          <TextInput
            label="Product Name (English or Malayalam)"
            isRequired
            placeholder="Palakkad Matta Rice 5kg / പാലക്കാട് മട്ട അരി"
            value={formState.name}
            onChange={(val) => onChange((prev) => ({ ...prev, name: val }))}
          />
          <Grid gap={3} columns={{ minWidth: 200 }}>
            <Selector
              label="Category"
              options={categoryOptions}
              value={String(formState.category_id)}
              onChange={(val) =>
                onChange((prev) => ({ ...prev, category_id: Number(val ?? defaultCategoryId) }))
              }
            />
            <Selector
              label="Unit"
              options={UNIT_OPTIONS}
              value={formState.unit}
              onChange={(val) => onChange((prev) => ({ ...prev, unit: val ?? "pcs" }))}
            />
          </Grid>
          <Grid gap={3} columns={{ minWidth: 140 }}>
            <NumberInput
              label="Cost Price (INR)"
              isRequired
              min={0}
              step={0.5}
              value={formState.cost_price}
              onChange={(val) => onChange((prev) => ({ ...prev, cost_price: val }))}
            />
            <NumberInput
              label="Selling Price (INR)"
              isRequired
              min={0}
              step={0.5}
              value={formState.selling_price}
              onChange={(val) => onChange((prev) => ({ ...prev, selling_price: val }))}
            />
            <Selector
              label="GST Rate"
              options={GST_OPTIONS}
              value={String(formState.gst_rate)}
              onChange={(val) => onChange((prev) => ({ ...prev, gst_rate: Number(val ?? 0) }))}
            />
          </Grid>
          <Grid gap={3} columns={{ minWidth: 200 }}>
            <NumberInput
              label="Opening Stock"
              min={0}
              isIntegerOnly
              isDisabled={Boolean(editingProduct)}
              disabledMessage="Use Inventory > Adjust Stock to modify live quantities."
              value={formState.stock_qty ?? 0}
              onChange={(val) => onChange((prev) => ({ ...prev, stock_qty: val }))}
            />
            <NumberInput
              label="Reorder Alert Level"
              min={0}
              isIntegerOnly
              value={formState.reorder_level}
              onChange={(val) => onChange((prev) => ({ ...prev, reorder_level: val }))}
            />
          </Grid>
        </FormLayout>
        <HStack justify="end" gap={2}>
          <Button variant="secondary" label="Cancel" onClick={() => onOpenChange(false)} />
          <Button
            variant="primary"
            label={editingProduct ? "Save Changes" : "Create Product"}
            isLoading={isSaving}
            onClick={onSave}
          />
        </HStack>
      </VStack>
    </Dialog>
  );
}
