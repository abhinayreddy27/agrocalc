# AgroCalc 4.0 — Automated & Cross-Browser Test Report

## Unit, Security, Formula & SEO Suites (`npm test` + `npm run build`)

All test suites run on Node `v26.14.0` (Windows):

| Suite | Scope Covered | Latest Run Result |
| :--- | :--- | :--- |
| `scripts/verify-build.js` (`npm run build`) | Required static HTML, JS, CSS, SEO, Functions & DB migration files | Passed (`67` verified build artifacts) |
| `test_new_tools.js` | Speed, Digital Storage, Download Time, Temperature, Liquid Volume | Passed |
| `tests/formulas.test.js` | `rates.config.js`, Vaddi, EMI, Flat APR, SIP, FD/RD, GST, Dharani, Paddy Kata, KCC | Passed |
| `tests/regression-71.js` | All 110 calculators rendered in EN & TE, zero NaN/undefined/Infinity, offline banner, exports | Passed |
| `tests/functions.test.js` | Admin auth/RBAC, Mandi TG parser + unconfigured state, Rates, Crop Disease, Feedback, Farm APIs | Passed |
| `tests/bullion.test.js` | IBJA normalizer, deduplication, IST weekend/holiday fallback, `/gold-silver-rates` calculator & chart | Passed |
| `tests/edge-cases.test.js` | Zero, negative, large (1 Cr), NaN inputs across 33 declarative & core calculators | Passed |
| `tests/security.test.js` | `_headers` CSP, zero `eval`/`new Function`/keys in JS, math sandbox, XSS & CSV formula protection | Passed |
| `tests/seo-and-farm.test.js` | Original 9 SEO pages, Farm Debt & Passbook tabs, bundling all Cloudflare Functions, telemetry | Passed |
| `tests/v4-qa.test.js` | Mandatory calculator edge cases (`2+3*4=14`, `10÷0` -> `Cannot divide by 0`, `0.1+0.2=0.3`, Acre/Gunta/Quintal/Paddy `50×40=2000`, Vaddi `58,000`), Weather privacy, AES-GCM Backup/Restore, 5 new SEO pages | Passed (`=== ALL AGROCALC 4.0 QA TESTS PASSED ===`) |

---

## Multi-Viewport Cross-Browser Headless QA (Chrome + Edge via CDP)

Verified locally via headless Chrome and headless Microsoft Edge across all 12 requested viewports (`320×568`, `360×640`, `360×800`, `375×812`, `390×844`, `412×915`, `430×932`, `768×1024`, `1024×768`, `1366×768`, `1440×900`, `1920×1080`) with `Emulation.setDeviceMetricsOverride`:

- **Chrome (`12/12` viewports):** `Overflows: 0` | `Runtime errors: 0`
- **Edge (`12/12` viewports):** `Overflows: 0` | `Runtime errors: 0`

Verified cleanly after the final CSS and JavaScript edits.
