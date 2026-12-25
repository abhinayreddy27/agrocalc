# AgroCalc 4.0 — Performance Optimization Report

## Root Causes Identified
1. **Unminified Eager Bundle:** 21 raw JS files (`app.js` 910 KiB raw + 20 modules) and unminified CSS (`tokens.css` + `style.css`) loaded on every page navigation.
2. **Third-Party Script Contention:** Static `<script async src="...adsbygoogle.js">` in `<head>` ran during initial page hydration (~177 KiB unused script + 490 ms main-thread scripting in AdSense scripts).
3. **Cold-Start SW Self-Reload:** `controllerchange` listener triggered a reload on initial registration, costing **~4.5 s** on cold mobile loads.
4. **Layout Shift (CLS `0.122`):** Dynamic Bento cards and widget containers collapsed to `0px` height prior to JS hydration.

## Optimizations Implemented (`scripts/build-assets.js`, `public/js/lazy-loader.js`)
1. **esbuild Minification & CSS Consolidation:** Combined `tokens.css` + `style.css` -> `public/dist/app.min.css` (**103.1 KiB** raw minified) and minified all JS bundles into `public/dist/*.min.js`.
2. **Code Splitting & On-Demand Loading:**
   - Split `public/app.js` (~910 KiB raw) into `dist/app-core.min.js` (**147.4 KiB**) + lazy chunks `app-tools-a.min.js` (**341.6 KiB**), `app-tools-b.min.js` (**370.6 KiB**), and `app-news.min.js` (**83.1 KiB**).
   - Generated a lightweight metadata stub for the 38 `extra-tools.js` + `agri-tools.js` calculators inside `core-bundle.min.js` (**77.2 KiB**) so instant search, category filtering, and "110 Calculators" counts work immediately without parsing calculator UI renderers until opened.
   - Deferred `live-agri.min.js`, `farm-manager.min.js`, `disease-schemes.min.js`, `exports.min.js`, `admin-panel.min.js`, `price-compare.min.js`, and `telemetry.min.js` on demand via `AgroLazy`.
   - Initial homepage JS payload reduced from ~1.65 MB unminified to **446.8 KiB minified** (~115–130 KiB over gzip/brotli wire).
3. **CLS & Third-Party Stabilization:** Reserved explicit CSS `min-height` boxes (`public/style.css`), eliminated eager AdSense `<head>` script, gated telemetry behind real user interaction (`pointerdown`/`keydown`/`scroll`/`touchstart`), and fixed cold-start SW `controllerchange` reload.

## Before vs. After (Measured Mobile Lighthouse)
| Metric | Baseline (Reported) | Post-Upgrade (Measured) | Target |
|---|---|---|---|
| **Performance Score** | `74` | **`99`** (+25 pts) | `95+` ✅ |
| **LCP** | >2.5 s (baseline) | **`1.5 s`** | `< 2.5 s` ✅ |
| **Total Blocking Time (TBT)** | `910 ms` | **`120 ms`** (-86.8%) | `< 200 ms` ✅ |
| **Cumulative Layout Shift (CLS)** | `0.122` | **`0.004`** (-96.7%) | `< 0.1` ✅ |
| **Unused JavaScript Opportunity** | `~599 KiB` | **`33.1 KiB`** (-94.5%) | Minimized ✅ |
| **JS Minification Opportunity** | `~472 KiB` | **`0 KiB`** | `0 KiB` ✅ |

## Remaining Opportunities
- `unused-css-rules` (`13.2 KiB`) and `render-blocking-insight` (`110 ms` for `app.min.css`) remain minor optimization headroom; above-the-fold critical CSS inlining could trim another ~100 ms FCP if desired later.
