import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowsLeftRight, Barcode, ShoppingBag } from "@phosphor-icons/react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Heading } from "@astryxdesign/core/Heading";
import { useHotkeys, useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { StackItem } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Switch } from "@astryxdesign/core/Switch";
import { Tab, TabList } from "@astryxdesign/core/TabList";
import { Table } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";

import { api, ApiError } from "@/api/client";
import type { InventoryItem, StockMovement } from "@/api/types";
import { AdjustStockDrawer } from "@/components/Inventory/AdjustStockDrawer";
import { buildMovementColumns, buildStockColumns } from "@/components/Inventory/inventoryColumns";
import { useRowEnterShortcut, useShortcutSettings } from "@/context/ShortcutContext";
import { getMalayalamProductLabel, matchesBilingualProductSearch } from "@/data/keralaLocale";
import { formatINR, wouldStockBeNegative } from "@/lib/format";

interface InventoryPageProps {
  onDataChanged: () => void;
  onRestockProduct: (productId: number) => void;
}

type InventoryTab = "all" | "low" | "out" | "movements";

/**
 * Mode A Operational Stock Ledger:
 * Borderless MetadataList counts, Banner low-stock triage, phone List + BottomSheet,
 * and keyboard shortcuts (/, F8, F2, Enter, ↑/↓) gated by shared WCAG 2.1.4 state.
 */
