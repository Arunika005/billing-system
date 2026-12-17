import type React from "react";
import { useState } from "react";
import {
  ArrowsClockwise,
  ChartBar,
  Cube,
  CurrencyDollar,
  House,
  Keyboard,
  Package,
  ShoppingBag,
  Storefront,
  Truck,
  Users,
  WarningCircle,
} from "@phosphor-icons/react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Divider } from "@astryxdesign/core/Divider";
import { Drawer, DrawerHeader } from "@astryxdesign/core/Drawer";
import { useHotkeys, useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { Layout, LayoutContent } from "@astryxdesign/core/Layout";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { useToast } from "@astryxdesign/core/Toast";
import { TopNav, TopNavHeading, TopNavItem } from "@astryxdesign/core/TopNav";
import { VStack } from "@astryxdesign/core/VStack";

import type { SyncStatus } from "@/api/types";
import { isInteractiveFocusTarget, useShortcutSettings } from "@/context/ShortcutContext";

export type AppRoute =
  | "billing"
  | "customers"
  | "dashboard"
  | "products"
  | "inventory"
  | "purchases"
  | "new-purchase"
  | "suppliers"
  | "reports";

interface AppFrameProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  lowStockCount: number;
  syncStatus: SyncStatus | null;
  isDemoMode?: boolean;
  onTriggerSync: () => Promise<void>;
  children: React.ReactNode;
}

const KEYBOARD_LEGEND: Array<{ keys: string; description: string }> = [
  { keys: "/", description: "Focus barcode or SKU search field" },
  { keys: "F8", description: "Alternate quick search focus key" },
  { keys: "↑ / ↓", description: "Step highlighted row inside ledger tables" },
  { keys: "Enter", description: "Inspect row or open Stock Adjustment drawer" },
  { keys: "N", description: "Open New Product dialog on Products view" },
  { keys: "F2", description: "Open Stock Adjustment drawer on Inventory view" },
  { keys: "F4", description: "Jump to Record Purchase entry" },
  { keys: "?", description: "Show keyboard shortcuts legend" },
];

/**
 * Slim single-bar Astryx shell-top-nav frame: reclaims 240px horizontal width for
 * bilingual Kerala ledgers while cleanly exposing operational status and shortcuts.
 */
