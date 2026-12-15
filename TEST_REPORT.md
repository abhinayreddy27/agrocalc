# AgroCalc 3.0 — QA & Test Execution Report (`TEST_REPORT.md`)

**Report Date:** 2026-12-15  
**Environment:** Node.js `v26.14.0` (Windows), `jsdom ^26.0.0`, `esbuild ^0.28.2`, `vite ^8.4.1`, Headless Google Chrome (`chrome.exe`)

---

## 1. Automated Node / JSDOM / esbuild Test Runner (`npm test` -> `tests/run-all.js`)

**Measured Execution (`task-547`):** Exit Code **`0`** • Duration **`39,121 ms`** (`0` failures, `0` skipped assertions across all `8` suites):

| # | Suite | Verified Coverage | Status |
|---|---|---|---|
| 1 | `test_new_tools.js` | Speed/velocity, digital storage (SI/IEC), download time (`5GB @ 100 Mbps -> 7m 24s`), temperature, liquid/volume math | **PASS** |
| 2 | `tests/formulas.test.js` | `rates.config.js` metadata + 9 reference formulas (Vaddi, Loan EMI, Flat->Reducing APR, SIP, FD, RD, GST, Dharani, Grain Kata, KCC) | **PASS** |
| 3 | `tests/regression-71.js` | Rendered & exported all **`110`** calculators in both **`en`** and **`te`**, formula boxes, offline fallback, 6 quick tiles, 7 categories, themes, font scale, EN⇄TE state retention, `aria-invalid` negative guard | **PASS** |
| 4 | `tests/functions.test.js` | Netlify Functions & Auth (`admin`, `mandi`, `rates`, `disease-guide`, `feedback`, `farm`) with mocked upstream `fetch` | **PASS** |
| 5 | `tests/bullion.test.js` | IBJA normalizer, deduplication, no holiday/weekend interpolation, `Asia/Kolkata` timezone, RBAC, `/gold-silver-rates` UI & GST calculator | **PASS** |
| 6 | `tests/edge-cases.test.js` | All **`33`** declarative calculators across `0`, `-500`, `1,00,00,000` (1 Cr), and `NaN` (`tool-plaster` `NaN` fixed) + core edge/decimal/dosage boundaries + Gunta/Acre/Cent invariants | **PASS** |
| 7 | `tests/security.test.js` | `_headers` CSP (`object-src 'none'`, `base-uri 'self'`, `X-Frame-Options`), zero `eval()`/`new Function()`/exposed API keys in `public/`, `safeEvaluateMath` injection rejection, `escapeHtml`, `safeUrl`, `csvCell` | **PASS** |
| 8 | `tests/seo-and-farm.test.js` | All `9` SEO HTML landing pages (`sitemap.xml`, unique meta/canonical, `WebApplication` + `FAQPage` JSON-LD, Telugu text, widget computation); Farm Debt & Vaddi ledger + Land Passbook CRUD; `esbuild` bundling of all `9` Cloudflare Pages Functions; `AGRO_CALCULATOR_REGISTRY`; **Ask AgroCalc EN/TE/Tanglish NLP** on all 4 benchmark queries (`58,000`, `40` guntas, `10` Qtl paddy, `6,643` EMI) + `PMFBY`, `CGPA`, `EV` calculators | **PASS** |

---

## 2. Build & Bundle Checks (`task-547`)

| Check | Command | Exit | Duration | Output |
|---|---|---|---|---|
| Artifact Integrity | `npm run build` (`scripts/verify-build.js`) | **`0`** | `580 ms` | Verified all **`58`** required files exist |
| Vite Multi-Page Build | `npm run build:vite` (`vite.config.mjs`) | **`0`** | `1,054 ms` (`155 ms` Vite bundle) | Emitted all `11` HTML pages + optimized static assets (`dist/` cleaned afterward) |

---

## 3. Real Headless Google Chrome Browser Checks (CDP on `http://127.0.0.1`)

- **Interactive Functional Check:** Verified `0` console/runtime exceptions (`runtimeErrors: []`), `#F7F8F2` Light background (`rgb(247, 248, 242)`), `#090F1C` Dark background (`rgb(9, 15, 28)`), Skip link (`hasSkipLink: true`), `sideBadge: "110"`, EN⇄Telugu switch (`htmlLang: "te"`), and live Ask AgroCalc query `"2 lakhs loan 12 percent 3 years EMI"` opening `tool-loan` and rendering `₹6,643 / mo`.
- **Responsive Viewport Matrix (`10` Widths Tested in Chrome at `800px` height):**
  - `320px`, `360px`, `375px`, `390px`, `412px`, `768px`, `1024px`, `1280px`, `1440px`, `1920px`: **ALL `10` PASSED with `horizontalOverflow: false`** (`scrollWidth <= innerWidth`).
- **Offline Simulation Check:** Under Chrome CDP `Network.emulateNetworkConditions({ offline: true })`, standalone `vaddi-calculator.html` computed `₹58,000` with `overflow: false`.

---

## 4. Untested Environments & Known Gaps

- **Firefox & WebKit Engines:** Only Google Chrome (`chrome.exe`) + Node JSDOM executed on this host; `firefox.exe` AppExecutionAlias and Safari/WebKit were not run in headless E2E.
- **Live External APIs in Production:** Cloudflare Pages production APIs (`/api/weather`, `/api/mandi`, `/api/bullion/latest`, `/api/disease-guide`) were verified via `esbuild` compilation and mocked `fetch` tests; live key-dependent responses depend on production environment variables in Cloudflare Pages.
- **Service Worker Offline Interception:** Full real-browser SW `agrocalc-v55` precache & offline reload cycle was not verified on live HTTPS/localhost SW lifecycle.
- **Visual Jewellery Click Selector Note in Chrome Script:** In the ad-hoc Chrome probe script, an incorrect ID selector (`jewel-rate`) was queried instead of `jc-*`; jewellery calculation accuracy & manual fallback remain verified via `tests/bullion.test.js` (`5/5` groups passing).
