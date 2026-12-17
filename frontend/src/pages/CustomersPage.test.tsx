import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LayerProvider } from "@astryxdesign/core/Layer";
import { Theme } from "@astryxdesign/core/theme";
import { ShortcutProvider } from "@/context/ShortcutContext";
import { vellumCobaltTheme } from "@/theme/vellum-cobalt";
import { CustomersPage } from "./CustomersPage";

const mockFetch = vi.fn();
globalThis.fetch = mockFetch as unknown as typeof fetch;

const SAMPLE_CUSTOMER = {
  id: 1,
  sync_uuid: "c-1",
  name: "Ananya Menon",
  phone: "9847001122",
  credit_balance: 450,
  created_at: "2026-12-01T09:00:00",
  updated_at: "2026-12-15T17:15:00",
};

function renderCustomersPage() {
  return render(
    <Theme theme={vellumCobaltTheme} mode="light">
      <LayerProvider>
        <ShortcutProvider>
          <CustomersPage />
        </ShortcutProvider>
      </LayerProvider>
    </Theme>,
  );
}

describe("CustomersPage (Mode A Operational Ledger)", () => {
  beforeEach(() => {
    localStorage.clear();
    mockFetch.mockReset();
    mockFetch.mockImplementation(async (url: string, options?: RequestInit) => {
      if (url.startsWith("/api/customers/1/ledger")) {
        return {
          ok: true,
          json: async () => ({
            customer: SAMPLE_CUSTOMER,
            sales: [
              {
                id: 101,
                sync_uuid: "cs-1",
                invoice_no: "INV-20261214-0001",
                payment_mode: "CREDIT",
                subtotal: 428.57,
                tax_amount: 21.43,
                total_amount: 450,
                paid_amount: 0,
                credit_amount: 450,
                created_at: "2026-12-14T16:10:00",
              },
            ],
            payments: [],
          }),
        };
      }
      if (url === "/api/customers/1/payments" && options?.method === "POST") {
        return {
          ok: true,
          json: async () => ({
            customer: { ...SAMPLE_CUSTOMER, credit_balance: 250 },
            payment: {
              id: 1,
              sync_uuid: "cp-1",
              customer_id: 1,
              amount: 200,
              payment_mode: "CASH",
              notes: "Counter payment",
              created_at: "2026-12-16T10:00:00",
            },
          }),
        };
      }
      if (url === "/api/customers" && options?.method === "POST") {
        return {
          ok: true,
          json: async () => ({
            item: {
              ...SAMPLE_CUSTOMER,
              id: 2,
              name: "Ramesh Nair",
              phone: "9847002233",
              credit_balance: 0,
            },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({ items: [SAMPLE_CUSTOMER] }),
      };
    });
  });

  it("renders customer directory, supports / and F8 shortcuts, and respects WCAG toggle", async () => {
    renderCustomersPage();

    await waitFor(() => {
      expect(screen.getByText("Ananya Menon")).toBeInTheDocument();
    });

    expect(screen.getByRole("heading", { name: "Customer Management" })).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/Search customer name or phone/i);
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

  it("validates and creates a new customer without exposing credit balance field", async () => {
    renderCustomersPage();

    await waitFor(() => {
      expect(screen.getByText("Ananya Menon")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Add Customer/i }));
    expect(screen.queryByLabelText(/Credit Balance/i)).not.toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/Customer Name/i), {
      target: { value: "Ramesh Nair" },
    });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), {
      target: { value: "9847002233" },
    });

    const dialogSubmit = screen.getAllByRole("button", { name: /Add Customer/i }).at(-1)!;
    fireEvent.click(dialogSubmit);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/customers",
        expect.objectContaining({ method: "POST" }),
      );
    });
  });

  it("opens customer ledger drawer and records a credit payment", async () => {
    renderCustomersPage();

    await waitFor(() => {
      expect(screen.getByText("Ananya Menon")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "Ledger" }));

    await waitFor(() => {
      expect(screen.getByText("INV-20261214-0001")).toBeInTheDocument();
    });

    const payButton = screen.getByRole("button", { name: "Record Payment" });
    fireEvent.click(payButton);

    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledWith(
        "/api/customers/1/payments",
        expect.objectContaining({ method: "POST" }),
      );
    });
  });
});