export function AppFrame({
  activeRoute,
  onNavigate,
  lowStockCount,
  syncStatus,
  isDemoMode = false,
  onTriggerSync,
  children,
}: AppFrameProps) {
  const showToast = useToast();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const { hasShortcuts, setHasShortcuts } = useShortcutSettings();
  const [isSyncDrawerOpen, setIsSyncDrawerOpen] = useState(false);
  const [isShortcutHelpOpen, setIsShortcutHelpOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  useHotkeys([
    {
      keys: "?",
      onPress: () => {
        if (!isInteractiveFocusTarget(document.activeElement)) {
          setIsShortcutHelpOpen(true);
        }
      },
      isDisabled: !hasShortcuts,
    },
    {
      keys: "F4",
      onPress: () => onNavigate("new-purchase"),
    },
  ]);

  const syncDotVariant = isDemoMode
    ? "warning"
    : syncStatus?.mode === "CLOUD_SYNCED"
      ? "success"
      : syncStatus?.mode === "OFFLINE_QUEUED"
        ? "warning"
        : "accent";

  const syncLabel = isDemoMode
    ? "Demo Mode"
    : syncStatus?.mode === "CLOUD_SYNCED"
      ? "Cloud Synced"
      : syncStatus?.mode === "OFFLINE_QUEUED"
        ? `Offline (${syncStatus.pending_count})`
        : "Local Ready";

  const handleManualSync = async () => {
    setIsSyncing(true);
    try {
      await onTriggerSync();
      showToast({
        body: isDemoMode
          ? "Running in offline demo mode with sample Kerala store data"
          : "Store ledger & sync check complete",
        type: "info",
      });
    } catch (err) {
      showToast({
        body: err instanceof Error ? err.message : "Sync check failed",
        type: "error",
      });
    } finally {
      setIsSyncing(false);
    }
  };

  return (
    <AppShell
      height="fill"
      contentPadding={0}
      variant="elevated"
      mobileNav={{ breakpoint: "md" }}
      topNav={
        <TopNav
          label="Store ledger navigation"
          heading={
            <TopNavHeading
              logo={<Icon icon={Storefront} color="accent" size="md" />}
              heading="Kairali Fresh"
              subheading="കൈരളി ഫ്രഷ്"
            />
          }
          startContent={
            <>
              <TopNavItem
                label="Dashboard"
                icon={<Icon icon={House} size="sm" />}
                isSelected={activeRoute === "dashboard"}
                onClick={() => onNavigate("dashboard")}
              />
              <TopNavItem
                label="Billing"
                icon={<Icon icon={CurrencyDollar} size="sm" />}
                isSelected={activeRoute === "billing"}
                onClick={() => onNavigate("billing")}
              />
              <TopNavItem
                label="Products"
                icon={<Icon icon={Package} size="sm" />}
                isSelected={activeRoute === "products"}
                onClick={() => onNavigate("products")}
              />
              <TopNavItem
                label="Inventory"
                icon={<Icon icon={Cube} size="sm" />}
                isSelected={activeRoute === "inventory"}
                onClick={() => onNavigate("inventory")}
              />
              <TopNavItem
                label="Purchases"
                icon={<Icon icon={ShoppingBag} size="sm" />}
                isSelected={activeRoute === "purchases" || activeRoute === "new-purchase"}
                onClick={() => onNavigate("purchases")}
              />
              <TopNavItem
                label="Suppliers"
                icon={<Icon icon={Truck} size="sm" />}
                isSelected={activeRoute === "suppliers"}
                onClick={() => onNavigate("suppliers")}
              />
              <TopNavItem
                label="Reports"
                icon={<Icon icon={ChartBar} size="sm" />}
                isSelected={activeRoute === "reports"}
                onClick={() => onNavigate("reports")}
              />
              <TopNavItem
                label="Customers"
                icon={<Icon icon={Users} size="sm" />}
                isSelected={activeRoute === "customers"}
                onClick={() => onNavigate("customers")}
              />
            </>
          }
          endContent={
            <HStack gap={2} align="center" data-no-print="true">
              {lowStockCount > 0 && (
                <Button
                  size="sm"
                  variant="secondary"
                  icon={<Icon icon={WarningCircle} color="accent" size="sm" />}
                  label={isPhone ? `${lowStockCount}` : `${lowStockCount} Low`}
                  onClick={() => onNavigate("inventory")}
                />
              )}
              <Button
                size="sm"
                variant="ghost"
                icon={<Icon icon={Keyboard} size="sm" />}
                label="Shortcuts"
                isIconOnly={isPhone}
                onClick={() => setIsShortcutHelpOpen(true)}
              />
              <Button
                size="sm"
                variant="secondary"
                isIconOnly={isPhone}
                icon={
                  <StatusDot
                    variant={syncDotVariant}
                    label={syncLabel}
                    icon={<Icon icon={ArrowsClockwise} size="xsm" />}
                  />
                }
                label={syncLabel}
                onClick={() => setIsSyncDrawerOpen(true)}
              />
            </HStack>
          }
        />
      }
    >
      <main className="mx-auto w-full max-w-[1600px] px-4 py-4 md:px-6 md:py-5">{children}</main>

      <Dialog
        isOpen={isShortcutHelpOpen}
        onOpenChange={setIsShortcutHelpOpen}
        aria-label="Counter & Ledger Shortcuts"
      >
        <Layout
          header={
            <DialogHeader
              title="Counter & Ledger Shortcuts"
              subtitle="Keyboard-first retail controls without mouse hunting"
              onOpenChange={setIsShortcutHelpOpen}
            />
          }
          content={
            <LayoutContent padding={4}>
              <VStack gap={3}>
                <Switch
                  label="Single-key shortcuts"
                  value={hasShortcuts}
                  onChange={setHasShortcuts}
                />
                <Divider />
                {KEYBOARD_LEGEND.map((item) => (
                  <Section key={item.keys} variant="transparent" padding={0} paddingBlockEnd={2} dividers={["bottom"]}>
                    <HStack justify="between" align="center" gap={4}>
                      <Text type="body">{item.description}</Text>
                      <Kbd keys={item.keys} />
                    </HStack>
                  </Section>
                ))}
                <HStack justify="end">
                  <Button
                    variant="secondary"
                    label="Done"
                    onClick={() => setIsShortcutHelpOpen(false)}
                  />
                </HStack>
              </VStack>
            </LayoutContent>
          }
        />
      </Dialog>

      <Drawer
        isOpen={isSyncDrawerOpen}
        onOpenChange={setIsSyncDrawerOpen}
        label="Local Storage and Cloud Sync"
        width={400}
        padding={6}
      >
        <VStack gap={4}>
          <DrawerHeader
            title="Local Storage & Sync Status"
            subtitle="Offline-first store ledger · State GST 32"
            onOpenChange={setIsSyncDrawerOpen}
          />
          <Text type="supporting">
            {isDemoMode
              ? "Running in offline demo preview with sample Kerala store inventory. Connect the local billing server to save store records permanently."
              : "Every product, purchase, and stock movement saves directly to the store ledger first so billing counters never stall offline."}
          </Text>

          <Divider />

          <MetadataList>
            <MetadataListItem label="Active Mode">
              <Badge variant={isDemoMode ? "warning" : "success"} label={syncLabel} />
            </MetadataListItem>
            <MetadataListItem label="Cloud Database">
              <Text className="tabular-mono">
                {syncStatus?.cloud_configured ? "Connected" : "Local Store Only"}
              </Text>
            </MetadataListItem>
            <MetadataListItem label="Outbox Pending">
              <Text className="tabular-mono">{syncStatus?.pending_count ?? 0} records</Text>
            </MetadataListItem>
            <MetadataListItem label="Last Synced">
              <Text className="tabular-mono">{syncStatus?.last_synced_at ?? "Local only"}</Text>
            </MetadataListItem>
          </MetadataList>

          <Button
            variant="primary"
            label={isSyncing ? "Checking..." : "Run Sync / Outbox Check"}
            isLoading={isSyncing}
            onClick={handleManualSync}
          />
        </VStack>
      </Drawer>
    </AppShell>
  );
}
