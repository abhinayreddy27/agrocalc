# AgroCalc 3.0 — Design System Specification (`DESIGN_SYSTEM.md`)

**Design Philosophy:** *Modern Agricultural Fintech* — uncluttered high-legibility financial precision paired with grounded rural utility, zero visual bloat, zero mandatory login, and rapid one-handed mobile ergonomics.

---

## 1. Visual Identity & Color Tokens (`public/css/tokens.css`)

| Role | Token | Value | Verified Contrast Target |
|---|---|---|---|
| **Forest Green (Primary Brand)** | `--green` / `--primary` | `#064E3B` | `>= 9.4:1` white text on `#064E3B` |
| **Forest Deep (Hover)** | `--green-deep` | `#043A2C` | Hover/active elevation |
| **Emerald Accent** | `--green-bright` | `#10B981` | Dark mode primary & highlights |
| **Soft Cream Canvas (Light Bg)** | `--bg` | `#F7F8F2` | High-daylight low-glare canvas (`rgb(247, 248, 242)` verified) |
| **Surface Card** | `--card` | `#FFFFFF` | Crisp `1px solid #DCE5DC` separation |
| **Primary Ink (Light)** | `--ink` | `#0F172A` | Slate-900 text clarity |
| **Dark Mode Background** | `[data-theme="dark"] --bg` | `#090F1C` | Deep night slate (`rgb(9, 15, 28)` verified) |
| **Dark Mode Surface** | `[data-theme="dark"] --card` | `#111827` | Subtle border `#1F2937` |
| **Sunlight High-Contrast** | `[data-theme="sunlight"]` | `#FFFFFF` bg / `#000000` ink / `#064E3B` accent | Engineered for direct outdoor glare |

Also supports **AMOLED (`#000000`)** and **7 Palette Swatches** (`emerald`, `sapphire`, `amethyst`, `neon`, `gold`, `ruby`, `titanium`) via `[data-color-theme]`.

---

## 2. Typography Stack (`public/index.html`, `public/css/tokens.css`)

- **English UI & Display:** `'Plus Jakarta Sans', 'Noto Sans Telugu', system-ui, -apple-system, sans-serif` (weights `500`, `600`, `700`, `800`)
- **Telugu Script:** `'Noto Sans Telugu', 'Plus Jakarta Sans', 'Nirmala UI', system-ui, sans-serif` with `html[lang="te"] { line-height: 1.55; }` preventing vowel-sign (*matra*) clipping.
- **Numerical Readouts:** `font-variant-numeric: tabular-nums` across breakdown rows, EMI tables, and live market cards.
- **User Font Scale:** Persistent multiplier `--font-scale` configurable from Settings (`0.9x` to `1.2x`).

---

## 3. Responsive Layout Architecture

- **Desktop (`>= 1024px`) & Tablet (`768px–1023px`):**
  - Collapsible `.app-sidebar` (`collapsed` state saved in `localStorage`) transitioning to compact icon rail on tablet.
  - Clean sticky header with global search (`/` shortcut), voice/clear trigger, bilingual `తెలుగు / EN` toggle, 1-tap theme switch, and settings sheet.
  - 12-column Bento Dashboard: Standard/Scientific Hero Calculator, IBJA Bullion widget, Currency & Market strip (`API Source` + timestamps), 6 Quick Service tiles, Popular/Recent/Favorite tools, Category Grid, and Ask AgroCalc assistant.
- **Mobile (`320px–767px`):**
  - Zero horizontal overflow verified across `320px`, `360px`, `375px`, `390px`, and `412px`.
  - Fixed `.bottom-nav` with `env(safe-area-inset-bottom)` safe-area clearance and `>= 44px` minimum touch targets on navigation tabs, region pills, quick chips, and preset buttons.

---

## 4. Reusable Calculator Interface Anatomy

Every calculator opened via `openTool(id)` renders into `#view-tool-detail` and is uniformly enhanced by `AgroCore.enhanceOpenedTool()` + `AgroShell.wrapToolIntoTwoPanel()`:
1. **Header & Breadcrumb:** Category badge + concise English/Telugu title & one-line explanation + Back/Reset/Print controls.
2. **Input Panel:** Explicit `<label>` associations, `inputmode="decimal"`, one-tap preset chips, and validation feedback (`aria-invalid`).
3. **Result Panel:** Prominent primary hero value, itemized breakdown grid, `.formula-explain-box` with worked equation/assumptions, safety warnings where applicable (CIBRC / Soil Health / PMFBY caps), and unified export bar (**Reset**, **Save Record**, **Copy**, **WhatsApp Share**, **PDF**, **Excel/CSV**).
4. **Cross-Linking Strip:** Related calculators in the same domain (`#tool-related-strip`).