export function InventoryPage({ onDataChanged, onRestockProduct }: InventoryPageProps) {
  const showToast = useToast();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const { hasShortcuts, setHasShortcuts } = useShortcutSettings();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<InventoryTab>("all");
  const [search, setSearch] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  const [items, setItems] = useState<InventoryItem[]>([]);
  const [lowStockAlerts, setLowStockAlerts] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [summary, setSummary] = useState({
    total_skus: 0,
    low_stock_count: 0,
    out_of_stock_count: 0,
    total_valuation: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [adjustTarget, setAdjustTarget] = useState<InventoryItem | null>(null);
  const [delta, setDelta] = useState<number>(0);
  const [reason, setReason] = useState("");
  const [adjustError, setAdjustError] = useState<string | null>(null);
  const [isAdjusting, setIsAdjusting] = useState(false);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const filterParam = activeTab === "low" || activeTab === "out" ? activeTab : undefined;
      const [invRes, lowRes, movRes] = await Promise.all([
        api.listInventory({ filter: filterParam }),
        api.listLowStock(),
        api.listMovements(),
      ]);
      setItems(invRes.items);
      setSummary(invRes.summary);
      setLowStockAlerts(lowRes.items);
      setMovements(movRes.items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load inventory");
    } finally {
      setIsLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const visibleItems = useMemo(
    () => items.filter((item) => matchesBilingualProductSearch(item, search)),
    [items, search],
  );

  const visibleMovements = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return movements;
    return movements.filter((mov) => {
      const ml = getMalayalamProductLabel(mov.sku, mov.product_name).toLowerCase();
      return (
        mov.product_name.toLowerCase().includes(q) ||
        mov.sku.toLowerCase().includes(q) ||
        ml.includes(q)
      );
    });
  }, [movements, search]);

  useEffect(() => {
    setActiveIndex(0);
  }, [activeTab, search]);

  const openAdjustDrawer = useCallback((item: InventoryItem) => {
    setAdjustTarget(item);
    setDelta(0);
    setReason("");
    setAdjustError(null);
  }, []);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  const isDrawerOpen = Boolean(adjustTarget);

  useHotkeys([
    {
      keys: "/",
      onPress: focusSearch,
      isDisabled: !hasShortcuts || isDrawerOpen,
    },
    {
      keys: "F8",
      onPress: focusSearch,
      isDisabled: isDrawerOpen,
    },
    {
      keys: "F2",
      onPress: () => {
        const target = visibleItems[activeIndex] ?? visibleItems[0];
        if (target && activeTab !== "movements") {
          openAdjustDrawer(target);
        }
      },
      isDisabled: isDrawerOpen || activeTab === "movements" || visibleItems.length === 0,
    },
    {
      keys: "ArrowDown",
      onPress: () =>
        setActiveIndex((prev) => Math.min(prev + 1, Math.max(visibleItems.length - 1, 0))),
      isDisabled: isDrawerOpen || activeTab === "movements" || visibleItems.length === 0,
    },
    {
      keys: "ArrowUp",
      onPress: () => setActiveIndex((prev) => Math.max(prev - 1, 0)),
      isDisabled: isDrawerOpen || activeTab === "movements" || visibleItems.length === 0,
    },
  ]);

  useRowEnterShortcut(() => {
    const target = visibleItems[activeIndex] ?? visibleItems[0];
    if (target) {
      openAdjustDrawer(target);
    }
  }, isDrawerOpen || activeTab === "movements" || visibleItems.length === 0);

  const isNegativeBlocked = adjustTarget ? wouldStockBeNegative(adjustTarget.stock_qty, delta) : false;

  const handleAdjustSubmit = async () => {
    if (!adjustTarget) return;
    if (delta === 0) {
      setAdjustError("Enter a non-zero quantity adjustment.");
      return;
    }
    if (isNegativeBlocked) {
      setAdjustError("Negative stock quantities are not permitted.");
      return;
    }
    if (!reason.trim()) {
      setAdjustError("Please enter a short reason for the stock audit trail.");
      return;
    }

    setIsAdjusting(true);
    setAdjustError(null);
    try {
      await api.adjustStock({
        product_id: adjustTarget.id,
        quantity_delta: delta,
        reason: reason.trim(),
      });
      showToast({ body: `Updated stock for ${adjustTarget.name}`, type: "info" });
      setAdjustTarget(null);
      await loadData();
      onDataChanged();
    } catch (err) {
      setAdjustError(err instanceof ApiError ? err.message : "Adjustment failed");
    } finally {
      setIsAdjusting(false);
    }
  };

  const tableRows = useMemo(
    () =>
      visibleItems.map((item, idx) => ({
        ...item,
        _isActiveRow: idx === activeIndex,
      })),
    [visibleItems, activeIndex],
  );

  const stockColumns = useMemo(
    () =>
      buildStockColumns({
        onAdjust: openAdjustDrawer,
        onRestock: onRestockProduct,
      }),
    [openAdjustDrawer, onRestockProduct],
  );

  const movementColumns = useMemo(() => buildMovementColumns(), []);

  const emptyStockState = (
    <EmptyState
      title="No inventory items match this view"
      description="Stock levels look healthy or your filter returned no matches."
      actions={
        <Button
          variant="secondary"
          label="Show All Stock"
          onClick={() => {
            setSearch("");
            setActiveTab("all");
          }}
        />
      }
    />
  );

  return (
    <>
      <VStack gap={4}>
        {loadError && (
          <Banner
            status="error"
            title="Could not load inventory data"
            description={loadError}
            endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadData} />}
          />
        )}

        <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
          <HStack justify="between" align="end" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Heading level={1} weight="bold">
                Inventory &amp; Stock Ledger
              </Heading>
              {isLoading ? (
                <Skeleton height={22} width={380} />
              ) : (
                <MetadataList columns="multi" orientation="horizontal">
                  <MetadataListItem label="Active SKUs">
                    <Text weight="semibold" className="tabular-mono">
                      {summary.total_skus}
                    </Text>
                  </MetadataListItem>
                  <MetadataListItem label="Stock Valuation">
                    <Text weight="semibold" className="tabular-mono">
                      {formatINR(summary.total_valuation)}
                    </Text>
                  </MetadataListItem>
                  <MetadataListItem label="Low Stock">
                    <Text
                      weight="semibold"
                      color={summary.low_stock_count > 0 ? "accent" : "primary"}
                      className="tabular-mono"
                    >
                      {summary.low_stock_count}
                    </Text>
                  </MetadataListItem>
                  <MetadataListItem label="Out of Stock">
                    <Text
                      weight="semibold"
                      className={`tabular-mono ${summary.out_of_stock_count > 0 ? "text-[var(--color-error)]" : ""}`}
                    >
                      {summary.out_of_stock_count}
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
              <HStack gap={1.5} align="center">
                <Kbd keys="F2" />
                <Text type="supporting">Adjust row</Text>
              </HStack>
            </HStack>
          </HStack>
        </Section>

        {lowStockAlerts.length > 0 && (
          <Banner
            status="warning"
            title={`${lowStockAlerts.length} ${lowStockAlerts.length === 1 ? "item needs" : "items need"} restocking`}
            description={`${lowStockAlerts.slice(0, 3).map((a) => a.name).join(", ")}${
              lowStockAlerts.length > 3 ? ` +${lowStockAlerts.length - 3} more` : ""
            }`}
            endContent={
              <HStack gap={2} wrap="wrap">
                {activeTab !== "low" && (
                  <Button
                    size="sm"
                    variant="secondary"
                    label="Filter Low Stock"
                    onClick={() => setActiveTab("low")}
                  />
                )}
                <Button
                  size="sm"
                  variant="primary"
                  label={`Reorder ${lowStockAlerts[0].name.split(" ")[0]}`}
                  onClick={() => onRestockProduct(lowStockAlerts[0].id)}
                />
              </HStack>
            }
          />
        )}

        <HStack justify="between" align="end" wrap="wrap" gap={3}>
          <VStack maxWidth="100%" className="pos-segmented-scroll">
            <TabList
              value={activeTab}
              onChange={(val) => setActiveTab(val as InventoryTab)}
              hasDivider
            >
              <Tab value="all" label="All Stock" />
              <Tab value="low" label={`Low Stock (${summary.low_stock_count})`} />
              <Tab value="out" label={`Out of Stock (${summary.out_of_stock_count})`} />
              <Tab value="movements" label="Movement Audit" />
            </TabList>
          </VStack>

          <HStack gap={2} align="end" width={360} maxWidth="100%">
            <StackItem size="fill">
              <TextInput
                ref={searchInputRef}
                label="Filter stock table"
                isLabelHidden
                placeholder="Search SKU, English, or Malayalam..."
                startIcon={Barcode}
                value={search}
                onChange={(val) => setSearch(val)}
                hasClear
                width="100%"
              />
            </StackItem>
            <Kbd keys="/" />
          </HStack>
        </HStack>

        {isLoading ? (
          <VStack gap={2}>
            <Skeleton height={48} />
            <Skeleton height={48} />
            <Skeleton height={48} />
          </VStack>
        ) : activeTab === "movements" ? (
          isPhone ? (
            <VStack className="ledger-sheet">
              {visibleMovements.length === 0 ? (
                <EmptyState
                  title="No stock movements recorded yet"
                  description="Purchases, sales, and manual stock adjustments will appear here."
                  actions={
                    <Button variant="secondary" label="View All Stock" onClick={() => setActiveTab("all")} />
                  }
                />
              ) : (
                <List hasDividers density="balanced">
                  {visibleMovements.map((mov) => (
                    <ListItem
                      key={mov.id}
                      itemKey={mov.id}
                      label={mov.product_name}
                      description={`${mov.movement_type} · ${mov.created_at.slice(0, 16).replace("T", " ")} · Bal: ${mov.balance_after}`}
                      endContent={
                        <Text
                          weight="bold"
                          className={`tabular-mono ${mov.quantity_delta >= 0 ? "text-[var(--color-success)]" : "text-[var(--color-error)]"}`}
                        >
                          {mov.quantity_delta > 0 ? `+${mov.quantity_delta}` : mov.quantity_delta}
                        </Text>
                      }
                    />
                  ))}
                </List>
              )}
            </VStack>
          ) : (
            <VStack className="ledger-sheet pos-table-scroll">
              <Table
                data={visibleMovements}
                columns={movementColumns}
                idKey="id"
                hasHover
                density="balanced"
                emptyState={
                  <EmptyState
                    title="No stock movements recorded yet"
                    description="Purchases, sales, and manual stock adjustments will appear here."
                    actions={
                      <Button variant="secondary" label="View All Stock" onClick={() => setActiveTab("all")} />
                    }
                  />
                }
              />
            </VStack>
          )
        ) : isPhone ? (
          <VStack className="ledger-sheet">
            {visibleItems.length === 0 ? (
              emptyStockState
            ) : (
              <List hasDividers density="balanced">
                {visibleItems.map((item) => {
                  const ml = getMalayalamProductLabel(item.sku, item.name);
                  const variant =
                    item.status === "OUT_OF_STOCK"
                      ? "error"
                      : item.status === "LOW_STOCK"
                        ? "warning"
                        : "success";
                  return (
                    <ListItem
                      key={item.id}
                      itemKey={item.id}
                      label={item.name}
                      description={
                        <VStack gap={0.5}>
                          {ml && (
                            <Text type="supporting" className="malayalam-label">
                              {ml}
                            </Text>
                          )}
                          <HStack gap={2} align="center">
                            <StatusDot variant={variant} label={item.status} />
                            <Text type="supporting" className="tabular-mono">
                              {item.stock_qty} {item.unit} (Min {item.reorder_level}) · {formatINR(item.stock_value)}
                            </Text>
                          </HStack>
                        </VStack>
                      }
                      endContent={
                        <HStack gap={1}>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Icon icon={ArrowsLeftRight} size="sm" />}
                            label="Adjust"
                            isIconOnly
                            onClick={() => openAdjustDrawer(item)}
                          />
                          {item.status !== "IN_STOCK" && (
                            <Button
                              size="sm"
                              variant="primary"
                              icon={<Icon icon={ShoppingBag} size="sm" />}
                              label="Restock"
                              isIconOnly
                              onClick={() => onRestockProduct(item.id)}
                            />
                          )}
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
              columns={stockColumns}
              idKey="id"
              hasHover
              density="balanced"
              emptyState={emptyStockState}
            />
          </VStack>
        )}
      </VStack>

      <AdjustStockDrawer
        target={adjustTarget}
        delta={delta}
        reason={reason}
        adjustError={adjustError}
        isAdjusting={isAdjusting}
        onDeltaChange={setDelta}
        onReasonChange={setReason}
        onClose={() => setAdjustTarget(null)}
        onSubmit={handleAdjustSubmit}
      />
    </>
  );
}
