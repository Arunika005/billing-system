import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { AppFrame } from "./AppFrame";

describe("AppFrame (shell-top-nav)", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("renders single slim TopNav without a desktop left SideNav", () => {
    const onNavigate = vi.fn();
    const { container } = render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <AppFrame
          activeRoute="products"
          onNavigate={onNavigate}
          lowStockCount={3}
          syncStatus={{
            mode: "LOCAL_READY",
            cloud_configured: false,
            pending_count: 0,
            last_synced_at: null,
            last_error: null,
          }}
          onTriggerSync={async () => {}}
        >
          <div>Main Ledger Content</div>
        </AppFrame>
      </Theme>,
    );

    expect(container.querySelector(".astryx-side-nav")).toBeNull();
    expect(container.querySelector(".astryx-top-nav")).not.toBeNull();
    expect(screen.queryByText(/Counter POS/i)).toBeNull();
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Products")).toBeInTheDocument();
    expect(screen.getByText("Billing")).toBeInTheDocument();
    expect(screen.getByText("Inventory")).toBeInTheDocument();
    expect(screen.getByText("Purchases")).toBeInTheDocument();
    expect(screen.getByText("Suppliers")).toBeInTheDocument();
    expect(screen.getByText("Reports")).toBeInTheDocument();

    fireEvent.click(screen.getByText("Dashboard"));
    expect(onNavigate).toHaveBeenCalledWith("dashboard");

    fireEvent.click(screen.getByText("Billing"));
    expect(onNavigate).toHaveBeenCalledWith("billing");

    fireEvent.click(screen.getByText("Inventory"));
    expect(onNavigate).toHaveBeenCalledWith("inventory");
  });

  it("opens keyboard shortcut help dialog via button and respects WCAG single-key toggle", async () => {
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <ShortcutProvider>
          <AppFrame
            activeRoute="products"
            onNavigate={() => {}}
            lowStockCount={0}
            syncStatus={null}
            onTriggerSync={async () => {}}
          >
            <div>Workspace</div>
          </AppFrame>
        </ShortcutProvider>
      </Theme>,
    );

    fireEvent.click(screen.getAllByRole("button", { name: /Shortcuts/i })[0]);
    expect(screen.getByText(/Counter & Ledger Shortcuts/i)).toBeInTheDocument();
    expect(screen.getByText(/Open New Product dialog on Products view/i)).toBeInTheDocument();

    const toggle = screen.getByRole("switch", { name: /Single-key shortcuts/i });
    expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    expect(toggle).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: /Done/i }));

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });

    // Re-triggering '?' with single-key shortcuts disabled must not re-open dialog.
    fireEvent.keyDown(document, { key: "?" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
