import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Barcode, PencilSimple, Plus, Trash } from "@phosphor-icons/react";
import { AlertDialog } from "@astryxdesign/core/AlertDialog";
import { Banner } from "@astryxdesign/core/Banner";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { Drawer } from "@astryxdesign/core/Drawer";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { useHotkeys, useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Layout, LayoutContent, LayoutPanel, StackItem } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Switch } from "@astryxdesign/core/Switch";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";

import { api, ApiError } from "@/api/client";
import type { Category, Product, ProductPayload } from "@/api/types";
import { buildProductColumns } from "@/components/Products/productColumns";
import { ProductFormDialog } from "@/components/Products/ProductFormDialog";
import { ProductInspectorPanel } from "@/components/Products/ProductInspectorPanel";
import { useShortcutSettings, useRowEnterShortcut } from "@/context/ShortcutContext";
import { getMalayalamProductLabel, matchesBilingualProductSearch } from "@/data/keralaLocale";
import { classifyStockStatus, formatINR } from "@/lib/format";

interface ProductsPageProps {
  onDataChanged: () => void;
  onRestockProduct?: (productId: number) => void;
}

const EMPTY_FORM: ProductPayload = {
  sku: "",
  barcode: "",
  name: "",
  category_id: 1,
  unit: "pcs",
  cost_price: 0,
  selling_price: 0,
  gst_rate: 5,
  stock_qty: 0,
  reorder_level: 10,
};

/**
 * Mode A Operational Product Catalog:
 * Bilingual Malayalam/English rows, zero card soup, WCAG 2.1.4 keyboard flow,
 * phone List + BottomSheet (<768px), 1366x768-safe Drawer, and >1440px docked LayoutPanel.
 */
