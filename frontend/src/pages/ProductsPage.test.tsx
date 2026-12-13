import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { ProductsPage } from "./ProductsPage";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

describe("ProductsPage (Mode A Operational Ledger)", () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    mockFetch.mockImplementation((url: string) => {
      if (url.includes("/api/categories")) {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            items: [{ id: 1, name: "Dairy & Bakery", description: "" }],
          }),
        });
      }
      return Promise.resolve({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 1,
              sku: "SKU-DAI-001",
              barcode: "890143000101",
              name: "Milma Toned Milk 500ml",
              category_id: 1,
              category_name: "Dairy & Bakery",
              unit: "pack",
              cost_price: 24,
              selling_price: 28,
              gst_rate: 0,
              stock_qty: 42,
              reorder_level: 15,
              is_active: 1,
            },
          ],
        }),
      });
    });
  });

  it("renders hairline operational table with bilingual Malayalam label and zero KPI card bloat", async () => {
    const { container } = render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <ShortcutProvider>
          <ProductsPage onDataChanged={() => {}} />
        </ShortcutProvider>
      </Theme>,
    );

    await waitFor(() => {
      expect(screen.getByText("Milma Toned Milk 500ml")).toBeInTheDocument();
    });

    expect(screen.getByText(/മിൽമ ടോൺഡ് പാൽ 500ml/i)).toBeInTheDocument();
    expect(screen.getByText("SKU-DAI-001")).toBeInTheDocument();
    expect(container.querySelector(".astryx-card")).toBeNull();
    expect(container.querySelector("svg pattern")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Add Product/i }));
    expect(screen.getByText("Add New Product")).toBeInTheDocument();
  });

  it("supports keyboard shortcuts (/) to focus search, disables cleanly on WCAG toggle, and guards Enter on buttons", async () => {
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <ShortcutProvider>
          <ProductsPage onDataChanged={() => {}} />
        </ShortcutProvider>
      </Theme>,
    );

    await waitFor(() => {
      expect(screen.getByText("Milma Toned Milk 500ml")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Search name, Malayalam, SKU or barcode/i);
    expect(document.activeElement).not.toBe(searchInput);

    fireEvent.keyDown(document, { key: "/" });
    expect(document.activeElement).toBe(searchInput);

    searchInput.blur();
    const addBtn = screen.getByRole("button", { name: /Add Product/i });
    addBtn.focus();
    const enterOnBtn = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    addBtn.dispatchEvent(enterOnBtn);
    expect(enterOnBtn.defaultPrevented).toBe(false);

    const editBtn = screen.getByRole("button", { name: /Edit/i });
    editBtn.focus();
    const enterOnEdit = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
    editBtn.dispatchEvent(enterOnEdit);
    expect(enterOnEdit.defaultPrevented).toBe(false);
    expect(screen.queryByText(/Reorder Threshold/i)).not.toBeInTheDocument();

    editBtn.blur();
    fireEvent.keyDown(document, { key: "Enter" });
    expect(screen.getByText(/Reorder Threshold/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", { name: /Single-key shortcuts/i }));
    fireEvent.keyDown(document, { key: "/" });
    expect(document.activeElement).not.toBe(searchInput);
  });
});
