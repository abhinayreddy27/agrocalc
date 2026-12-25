# AgroCalc 4.0 — Accessibility Report

**Measured Lighthouse Accessibility Score:** **100 / 100** (Mobile & Desktop)

## Issues Found & Fixed
1. **Focusable Elements Inside `aria-hidden` Regions (WCAG 4.1.2 / aria-hidden-focus):**
   - `#history-drawer` in `public/index.html` previously stayed focusable while hidden (`transform: translateX(105%)` only).
   - **Fix:** Added native `inert` attribute on closed state in `index.html`, toggled `drawer.inert` cleanly inside `initHistoryDrawer()` (`public/app.js`) and `setSheetOpen()` (`public/js/calc-shell.js`), and added `visibility: hidden` -> `visibility: visible` on `.history-drawer.open` in `public/style.css`. Added `inert` to `#legacy-tools-catalog` as well.
   - Verified in headless Chrome CDP: closed `{ariaHidden:"true", inert:true, vis:"hidden"}` ↔ open `{ariaHidden:"false", inert:false, vis:"visible"}`.
2. **Label-in-Name Mismatches (WCAG 2.5.3):**
   - Lighthouse flagged buttons whose `aria-label` replaced or conflicted with visible text (`#lang-toggle-btn`, `.cm-mini-card` weather/mandi/USD tiles, `#sidebar-home-btn`, `[data-side-nav="all-tools"]`, `#brand-home-btn`).
   - **Fix:** Removed overriding `aria-label` attributes where visible text (`తెలుగు / EN`, `Weather`, `Mandi`, `USD Rate`, `AgroCalc`, `All Calculators`) provides the accessible label directly. Verified `0` `label-content-name-mismatch` warnings in final Desktop and Mobile Lighthouse runs.
3. **Focus Indicators & Keyboard Navigation:**
   - Added global high-visibility focus ring in `public/style.css`: `a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible, summary:focus-visible, [tabindex]:focus-visible { outline: 3px solid var(--accent-1, #059669); outline-offset: 2px; }`.
   - Verified Escape-key closing for drawers/popovers and `skip-link` navigation (`Skip to main content` -> `#main-workspace`).
4. **Contrast Across All 4 Themes:**
   - Measured contrast ratio in Chrome across `light`, `dark`, `amoled`, and `sunlight` modes: `14.11:1` body text and `14.93:1` card text (exceeding WCAG 2.2 AA `4.5:1`).
5. **Form Labels & Touch Targets:**
   - Translated remaining English `<label>` tags into natural Telugu across all 110 calculators; raised icon/pill targets (`.voice-btn`/`.clear-btn` `40×40px`, `.calc-mode-pill` `min-height: 44px`).