export function ProductsPage({ onDataChanged, onRestockProduct }: ProductsPageProps) {
  const showToast = useToast();
  const isWideMonitor = useMediaQuery("(min-width: 1441px)");
  const isPhone = useMediaQuery("(max-width: 767px)");
  const isCompact = useMediaQuery("(max-width: 639px)");
  const { hasShortcuts, setHasShortcuts } = useShortcutSettings();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [inspectedProduct, setInspectedProduct] = useState<Product | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formState, setFormState] = useState<ProductPayload>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const [catRes, prodRes] = await Promise.all([
        api.listCategories(),
        api.listProducts({ category_id: categoryFilter || undefined }),
      ]);
      setCategories(catRes.items);
      setProducts(prodRes.items);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to load products");
    } finally {
      setIsLoading(false);
    }
  }, [categoryFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const visibleProducts = useMemo(
    () => products.filter((item) => matchesBilingualProductSearch(item, search)),
    [products, search],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [search, categoryFilter]);

  const openCreateModal = useCallback(() => {
    setEditingProduct(null);
    setFormState({
      ...EMPTY_FORM,
      category_id: categories[0]?.id ?? 1,
    });
    setFormError(null);
    setIsFormOpen(true);
  }, [categories]);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  const isOverlayOpen = isFormOpen || Boolean(deleteTarget);

  useHotkeys([
    {
      keys: "/",
      onPress: focusSearch,
      isDisabled: !hasShortcuts || isOverlayOpen,
    },
    {
      keys: "F8",
      onPress: focusSearch,
      isDisabled: isOverlayOpen,
    },
    {
      keys: "n",
      onPress: openCreateModal,
      isDisabled: !hasShortcuts || isOverlayOpen,
    },
    {
      keys: "ArrowDown",
      onPress: () =>
        setActiveIndex((prev) => Math.min(prev + 1, Math.max(visibleProducts.length - 1, 0))),
      isDisabled: isOverlayOpen || visibleProducts.length === 0,
    },
    {
      keys: "ArrowUp",
      onPress: () => setActiveIndex((prev) => Math.max(prev - 1, 0)),
      isDisabled: isOverlayOpen || visibleProducts.length === 0,
    },
  ]);

  useRowEnterShortcut(() => {
    const current = visibleProducts[activeIndex];
    if (current) {
      setInspectedProduct(current);
    }
  }, isOverlayOpen || visibleProducts.length === 0);

  const handleBarcodeLookup = async () => {
    const code = search.trim();
    if (!code) return;
    try {
      const res = await api.lookupProductByCode(code);
      setInspectedProduct(res.item);
      showToast({ body: `Matched ${res.item.name} (${res.item.sku})`, type: "info" });
    } catch {
      // Fall back cleanly to instant bilingual filtering in visibleProducts.
    }
  };

  const metrics = useMemo(() => {
    const retailValue = visibleProducts.reduce((sum, p) => sum + p.stock_qty * p.selling_price, 0);
    const lowCount = visibleProducts.filter((p) => p.stock_qty <= p.reorder_level).length;
    return {
      totalSkus: visibleProducts.length,
      retailValue,
      lowCount,
    };
  }, [visibleProducts]);

  const formCategoryOptions = useMemo(
    () => categories.map((cat) => ({ value: String(cat.id), label: cat.name })),
    [categories],
  );

  const filterCategoryOptions = useMemo(
    () => [{ value: "", label: "All Categories" }, ...formCategoryOptions],
    [formCategoryOptions],
  );

  const openEditModal = useCallback((product: Product) => {
    setInspectedProduct(null);
    setEditingProduct(product);
    setFormState({
      sku: product.sku,
      barcode: product.barcode ?? "",
      name: product.name,
      category_id: product.category_id,
      unit: product.unit,
      cost_price: product.cost_price,
      selling_price: product.selling_price,
      gst_rate: product.gst_rate,
      stock_qty: product.stock_qty,
      reorder_level: product.reorder_level,
    });
    setFormError(null);
    setIsFormOpen(true);
  }, []);

  const handleSave = async () => {
    if (!formState.name.trim() || !formState.sku.trim()) {
      setFormError("Product name and SKU are required.");
      return;
    }
    if (formState.selling_price < 0 || formState.cost_price < 0) {
      setFormError("Cost and selling prices cannot be negative.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      const payload: ProductPayload = {
        ...formState,
        sku: formState.sku.trim().toUpperCase(),
        barcode: formState.barcode?.trim() || null,
        name: formState.name.trim(),
      };
      if (editingProduct) {
        const { stock_qty: _ignored, ...updatePayload } = payload;
        await api.updateProduct(editingProduct.id, updatePayload);
        showToast({ body: `Updated ${payload.name}`, type: "info" });
      } else {
        await api.createProduct(payload);
        showToast({ body: `Added ${payload.name} to catalog`, type: "info" });
      }
      setIsFormOpen(false);
      await loadData();
      onDataChanged();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not save product");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await api.deleteProduct(deleteTarget.id);
      showToast({
        body:
          res.action === "archived"
            ? `${deleteTarget.name} archived (linked to history)`
            : `${deleteTarget.name} deleted`,
        type: "info",
      });
      setDeleteTarget(null);
      if (inspectedProduct?.id === deleteTarget.id) setInspectedProduct(null);
      await loadData();
      onDataChanged();
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : "Delete failed",
        type: "error",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  const tableRows = useMemo(
    () =>
      visibleProducts.map((p, index) => ({
        ...p,
        _isActiveRow: index === activeIndex,
      })),
    [visibleProducts, activeIndex],
  );

  const columns = useMemo(
    () =>
      buildProductColumns({
        onInspect: setInspectedProduct,
        onEdit: openEditModal,
        onDelete: setDeleteTarget,
      }),
    [openEditModal],
  );

  const inspectorBody = inspectedProduct && (
    <ProductInspectorPanel
      product={inspectedProduct}
      onClose={() => setInspectedProduct(null)}
      onEdit={openEditModal}
      onRestockProduct={onRestockProduct}
    />
  );

  const emptyCatalogState = (
    <EmptyState
      title="No matching products"
      description="Try clearing your search filter or add a new supermarket item."
      actions={
        <HStack gap={2}>
          {(search || categoryFilter) && (
            <Button
              variant="secondary"
              label="Clear Filters"
              onClick={() => {
                setSearch("");
                setCategoryFilter("");
              }}
            />
          )}
          <Button variant="primary" label="Add Product" onClick={openCreateModal} />
        </HStack>
      }
    />
  );

  const mainContent = (
    <VStack gap={4}>
      <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
        <HStack justify="between" align="end" wrap="wrap" gap={3}>
          <VStack gap={1}>
            <Heading level={1} weight="bold">
              Product Catalog
            </Heading>
            {isLoading ? (
              <Skeleton height={22} width={320} />
            ) : (
              <MetadataList columns="multi" orientation="horizontal">
                <MetadataListItem label="Active SKUs">
                  <Text weight="semibold" className="tabular-mono">
                    {metrics.totalSkus}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="Retail Value">
                  <Text weight="semibold" className="tabular-mono">
                    {formatINR(metrics.retailValue)}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="Low Stock">
                  <Text
                    weight="semibold"
                    color={metrics.lowCount > 0 ? "accent" : "primary"}
                    className="tabular-mono"
                  >
                    {metrics.lowCount}
                  </Text>
                </MetadataListItem>
              </MetadataList>
            )}
          </VStack>

          <HStack gap={3} align="center" wrap="wrap">
            <Switch
              size="sm"
              label="Single-key shortcuts"
              value={hasShortcuts}
              onChange={setHasShortcuts}
            />
            <Button
              variant="primary"
              icon={<Icon icon={Plus} size="sm" />}
              label="Add Product"
              onClick={openCreateModal}
            />
          </HStack>
        </HStack>
      </Section>

      <HStack justify="between" align="end" wrap="wrap" gap={3}>
        <HStack gap={2} align="end" width={440} maxWidth="100%">
          <StackItem size="fill">
            <TextInput
              ref={searchInputRef}
              label="Barcode or Product Search"
              isLabelHidden
              placeholder="Search name, Malayalam, SKU or barcode..."
              startIcon={Barcode}
              value={search}
              onChange={(val) => setSearch(val)}
              onEnter={handleBarcodeLookup}
              hasClear
              width="100%"
            />
          </StackItem>
          <Kbd keys="/" />
        </HStack>

        {categories.length > 0 &&
          (isCompact ? (
            <Selector
              label="Filter by category"
              options={filterCategoryOptions}
              value={categoryFilter}
              onChange={(val) => setCategoryFilter(val ?? "")}
            />
          ) : (
            <VStack maxWidth="100%" className="pos-segmented-scroll">
              <SegmentedControl
                label="Filter by category"
                value={categoryFilter}
                onChange={(val) => setCategoryFilter(val)}
              >
                <SegmentedControlItem value="" label="All" />
                {categories.map((cat) => (
                  <SegmentedControlItem key={cat.id} value={String(cat.id)} label={cat.name} />
                ))}
              </SegmentedControl>
            </VStack>
          ))}
      </HStack>

      {errorMessage && (
        <Banner
          status="error"
          title="Could not load product catalog"
          description={errorMessage}
          endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadData} />}
        />
      )}

      {isLoading ? (
        <VStack gap={2}>
          <Skeleton height={48} />
          <Skeleton height={48} />
          <Skeleton height={48} />
        </VStack>
      ) : isPhone ? (
        <VStack className="ledger-sheet">
          {visibleProducts.length === 0 ? (
            emptyCatalogState
          ) : (
            <List hasDividers density="balanced">
              {visibleProducts.map((item) => {
                const ml = getMalayalamProductLabel(item.sku, item.name);
                const status = classifyStockStatus(item.stock_qty, item.reorder_level);
                const dotVariant =
                  status === "OUT_OF_STOCK" ? "error" : status === "LOW_STOCK" ? "warning" : "success";
                return (
                  <ListItem
                    key={item.id}
                    itemKey={item.id}
                    onClick={() => setInspectedProduct(item)}
                    label={item.name}
                    description={
                      <VStack gap={0.5}>
                        {ml && (
                          <Text type="supporting" className="malayalam-label">
                            {ml}
                          </Text>
                        )}
                        <HStack gap={2} align="center">
                          <StatusDot variant={dotVariant} label={status} />
                          <Text type="supporting" className="tabular-mono">
                            {item.stock_qty} {item.unit} · {formatINR(item.selling_price)} · {item.gst_rate}% GST
                          </Text>
                        </HStack>
                      </VStack>
                    }
                    endContent={
                      <HStack gap={1}>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={PencilSimple} size="sm" />}
                          label="Edit"
                          isIconOnly
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(item);
                          }}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={Trash} size="sm" />}
                          label="Remove"
                          isIconOnly
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(item);
                          }}
                        />
                      </HStack>
                    }
                  />
                );
              })}
            </List>
          )}
        </VStack>
      ) : (
        <VStack className="ledger-sheet pos-table-scroll">
          <Table
            data={tableRows}
            columns={columns}
            idKey="id"
            hasHover
            density="balanced"
            emptyState={emptyCatalogState}
          />
        </VStack>
      )}
    </VStack>
  );

  return (
    <>
      {isWideMonitor && inspectedProduct ? (
        <Layout
          height="auto"
          content={<LayoutContent padding={0}>{mainContent}</LayoutContent>}
          end={
            <LayoutPanel width={360} padding={5} hasDivider>
              {inspectorBody}
            </LayoutPanel>
          }
        />
      ) : (
        mainContent
      )}

      {!isWideMonitor && isPhone && (
        <BottomSheet
          isOpen={Boolean(inspectedProduct)}
          onOpenChange={(open) => {
            if (!open) setInspectedProduct(null);
          }}
          label="Product Details Inspector"
          padding={5}
        >
          {inspectorBody}
        </BottomSheet>
      )}

      {!isWideMonitor && !isPhone && (
        <Drawer
          isOpen={Boolean(inspectedProduct)}
          onOpenChange={(open) => {
            if (!open) setInspectedProduct(null);
          }}
          label="Product Details Inspector"
          width={420}
          padding={6}
        >
          {inspectorBody}
        </Drawer>
      )}

      <ProductFormDialog
        isOpen={isFormOpen}
        onOpenChange={setIsFormOpen}
        editingProduct={editingProduct}
        formState={formState}
        onChange={setFormState}
        categoryOptions={formCategoryOptions}
        defaultCategoryId={categories[0]?.id ?? 1}
        formError={formError}
        isSaving={isSaving}
        onSave={handleSave}
      />

      <AlertDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove Product?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.name}? Items linked to sales or purchase records will be safely archived instead of permanently deleted.`
            : ""
        }
        actionLabel="Confirm"
        actionVariant="destructive"
        isActionLoading={isDeleting}
        onAction={handleConfirmDelete}
      />
    </>
  );
}
