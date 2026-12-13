import { useCallback, useEffect, useState } from "react";
import { Theme } from "@astryxdesign/core/theme";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";

import { api, isDemoFallbackActive } from "@/api/client";
import type { SyncStatus } from "@/api/types";
import { AppFrame, type AppRoute } from "@/components/Layout/AppFrame";
import { InventoryPage } from "@/pages/InventoryPage";
import { NewPurchasePage } from "@/pages/NewPurchasePage";
import { ProductsPage } from "@/pages/ProductsPage";
import { PurchasesPage } from "@/pages/PurchasesPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { SuppliersPage } from "@/pages/SuppliersPage";

export function App() {
  const [route, setRoute] = useState<AppRoute>("products");
  const [lowStockCount, setLowStockCount] = useState(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [restockProductId, setRestockProductId] = useState<number | null>(null);

  const refreshGlobalStatus = useCallback(async () => {
    try {
      const [lowRes, syncRes] = await Promise.all([api.listLowStock(), api.getSyncStatus()]);
      setLowStockCount(lowRes.count);
      setSyncStatus(syncRes);
      setIsDemoMode(isDemoFallbackActive());
    } catch {
      // Keep UI responsive while initial server boot or offline checks settle.
    }
  }, []);

  useEffect(() => {
    void refreshGlobalStatus();
  }, [refreshGlobalStatus]);

  const handleTriggerSync = async () => {
    const updated = await api.triggerSyncNow();
    setSyncStatus(updated);
    setIsDemoMode(isDemoFallbackActive());
  };

  const handleRestockProduct = (productId: number) => {
    setRestockProductId(productId);
    setRoute("new-purchase");
  };

  return (
    <Theme theme={vellumCobaltTheme} mode="light">
      <ShortcutProvider>
        <AppFrame
        activeRoute={route}
        onNavigate={(next) => {
          if (next !== "new-purchase") setRestockProductId(null);
          setRoute(next);
        }}
        lowStockCount={lowStockCount}
        syncStatus={syncStatus}
        isDemoMode={isDemoMode}
        onTriggerSync={handleTriggerSync}
      >
        {route === "products" && (
          <ProductsPage
            onDataChanged={refreshGlobalStatus}
            onRestockProduct={handleRestockProduct}
          />
        )}
        {route === "inventory" && (
          <InventoryPage
            onDataChanged={refreshGlobalStatus}
            onRestockProduct={handleRestockProduct}
          />
        )}
        {route === "purchases" && (
          <PurchasesPage
            onNewPurchase={() => {
              setRestockProductId(null);
              setRoute("new-purchase");
            }}
          />
        )}
        {route === "new-purchase" && (
          <NewPurchasePage
            preselectedProductId={restockProductId}
            onCancel={() => {
              setRestockProductId(null);
              setRoute("purchases");
            }}
            onSaved={() => {
              setRestockProductId(null);
              void refreshGlobalStatus();
              setRoute("purchases");
            }}
          />
        )}
        {route === "suppliers" && <SuppliersPage />}
        {route === "reports" && <ReportsPage />}
        </AppFrame>
      </ShortcutProvider>
    </Theme>
  );
}

export default App;
