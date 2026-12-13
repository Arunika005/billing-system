import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { SuppliersPage } from "./SuppliersPage";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

describe("SuppliersPage (Keyboard & Directory)", () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [
          {
            id: 1,
            sync_uuid: "s-1",
            name: "Thrissur Millers & Oils Co.",
            phone: "9847101010",
            email: "orders@thrissurmillers.in",
            gstin: "32AABCT1234F1Z5",
            address: "Swaraj Round West, Thrissur",
            is_active: 1,
            created_at: "2026-12-01",
            updated_at: "2026-12-01",
          },
        ],
      }),
    });
  });

  it("supports / and F8 shortcuts to focus search and disables / with WCAG toggle", async () => {
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <ShortcutProvider>
          <SuppliersPage />
        </ShortcutProvider>
      </Theme>,
    );

    await waitFor(() => {
      expect(screen.getByText("Thrissur Millers & Oils Co.")).toBeInTheDocument();
    });

    const searchInput = screen.getByPlaceholderText(/Search vendor, phone, or GSTIN/i);
    fireEvent.keyDown(document, { key: "/" });
    expect(document.activeElement).toBe(searchInput);

    searchInput.blur();
    fireEvent.keyDown(document, { key: "F8" });
    expect(document.activeElement).toBe(searchInput);

    searchInput.blur();
    fireEvent.click(screen.getByRole("switch", { name: /Single-key shortcuts/i }));
    fireEvent.keyDown(document, { key: "/" });
    expect(document.activeElement).not.toBe(searchInput);
  });
});
