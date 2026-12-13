import { defineTheme } from "@astryxdesign/core/theme";
import { stoneTheme } from "@astryxdesign/theme-stone/built";

/**
 * Architectural POS Ledger 3-Color Theme (`vellum-cobalt`):
 * Matte Rice-Vellum (#F6F3E8 / #EAE4D2 / #FFFDF7) + Jet Espresso-Black (#171513) + Electric Klein Cobalt (#183BF0).
 */
export const vellumCobaltTheme = defineTheme({
  name: "vellum-cobalt",
  extends: stoneTheme,
  typography: {
    scale: { base: 14, ratio: 1.16 },
    body: {
      family: "Plus Jakarta Sans",
      fallbacks: "\"Noto Sans Malayalam\", \"Noto Sans Malayalam UI\", -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
    },
    heading: {
      family: "Plus Jakarta Sans",
      fallbacks: "\"Noto Sans Malayalam\", \"Noto Sans Malayalam UI\", -apple-system, BlinkMacSystemFont, system-ui, sans-serif",
      weight: "semibold",
      weights: { 1: "bold", 2: "bold" },
    },
    code: {
      family: "JetBrains Mono",
      fallbacks: "ui-monospace, SFMono-Regular, monospace",
    },
  },
  radius: { base: 4, multiplier: 1.5 },
  motion: { fast: 120, medium: 160, slow: 260, ratio: 0.75 },
  tokens: {
    "--color-background-body": "#F6F3E8",
    "--color-background-surface": "#FFFDF7",
    "--color-background-card": "#FFFDF7",
    "--color-background-popover": "#FFFDF7",
    "--color-background-muted": "#EFEAD8",
    "--color-background-gray": "#EAE4D2",
    "--color-text-gray": "#565047",
    "--color-skeleton": "#DED7C3",
    "--color-neutral": "rgba(23, 21, 19, 0.06)",
    "--color-accent": "#171513",
    "--color-on-accent": "#FFFDF7",
    "--color-text-primary": "#171513",
    "--color-text-secondary": "#565047",
    "--color-text-accent": "#183BF0",
    "--color-icon-primary": "#171513",
    "--color-icon-secondary": "#565047",
    "--color-icon-accent": "#183BF0",
    "--color-border": "#D5CEB8",
    "--color-border-emphasized": "#B7AE93",
    "--color-border-control": "#8B836E",
    "--focus-outline-color": "#183BF0",
    "--color-success": "#15623E",
    "--color-success-muted": "#E4F2EA",
    "--color-on-success-muted": "#125033",
    "--color-background-green": "#E4F2EA",
    "--color-text-green": "#125033",
    "--color-warning": "#183BF0",
    "--color-warning-muted": "#E5EAFF",
    "--color-on-warning-muted": "#1028B5",
    "--color-text-warning": "#1028B5",
    "--color-icon-warning": "#183BF0",
    "--color-background-yellow": "#E5EAFF",
    "--color-text-yellow": "#1028B5",
    "--color-icon-yellow": "#183BF0",
    "--color-border-yellow": "#183BF0",
    "--color-error": "#C81E1E",
    "--color-error-muted": "#FEECEB",
    "--color-on-error-muted": "#991B1B",
    "--color-background-red": "#FEECEB",
    "--color-text-red": "#B91C1C",
    "--color-info": "#183BF0",
    "--color-info-muted": "#E5EAFF",
    "--color-text-info": "#1028B5",
    "--color-background-blue": "#E5EAFF",
    "--color-text-blue": "#1028B5",
    "--color-border-blue": "#183BF0",
    "--size-element-sm": "44px",
    "--size-element-md": "44px",
    "--size-element-lg": "44px",
    "--radius-element": "6px",
    "--radius-container": "8px",
  },
  components: {
    button: {
      base: {
        borderRadius: "6px",
        minHeight: "44px",
      },
      "variant:primary": {
        backgroundColor: "#171513",
        color: "#FFFDF7",
      },
    },
    badge: {
      base: {
        borderRadius: "6px",
      },
    },
    "progress-bar-fill": {
      "variant:accent": {
        backgroundColor: "#171513",
      },
    },
    "app-shell-header": {
      base: {
        backgroundColor: "#FFFDF7",
        borderBottom: "1px solid #C8C0A9",
      },
    },
    "top-nav": {
      base: {
        backgroundColor: "#FFFDF7",
        borderBottom: "1px solid #C8C0A9",
        minHeight: "54px",
      },
    },
    card: {
      base: {
        backgroundColor: "#FFFDF7",
        border: "1px solid #D5CEB8",
        borderRadius: "8px",
      },
    },
    table: {
      base: {
        backgroundColor: "#FFFDF7",
        borderRadius: "8px",
      },
    },
  },
});
