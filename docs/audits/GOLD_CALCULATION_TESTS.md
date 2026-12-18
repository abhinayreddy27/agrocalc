# Gold & Silver Calculation & Responsive Tests (`GOLD_CALCULATION_TESTS.md`)

**Date:** 2026-12-17  
**Executed Commands:** `node tests/bullion.test.js`, `npm.cmd test`, headless Chromium CDP (`verify_gold_seo.js`)

## 1. Automated Calculation & Provenance Test Cases (`tests/bullion.test.js`)

All assertions below ran cleanly after final edits (`exit code 0`):

| Test Case | Inputs / Scenario | Verified Output / Behaviour | Result |
|---|---|---|---|
| **All Gold & Silver Purities** | Mock AM/PM dataset with `Gold 999`, `Gold 995`, `Gold 916`, `Gold 750`, `Gold 585`, `Silver 999` | All 6 purities rendered in primary cards & 6-row AM/PM table; zero `KDM` or unsupported endorsement text | **PASS** |
| **Missing PM Session (No Fabrication)** | `Gold 585` PM passed as `null` in `sampleIbja` and omitted in `mockLatest` | `normalizeIbjaPayload` outputs 11 rows (PM not invented); `/gold-silver-rates` displays `Not Published` for missing PM cell | **PASS** |
| **Unit Switching (`1g`, `8g`, `10g`, `100g`, `1kg`)** | `Gold 916 PM = 146,173/10g`; `Silver 999 PM = 243,892/1kg` | `8g` -> `₹1,16,938.40`; `1g` -> `₹14,617.30`; `1kg` Silver -> `₹2,43,892.00` formatted to 2 decimal INR | **PASS** |
| **Default 0 Making Charges + 3% GST** | `916 PM = ₹1,46,173/10g`, Weight `10g`, Making `0`, Wastage `0%`, Stones `₹0`, GST `3%` | `#jc-making` defaults to `'0'`; Taxable = `₹1,46,173.00`; CGST (1.5%) + SGST (1.5%) = `₹4,385.19`; Total = `₹1,50,558.19` | **PASS** |
| **Per-Gram Making Charges** | Same rate + `10g` + Making `₹350/g` (`per_g`) + `3% GST` | Total = `₹1,54,163.19` | **PASS** |
| **% Making + Wastage + Stones + Old Gold Exchange** | `10%` making (`pct`), `2%` wastage, `₹500` stones, `₹2,000` exchange credit, `3% GST` | Base `1,46,173` + Making `14,617.30` + Wastage `2,923.46` + Stones `500` = `1,64,213.76` × `1.03` − `2,000` = `₹1,67,140.17` | **PASS** |
| **Confirmed Manual Rate Override Sync** | Edit `#jc-rate` from feed value to `130000` (`input` event) | `#jc-rate-source-badge` switches immediately (`data-provenance="manual"`, text includes `Manual Rate`); `#jc-output` displays `Manual Rate` | **PASS** |
| **Zero / Negative Input Validation** | Set `#jc-rate` to `-50` | Displays validation error box (`Enter a valid positive rate and weight in grams...`) | **PASS** |
| **Interactive History Chart Tooltip** | Historical `MockHistory` points in `#bh-chart-container svg` | Clicking `.bh-chart-pt` updates `#bh-chart-tooltip` with `2026-11-20` & session rate | **PASS** |
| **Holiday / Cached & Unavailable API** | Holiday/weekend HTML fixture + `/api/bullion/latest` returning `ok: false, provenance: unavailable` | Preserved previous trading day snapshot marked on holiday; unconfigured API returns `ok: false` without scraping by default | **PASS** |
| **Licensed Provider Integration** | `BULLION_PROVIDER_URL` + `BULLION_API_KEY` set on `functions/api/bullion/latest.ts` | Fetches configured endpoint directly with auth header and includes independent disclaimer | **PASS** |
| **Telugu Translation Switching** | `STATE.lang = 'te'` re-run of `initBullionPage()` | Displays `ఆభరణాల బిల్లు కాలిక్యులేటర్` and Telugu control labels | **PASS** |

## 2. Headless Chromium Viewport, Export & Theme Checks

Ran `node ...scratch/verify_gold_seo.js` across `320x568`, `360x800`, `768x1024`, and `1440x900`:
- Zero horizontal overflow (`scrollWidth <= innerWidth + 1`) across all viewports on `/gold-silver-rates` and 10 other key routes (44 viewport-route checks total).
- Zero uncaught JS runtime exceptions.
- Dark theme toggle set `data-theme="dark"` without layout breakage.
- `AgroExports.buildPdfBlob(...)` returned a `1039`-byte PDF 1.4 blob and `AgroExports.buildExcelBlob(...)` returned a `709`-byte SpreadsheetML `.xls` blob containing synchronized `Rate Source: Manual Rate`.
