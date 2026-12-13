# Design System — Person 2

**Theme Name:** Architectural POS Ledger (`vellum-cobalt`)  
**3-Color System:** Matte Rice-Vellum, Jet Espresso-Black & Electric Klein Cobalt  
**Primary System:** Astryx (`@astryxdesign/core`, custom `defineTheme`)  
**Complementary Layers:** Taste-Skill Neo-Ledger Minimalism + Restrained `21st.dev` (Analytics Only) + Chart.js  

---

## 1. Design Read & 2027 Neo-Ledger Dials

- **Design Read:** *"B2B Supermarket Counter & Stock Workbench for Kerala retail operators (**Kairali Fresh · Kochi · State GST 32**), with 2027 Neo-Ledger Minimalism (hairline structural dividers, quiet Rice-Vellum surfaces, bilingual Malayalam + English tabular typography, and keyboard-first muscle memory), built strictly on `@astryxdesign/core` semantic tokens."*
- **Dials (`taste-skill`):**
  - `DESIGN_VARIANCE: 4` — Consistent spatial anchors and muscle-memory chrome across 8–10 hour store shifts.
  - `MOTION_INTENSITY: 3` — Crisp `120–160ms` focus/drawer transitions honoring `prefers-reduced-motion`; zero ambient loops on operational tables.
  - `VISUAL_DENSITY: 7` on Operational screens (`Products`, `Inventory`, `New Purchase`, `Suppliers`) — stacked KPI `<Card>` grids banned; `VISUAL_DENSITY: 4` on `Reports`.

---

## 2. Locked Outbreaking 3-Color Palette (60 / 30 / 10)

| Role | Token | Hex | Usage |
|---|---|---|---|
| **Color 1 — Tonal Vellum Surfaces (60%)** | `surface.canvas` | `#F6F3E8` | Matte Rice-Vellum workspace canvas (warm daylight counter paper) |
| **Color 1 — Warm Ledger Frame Tint** | `surface.rail` | `#EAE4D2` | Subtle secondary table header wells, active segment pills, and `Kbd` keycaps (`1px solid #C8C0A9`) |
| **Color 1 — Elevated Receipt Paper** | `surface.elevated` | `#FFFDF7` | `TopNav`, hairline ledger `Table`, `Drawer`, `BottomSheet`, `Dialog`, and wholesale `detail-page` sheets |
| **Color 1 — Ledger Hairline Border** | `border.default` | `#D5CEB8` | `1px` crisp structural hairlines (`#B7AE93` emphasized dividers) |
| **Color 2 — Deep Anchor Ink (30%)** | `brand.primary` | `#171513` | Jet Espresso-Black primary CTAs (`#FFFDF7` text), headings, table ink (`>16:1` WCAG AAA contrast) |
| **Color 2 — Secondary Ink** | `text.secondary` | `#565047` | Warm Umber metadata labels, Malayalam subtitles, GST slabs, units (`>7.4:1` contrast) |
| **Color 3 — Vivid Focal Pop (10%)** | `brand.accent` | `#183BF0` | Electric Klein Cobalt keyboard focus ring (`2px`), active nav underline/pill, low-stock focal count, and Cobalt interactive triggers (`#E5EAFF` tint / `#1028B5` ink) |

**Operational Status Tokens (Paired with `StatusDot` + Explicit Text, Never Color Alone):**
- In Stock / Healthy / Paid: `#15623E` (tint `#E4F2EA`)
- Low Stock / Action Required / Debit Split: `#183BF0` (tint `#E5EAFF`, ink `#1028B5`)
- Out of Stock / Negative Guard / Error: `#C81E1E` (tint `#FEECEB`)

---

## 3. Bilingual Typography & Shape Locks

- **Primary Sans + Malayalam Fallback:** `"Plus Jakarta Sans", "Noto Sans Malayalam", "Noto Sans Malayalam UI", -apple-system, BlinkMacSystemFont, system-ui, sans-serif` — ensuring crisp tall Malayalam ascenders/descenders and conjunct glyphs (e.g., `മട്ട അരി`, `വെളിച്ചെണ്ണ`) without clipping.
- **Monospace Code Stack:** `"JetBrains Mono", ui-monospace, SFMono-Regular, monospace` (`@fontsource/jetbrains-mono` self-hosted).
- **Type Scale & Line-Height Floor:**
  - Base `14px` (`scale: { base: 14, ratio: 1.16 }`).
  - Table rows and bilingual item names enforce minimum `line-height: 1.45` and comfortable vertical cell rhythm (`48px`+ when showing English + Malayalam lines) so no glyph clips at `1366×768`.
  - **`.tabular-mono`:** Strict `tabular-nums lining-nums` for INR (`₹`), stock weights, GST %, and invoice totals.
  - **`.code-mono`:** Strictly for SKU, barcode, GSTIN (`32...`), and PO document numbers.
