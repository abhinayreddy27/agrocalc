# AgroCalc Final Regression & Bug-Fixing QA Report

**Local Target:** `http://127.0.0.1:8788/`  
**Build & Test Verification Date:** 2026-12-18 (`npm run build && npm test` exit code `0`, Browser CDP pass exit code `0`)  
**Deployment Status:** Local preview server verified (`http://127.0.0.1:8788/`). Production deployment intentionally NOT run pending owner approval.

---

## 1. Confirmed Issues Fixed & Root Causes

| # | Issue Reported | Root Cause Verified in Codebase | Fix Implemented | Verification Result |
|---|---|---|---|---|
| 1 | `/gold-silver-rates.html` rendered only intro, disclaimer & related links; `/gold-silver-rates` could fall back to homepage `/` | 1) `initBullionPage()` awaited `fetchLatestBullion()` before rendering `#gold-silver-page-root`. 2) `public/sw.js` cached `./gold-silver-rates.html` (missing `./gold-silver-rates`) with fallback to `./index.html`. 3) Mixed relative `js/` paths and `./gold-silver-rates.html` links across HTML/JS. | 1) Refactored `initBullionPage()` in `public/js/bullion.js` to synchronously render status slot, 3 primary cards, 6-row table, historical chart, unit converter, Gold utilities, and manual Jewellery Calculator first, resolving `fetchLatestBullion()` asynchronously with 5.5s timeout and stale-request sequence guard + auto-syncing `jc-session`. 2) Used root-relative assets (`/css/...`, `/js/...`) and added `/js/core.js?v=64` in `public/gold-silver-rates.html`. 3) Unified links in `public/index.html`, `public/app.js`, and `public/bullion.js` to `/gold-silver-rates` and bumped SW cache to `agrocalc-v64` precaching `./gold-silver-rates` and resolving `<pathname>.html` offline before `./index.html`. | **PASS** — Both `/gold-silver-rates` and `/gold-silver-rates.html` rendered `3` primary cards, `6` comparison rows, chart container, offline/manual Jewellery Calculator (`₹1,44,200.00` for `10g` @ `140,000`), reload preserved `3` cards, and offline simulated API fail still rendered `3` cards & computed `₹1,03,000.00` (`8g` @ `125,000`). |
| 2 | Small mobile overlap at `320x568` (calculator extended beneath fixed bottom nav) | At `320x568`, stacked mobile header + keypad reached `secBottom: 515px` while `.bottom-nav` started at `bnavTop: 508px`. | Added short/narrow viewport rules in `public/style.css` (`@media (max-width: 767px) and (max-height: 680px), (max-width: 359px)`) with `max-height: calc(100dvh - 196px - env(safe-area-inset-bottom, 0px)); overflow-y: auto;`, compact display/keypad gaps, and `scroll-padding-bottom` on `.app-container`. | **PASS** — At `320x568`, `secBottom = 491px <= bnavTop = 508px` (`secScrollable = true`), horizontal overflow = `false`. |
| 3 | Duplicate search fields on calculator directory | Directory header in `public/js/calc-shell.js` rendered a second `#dir-search-input` alongside header `#tool-search`. | Removed `#dir-search-input` and `.dir-search-row`; replaced active query status with compact `#dir-active-query-pill` + clear button; preserved active category filter on typing (`keepFilter: true`). | **PASS** — `hasDirSearchInput: false`, `totalSearchInputs: 1`. |
| 4 | Duplicate category filters on mobile/desktop directory | Both `#dir-cat-select` dropdown and `.cat-filter-chips` were rendered simultaneously. | Kept primary tabs (`All (110)`, `Favorites`, `Recently Used`), hid `.dir-page-header .cat-filter-chips` on `< 768px`, and hid `#dir-cat-select` on `>= 768px` in `public/style.css`. | **PASS** — `exactlyOneCatFilter: true` verified on all 8 viewports (`320px` to `1920px`). |
| 5 | Irrelevant substring matches (searching `"EMI"` returned `"Pesticide & Spray Pump Dosage"`) | Loose `.includes("emi")` matched inside `"chemical"`. | Added `rankToolSearch()` in `public/js/core.js` scoring exact title > exact keyword/alias > word-prefix > description whole-word/token-prefix (`no` mid-word substring matches) and wired it into both `#search-autocomplete` and `#category-tools-view`. | **PASS** — Searching `"EMI"` returned 6 loan/EMI tools (`Car & Bike Loan On-Road & EMI`, `Loan EMI & Mortgage Calculator`, `Flat vs Reducing APR & Personal Loan`, `KCC Farmer Crop Loan (4% Interest)`, `Loan Offer Comparator (A vs B)`, `PM Mudra Small Business Loan (PMMY)`); `pestInEmi: false`. |
| 6 | Conflicting market status badges (`Unavailable` beside updated currency/gold values) | `LIVE_RATES.bullionStatus` started as `'unconfigured'`, lacked explicit `'loading'` / `'indicative'` / `'manual'` branches in `updateLiveRatesUI()`, and mixed `spot_indicative` with `'cached'` or `'IBJA unavailable'`. | Updated `public/js/market-store.js` (`renderStatusBadge`) and `public/app.js` (`LIVE_RATES`, `updateLiveRatesUI`, `fetchLiveRates`, `store.subscribe`) to use mutually exclusive states (`loading`, `fresh`, `cached`, `indicative`, `manual`, `unavailable`) and clear obsolete notes (`#today-offline-note`). | **PASS** — `cmGoldVal: "₹1,09,115"` with `"◈Spot Ref • 1m ago"`, `cmUsdVal: "₹92.39"` with `"● Updated < 1m ago"`, `liveStatusText: "Forex Live: ... • Bullion: Spot Reference (Indicative)"`, `goldMixError: false`, `usdMixError: false`. |
| 7 | Missing form labels & keyboard focus accessibility | Several calculator/modal numeric inputs and selects lacked explicit `<label for>` or `aria-label`, and focus rings were inconsistent. | Added `AgroCore.ensureAccessibleForms()` in `public/js/core.js` (associates `for`/`id`, infers contextual `aria-label` from group/header/placeholder, sets `aria-live="polite"` on result boxes, keyboard `Enter`/`Space` on role="button" cards), hooked into `bullion.js` & `features-v4.js`, and added `:focus-visible` outline styling in `public/style.css`. | **PASS** — `0` unlabeled visible inputs across all `110` opened calculators (`unlabeledTotal: 0`). |

