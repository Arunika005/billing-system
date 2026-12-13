import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowLeft, Plus, Trash } from "@phosphor-icons/react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { DateInput } from "@astryxdesign/core/DateInput";
import { Divider } from "@astryxdesign/core/Divider";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Section } from "@astryxdesign/core/Section";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";

import { api, ApiError } from "@/api/client";
import type { ISODateString, Product, Supplier } from "@/api/types";
import { getMalayalamProductLabel } from "@/data/keralaLocale";
import { calculatePurchaseTotals, formatINR } from "@/lib/format";

interface NewPurchasePageProps {
  preselectedProductId: number | null;
  onCancel: () => void;
  onSaved: () => void;
}

interface DraftLine {
  product_id: number;
  sku: string;
  product_name: string;
  unit: string;
  quantity: number;
  unit_cost: number;
  gst_rate: number;
}

const PAYMENT_STATUS_OPTIONS = [
  { value: "PAID", label: "Paid" },
  { value: "PENDING", label: "Pending" },
  { value: "PARTIAL", label: "Partial" },
];

/**
 * Mode A Operational Purchase Entry:
 * Hairline invoice entry sheet without decorative beams/shimmers; atomically increments
 * stock quantities and logs PURCHASE movement rows on save.
 */
export function NewPurchasePage({ preselectedProductId, onCancel, onSaved }: NewPurchasePageProps) {
  const showToast = useToast();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [supplierId, setSupplierId] = useState<string>("");
  const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
  const [purchaseDate, setPurchaseDate] = useState<ISODateString>(
    () => new Date().toISOString().slice(0, 10) as ISODateString,
  );
  const [paymentStatus, setPaymentStatus] = useState<"PAID" | "PENDING" | "PARTIAL">("PAID");
  const [notes, setNotes] = useState("");
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadDeps = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [supRes, prodRes] = await Promise.all([api.listSuppliers(), api.listProducts()]);
      setSuppliers(supRes.items);
      setProducts(prodRes.items);
      if (supRes.items[0]) {
        setSupplierId((prev) => prev || String(supRes.items[0].id));
      }
      if (preselectedProductId) {
        const match = prodRes.items.find((p) => p.id === preselectedProductId);
        if (match) {
          setLines((prev) =>
            prev.length > 0
              ? prev
              : [
                  {
                    product_id: match.id,
                    sku: match.sku,
                    product_name: match.name,
                    unit: match.unit,
                    quantity: Math.max(match.reorder_level, 10),
                    unit_cost: match.cost_price,
                    gst_rate: match.gst_rate,
                  },
                ],
          );
        }
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load suppliers and products");
    } finally {
      setIsLoading(false);
    }
  }, [preselectedProductId]);

  useEffect(() => {
    void loadDeps();
  }, [loadDeps]);

  const supplierOptions = useMemo(
    () => suppliers.map((s) => ({ value: String(s.id), label: s.name })),
    [suppliers],
  );

  const productOptions = useMemo(
    () =>
      products.map((p) => ({
        value: String(p.id),
        label: `${p.name} (${p.sku}) · Stock: ${p.stock_qty}`,
      })),
    [products],
  );

  const totals = useMemo(() => calculatePurchaseTotals(lines), [lines]);

  const handleAddLine = () => {
    const product = products.find((p) => String(p.id) === selectedProductId);
    if (!product) return;
    setLines((prev) => {
      const existing = prev.find((line) => line.product_id === product.id);
      if (existing) {
        return prev.map((line) =>
          line.product_id === product.id ? { ...line, quantity: line.quantity + 1 } : line,
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          sku: product.sku,
          product_name: product.name,
          unit: product.unit,
          quantity: 10,
          unit_cost: product.cost_price,
          gst_rate: product.gst_rate,
        },
      ];
    });
    setSelectedProductId("");
  };

  const updateLine = (productId: number, patch: Partial<DraftLine>) => {
    setLines((prev) =>
      prev.map((line) => (line.product_id === productId ? { ...line, ...patch } : line)),
    );
  };

  const removeLine = (productId: number) => {
    setLines((prev) => prev.filter((line) => line.product_id !== productId));
  };

  const handleSavePurchase = async () => {
    if (!supplierId) {
      setErrorMessage("Please select a supplier.");
      return;
    }
    if (lines.length === 0) {
      setErrorMessage("Add at least one product line item.");
      return;
    }
    if (lines.some((line) => line.quantity <= 0 || line.unit_cost < 0)) {
      setErrorMessage("All item quantities must be > 0 and unit cost >= 0.");
      return;
    }

    setIsSaving(true);
    setErrorMessage(null);
    try {
      const res = await api.createPurchase({
        supplier_id: Number(supplierId),
        supplier_invoice_no: supplierInvoiceNo.trim() || undefined,
        purchase_date: purchaseDate,
        payment_status: paymentStatus,
        notes: notes.trim() || undefined,
        items: lines.map((line) => ({
          product_id: line.product_id,
          quantity: line.quantity,
          unit_cost: line.unit_cost,
          gst_rate: line.gst_rate,
        })),
      });
      showToast({
        body: `Saved ${res.item.purchase_no} and updated inventory stock`,
        type: "info",
      });
      onSaved();
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Failed to save purchase");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <VStack gap={4}>
      <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
        <HStack justify="between" align="center" wrap="wrap" gap={3}>
          <Heading level={1} weight="bold">
            Record Stock Purchase
          </Heading>
          <Button
            variant="ghost"
            icon={<Icon icon={ArrowLeft} size="sm" />}
            label="Back to Purchase History"
            onClick={onCancel}
          />
        </HStack>
      </Section>

      {loadError && (
        <Banner
          status="error"
          title="Could not load purchase form data"
          description={loadError}
          endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadDeps} />}
        />
      )}

      {isLoading ? (
        <VStack gap={3}>
          <Skeleton height={160} />
          <Skeleton height={220} />
        </VStack>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_360px]">
          <VStack gap={4}>
            <Section padding={5} dividers={["bottom"]}>
              <VStack gap={4}>
                <Heading level={2}>Supplier &amp; Invoice Details</Heading>
                <Grid gap={3} columns={{ minWidth: 200 }}>
                  <Selector
                    label="Supplier"
                    options={supplierOptions}
                    value={supplierId}
                    onChange={(val) => setSupplierId(val ?? "")}
                  />
                  <TextInput
                    label="Supplier Invoice #"
                    isOptional
                    placeholder="INV-2026-441"
                    value={supplierInvoiceNo}
                    onChange={(val) => setSupplierInvoiceNo(val)}
                  />
                </Grid>
                <Grid gap={3} columns={{ minWidth: 200 }}>
                  <DateInput
                    label="Purchase Date"
                    isRequired
                    value={purchaseDate}
                    onChange={(val) => {
                      if (val) setPurchaseDate(val);
                    }}
                  />
                  <Selector
                    label="Payment Status"
                    options={PAYMENT_STATUS_OPTIONS}
                    value={paymentStatus}
                    onChange={(val) =>
                      setPaymentStatus((val as "PAID" | "PENDING" | "PARTIAL") ?? "PAID")
                    }
                  />
                </Grid>
                <TextArea
                  label="Notes"
                  isOptional
                  placeholder="Delivery note or batch info..."
                  value={notes}
                  onChange={(val) => setNotes(val)}
                />
              </VStack>
            </Section>

            <Section padding={5}>
              <VStack gap={4}>
                <Heading level={2}>Purchase Line Items</Heading>
                <HStack gap={2} align="end" wrap="wrap">
                  <Selector
                    label="Select Product"
                    hasSearch
                    placeholder="Search product or SKU..."
                    options={productOptions}
                    value={selectedProductId}
                    onChange={(val) => setSelectedProductId(val ?? "")}
                  />
                  <Button
                    variant="secondary"
                    icon={<Icon icon={Plus} size="sm" />}
                    label="Add Item"
                    isDisabled={!selectedProductId}
                    onClick={handleAddLine}
                  />
                </HStack>

                <Divider />

                {lines.length === 0 ? (
                  <Text type="supporting">
                    No items added yet. Select a product above to begin recording stock received.
                  </Text>
                ) : (
                  <VStack className="ledger-sheet">
                    {lines.map((line) => {
                      const lineTotal =
                        line.quantity * line.unit_cost * (1 + line.gst_rate / 100);
                      const ml = getMalayalamProductLabel(line.sku, line.product_name);
                      return (
                        <Section key={line.product_id} variant="transparent" padding={3} dividers={["bottom"]}>
                          <HStack gap={3} align="end" wrap="wrap" justify="between">
                            <VStack gap={0.5} width={220}>
                              <Text weight="semibold">{line.product_name}</Text>
                              {ml && (
                                <Text type="supporting" className="malayalam-label">
                                  {ml}
                                </Text>
                              )}
                              <Text type="supporting" className="tabular-mono">
                                GST {line.gst_rate}% · {line.unit}
                              </Text>
                            </VStack>
                            <HStack gap={3} align="end" wrap="wrap">
                              <NumberInput
                                label="Qty"
                                min={1}
                                isIntegerOnly
                                width={100}
                                value={line.quantity}
                                onChange={(val) => updateLine(line.product_id, { quantity: val })}
                              />
                              <NumberInput
                                label="Unit Cost (INR)"
                                min={0}
                                step={0.5}
                                width={130}
                                value={line.unit_cost}
                                onChange={(val) => updateLine(line.product_id, { unit_cost: val })}
                              />
                              <VStack gap={0.5} align="end">
                                <Text type="supporting">Line Total</Text>
                                <Text weight="semibold" className="tabular-mono">
                                  {formatINR(lineTotal)}
                                </Text>
                              </VStack>
                              <Button
                                size="sm"
                                variant="ghost"
                                icon={<Icon icon={Trash} size="sm" />}
                                label="Remove"
                                isIconOnly
                                onClick={() => removeLine(line.product_id)}
                              />
                            </HStack>
                          </HStack>
                        </Section>
                      );
                    })}
                  </VStack>
                )}
              </VStack>
            </Section>
          </VStack>

          <Section padding={5} className="lg:sticky lg:top-5">
            <VStack gap={4}>
              <Heading level={2}>Order Summary</Heading>
              <Text type="supporting">
                Saving increments product stock automatically inside one atomic database transaction.
              </Text>
              <Divider />
              <MetadataList>
                <MetadataListItem label="Items Count">
                  <Text className="tabular-mono">{lines.length}</Text>
                </MetadataListItem>
                <MetadataListItem label="Subtotal">
                  <Text className="tabular-mono">{formatINR(totals.subtotal)}</Text>
                </MetadataListItem>
                <MetadataListItem label="GST Tax">
                  <Text className="tabular-mono">{formatINR(totals.taxAmount)}</Text>
                </MetadataListItem>
                <MetadataListItem label="Grand Total">
                  <Text weight="bold" color="accent" className="tabular-mono">
                    {formatINR(totals.totalAmount)}
                  </Text>
                </MetadataListItem>
              </MetadataList>

              {errorMessage && <Banner status="error" title={errorMessage} />}

              <Button
                variant="primary"
                label={isSaving ? "Saving Purchase..." : "Save Purchase & Update Stock"}
                isLoading={isSaving}
                onClick={handleSavePurchase}
              />
            </VStack>
          </Section>
        </div>
      )}
    </VStack>
  );
}