- **Corner Radius Lock:** `8px` for sheets, tables, drawers, and panels; `6px` for buttons, inputs, segmented controls, and `Kbd` chips.
- **Touch & Counter Target Floor:** `44px` minimum interactive height on all action buttons, search fields, and row actions.

---

## 4. Two-Mode Architecture & Responsive Contract

### Global Navigation Shell (`shell-top-nav`)
- **Single Slim `TopNav` (`52–56px` height):** Replaces the dual TopNav + `240px` left `SideNav` layout, immediately reclaiming `240px` of horizontal space so bilingual ledger tables fit comfortably at **`1366×768`**.
- Primary routes in `TopNav`: `Products`, `Inventory`, `Purchases`, `Suppliers`, `Reports` (cleanly scoped to Person 2; Person 1 extends `AppRoute` with `Dashboard`, `Billing`, and `Customers` per `docs/integration-contract.md`).
- Trailing `TopNav` utility cluster: Live **Low-Stock** quick pill (`StatusDot` + count), **Keyboard Help (`?`)**, and **Sync Status** (`LOCAL_READY` / `Demo` dot + sync drawer).
- Mobile navigation collapses cleanly into Astryx `mobileNav` below `768px`.

### Mode A — Strictly Operational (`Products`, `Inventory`, `New Purchase`, `Suppliers`)
Uses Astryx **`table-page`** stripped to pure checkout/clerk speed:
1. **Zero Analytical Bloat:** No charts, no stacked KPI card boxes, no `BorderBeam` / `DotPattern` / `ShimmerButton` kinetic distractions.
2. **Zero Hover-Dependent Info:** No `HoverCard` tooltips. SKU, barcode, bilingual name, unit rate, GST %, live stock, and `StatusDot` remain directly readable in-row without mouse hover.
3. **Keyboard-First Command Ribbon (`LayoutHeader hasDivider` + `useHotkeys` + `<Kbd>`):**
   - `/` or `F8`: Focus instant search / barcode scan box (`Enter` commits barcode scan match).
   - `↑` / `↓`: Step active row highlight (`#183BF0` hairline indicator); `Enter`: Open row editor/adjuster.
   - `F2` (`Inventory`): Adjust Stock · `N` (`Products`): New SKU · `F4`: Jump to New Purchase · `?`: Shortcuts sheet (plus WCAG `2.1.4` toggle to disable single-key shortcuts).
4. **Hairline 1-Line Fact Strip (`MetadataList`):** Maximum `3–4` live numbers in plain typographic columns separated by whitespace and `1px` dividers (`border-t` / `Divider`).
5. **1366×768-Safe Width Contract (`useMediaQuery`):**
   - **`> 1440px`:** Wide monitor view may render an on-demand `360px` docked right `LayoutPanel` inspector when a row is active, OR clean slide-over `Drawer`.
   - **`768px – 1440px` (covers `1366×768` counter laptops):** Table keeps **100% full width**; editing/adjusting opens a focused right `Drawer` (`420px`) on demand so columns never cramp or overflow horizontally.
   - **`< 768px`:** Navigation stacks via `MobileNav`; row editors swap to `BottomSheet` or full-height drawer cleanly.

### Mode B — Analytical & Document Sheets (`Reports` & `Purchases`)
- **`ReportsPage` (`dashboard-scorecard`):** Dedicated home for period scorecards (`Today`, `7 Days`, `30 Days`), restrained `NumberTicker` totals, Cash/UPI/Debit/Credit Chart.js visual breakdowns, written shift audit summary, unified transaction ledger, and printable/CSV Low-Stock Reorder Sheet.
- **`PurchasesPage` (`detail-page`):** Searchable purchase ledger paired with an authentic two-column wholesale receipt layout (Supplier State `32` GSTIN metadata + itemized GST line totals + notes).