---

## 2. Automated Build & Node Test Suite Results (`npm run build && npm test`)

Ran after all final code edits (`Duration: 1m50s`, **exit code `0`**):

| Check / Suite | Scope & Assertions Verified | Outcome |
|---|---|---|
| `scripts/generate-seo-pages.js` + `verify-build.js` | Generated `179` static SEO pages (`/calculators`, `8` category dirs, `137` calculators, `28` `/te/` pages, `2` guides, `9` trust pages, `6` news articles); `public/sitemap.xml` (`173` canonical URLs, `0` duplicates, `0` orphans, `0` broken links); `77` build/deploy artifacts | **PASS** |
| `tests/test_new_tools.js` | Speed, Digital Storage, Download Time, Temperature, Liquid & Volume math | **PASS** |
| `tests/formulas.test.js` | `rates.config.js` schema, Vaddi, Loan EMI, Flat-vs-Reducing, SIP, FD/RD, GST, Dharani, Grain Kata, KCC | **PASS** |
| `tests/regression-71.js` | Rendered & verified all `110` calculators in `[en]` and `[te]`, exports, autocomplete, security, offline banner, 7 categories, themes | **PASS** |
| `tests/functions.test.js` | Serverless endpoints (`admin`, `mandi`, `rates`, `crop-disease`, `feedback`, `farm`) & auth | **PASS** |
| `tests/bullion.test.js` | IBJA normalizer, Asia/Kolkata market status, free commercial Spot Reference fallback, admin RBAC, `/gold-silver-rates` UI, 0-making & per-gram Jewellery GST math, holiday/cache fallback | **PASS** |
| `tests/edge-cases.test.js` | Zero, negative, large (`1 Cr`), `NaN` boundary guards across `33` declarative + core calculators & land invariants | **PASS** |
| `tests/security.test.js` | CSP headers, no `eval`/`new Function`/exposed secrets, parser sandbox, XSS & CSV guards | **PASS** |
| `tests/seo-and-farm.test.js` | SEO routes, Farm Debt/Passbook CRUD, Cloudflare Functions bundling, Ask AgroCalc EN/TE/Tanglish NLP, telemetry | **PASS** |
| `tests/v4-qa.test.js` | Precedence, `0.1+0.2=0.3`, divide-by-zero, shortcuts, location privacy, AES-GCM Backup/Restore, 5 SEO routes | **PASS** |

---

## 3. Live Headless Chromium QA (`http://127.0.0.1:8788/`)

Executed with Chromium DevTools Protocol (`scratch/full_final_qa.js`, **exit code `0`**, `0` console errors, `0` page runtime exceptions):

