import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Theme } from "@astryxdesign/core/theme";
import { vellumCobaltTheme } from "./vellum-cobalt";

describe("vellum-cobalt Architectural POS Ledger theme", () => {
  it("exposes the Rice-Vellum, Espresso-Black, and Electric Klein Cobalt palette tokens", () => {
    expect(vellumCobaltTheme.name).toBe("vellum-cobalt");

    const tokens = (vellumCobaltTheme as unknown as { tokens: Record<string, string> }).tokens;
    expect(tokens["--color-background-body"]).toBe("#F6F3E8");
    expect(tokens["--color-background-surface"]).toBe("#FFFDF7");
    expect(tokens["--color-background-gray"]).toBe("#EAE4D2");
    expect(tokens["--color-accent"]).toBe("#171513");
    expect(tokens["--color-text-accent"]).toBe("#183BF0");
    expect(tokens["--focus-outline-color"]).toBe("#183BF0");
    expect(tokens["--color-warning-muted"]).toBe("#E5EAFF");
    expect(tokens["--size-element-md"]).toBe("44px");

    const serialized = JSON.stringify(tokens);
    expect(serialized).not.toContain("#0B3B2E");
    expect(serialized).not.toContain("#EA6A1F");
  });

  it("configures bilingual Noto Sans Malayalam fallbacks in body and heading typography", () => {
    const tokens = (vellumCobaltTheme as unknown as { tokens: Record<string, string> }).tokens;
    expect(tokens["--font-family-body"]).toContain("Plus Jakarta Sans");
    expect(tokens["--font-family-body"]).toContain("Noto Sans Malayalam");
    expect(tokens["--font-family-heading"]).toContain("Noto Sans Malayalam");
    expect(tokens["--font-family-code"]).toContain("JetBrains Mono");
  });

  it("mounts Astryx Theme provider cleanly in light mode with bilingual text", () => {
    render(
      <Theme theme={vellumCobaltTheme} mode="light">
        <div data-testid="vellum-harness">Kairali Fresh · കൈരളി ഫ്രഷ്</div>
      </Theme>,
    );
    expect(screen.getByTestId("vellum-harness")).toHaveTextContent("കൈരളി ഫ്രഷ്");
  });
});