### 3.1 All 110 Calculators Individual Matrix
- **Total Unique Calculators Opened & Tested:** `110` (`tool-fertilizer` through `tool-number-base`)
- **Initial Default Result Non-Empty:** `110 / 110`
- **Dynamic Input Update Non-Empty & Valid (`no NaN/Infinity`):** `110 / 110`
- **Negative Edge Input Guard (`-5`, zero `NaN/Infinity`):** `110 / 110`
- **Reset Action Functional (`#btn-tool-top-reset` / tool reset):** `110 / 110`
- **Unlabeled Visible Inputs Audit (`input`, `select`, `textarea`):** `0` unlabeled controls across all `110` calculators
- **Passed All Lifecycle & A11y Checks:** **`110 / 110` (`0` failed)**
- **Share / Export Toolbar Check (`tool-loan`):** `Save`, `Share`, and `Download` controls present and enabled (`saveDisabled: false`); `AgroExports.buildPdfBlob` returned valid `application/pdf` blob.
- **Methodology Note on Presets:** In the headless CDP loop, generic CSS selector `.preset-btn, .emi-preset-btn, [data-preset], ...` matched `1` tool directly (AgroCalc declarative/custom presets predominantly use `.preset-pill` and bespoke IDs), while preset click behavior across Loan EMI (`15 Years`), Vaddi, Gold (`22K/24K/18K`), and Land tools is additionally covered in `regression-71.js`, `bullion.test.js`, and `v4-qa.test.js`.

### 3.2 Viewport Matrix (All 8 Required Viewports)

| Viewport | Home Horizontal Overflow | Directory Horizontal Overflow | Gold Page Horizontal Overflow | Single Category Filter (`#dir-cat-select` mobile / chips tablet+) | Mobile Main Calc Clearance Above `.bottom-nav` |
|---|---|---|---|---|---|
| `320x568` | `false` (`320px`) | `false` | `false` (`320px`) | `true` (`#dir-cat-select` only) | `true` (`secBottom: 491px` <= `bnavTop: 508px`, scrollable) |
| `360x640` | `false` (`360px`) | `false` | `false` (`360px`) | `true` (`#dir-cat-select` only) | `true` (`secBottom: 563px` <= `bnavTop: 580px`, scrollable) |
| `360x800` | `false` (`360px`) | `false` | `false` (`360px`) | `true` (`#dir-cat-select` only) | Fits cleanly (`secBottom: 657.6px` <= `bnavTop: 740px`, 82px clear) |
| `390x844` | `false` (`390px`) | `false` | `false` (`390px`) | `true` (`#dir-cat-select` only) | Fits cleanly (`secBottom: 657.6px` <= `bnavTop: 784px`, 126px clear) |
| `412x915` | `false` (`412px`) | `false` | `false` (`412px`) | `true` (`#dir-cat-select` only) | Fits cleanly (`secBottom: 667.8px` <= `bnavTop: 855px`, 187px clear) |
| `768x1024` | `false` (`scrollWidth: 753`) | `false` | `false` (`scrollWidth: 753`) | `true` (chips only, `#dir-cat-select` hidden) | Desktop/tablet layout (no `.bottom-nav`) |
| `1366x768` | `false` (`scrollWidth: 1351`) | `false` | `false` (`scrollWidth: 1351`) | `true` (chips only, `#dir-cat-select` hidden) | Desktop layout |
| `1920x1080` | `false` (`scrollWidth: 1905`) | `false` | `false` (`scrollWidth: 1905`) | `true` (chips only, `#dir-cat-select` hidden) | Desktop layout |

### 3.3 Bilingual (EN/TE), Dark Mode & Offline Checks
- **Telugu Toggle (`#lang-toggle-btn`):** Switched `document.documentElement.lang` to `"te"` and button label to `"English"` (`langTe: true`).
- **Dark Mode (`#btn-mode-dark`):** Applied `body.dark-theme` and `[data-theme="dark"]` (`isDark: true`).
- **Offline / Failed Bullion API Simulation (`Fetch.failRequest`):** `/gold-silver-rates` still rendered `3` primary cards, `6` table rows, and computed manual Jewellery estimate `₹1,03,000.00` (`8g` @ `₹1,25,000/10g`).

---

## 4. Remaining Limitations / Deployment Notes

1. **Historical Bullion Chart in Local Static Preview:** In the standalone local Node static preview (`http://127.0.0.1:8788/`), `/api/bullion/history` returns `{ ok: false, status: 'unavailable', records: [] }` when Cloudflare D1/KV bindings are not attached, so the historical chart displays its honest unavailable/empty state while live Spot USD/INR (`gold-api.com` + `open.er-api.com`) populates `/api/bullion/latest`.
2. **Production Service Worker Cache Rollout:** Users previously visiting production with `agrocalc-v62` installed will automatically upgrade to `agrocalc-v64` once deployed and reloaded.
3. **Production Deploy Pending Approval:** Changes have NOT been pushed or deployed to `agrocalcc.pages.dev`.
