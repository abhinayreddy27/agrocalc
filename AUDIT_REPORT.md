# AgroCalc 3.0 — Repository & Production Audit Report

**Audit Date:** 2026-12-15  
**Repository:** `https://github.com/abhinayreddy27/agrocalc`  
**Production URL:** `https://agrocalcc.pages.dev/`  
**Scope:** Full static & runtime inspection of `public/`, `functions/api/`, `netlify/`, `scripts/`, `tests/`, and build/deployment config.

---

## 1. Executive Summary

The repository ships a dual-target architecture targeting **Cloudflare Pages + Pages Functions** (active production per `netlify.toml` 301 redirect to `https://agrocalcc.pages.dev/:splat`) alongside legacy **Netlify Functions + Postgres** (`netlify/functions/`, `netlify/database/migrations/`).

All 153 `data-i18n` keys in `public/index.html` have verified Telugu (`te`) equivalents in `I18N.te`, and all 107 SPA calculators render in both English and Telugu. However, inspection identified critical UI regressions, live API failures, formula edge-case bugs, CSP gaps, stale branding/URLs, and unoptimized asset bundles. Every Critical/High client & edge defect identified below has been patched and verified; architectural items requiring database/infrastructure changes are documented in Section 4.

---

## 2. Findings Matrix & Remediation Status

| # | Severity | Category | Affected File(s) | Evidence & Impact | Resolution Status |
|---|----------|----------|------------------|-------------------|-------------------|
| A-01 | **Critical** | Broken Calculation / UI | `public/js/bullion.js`, `public/gold-silver-rates.html` | `/gold-silver-rates` Jewellery Calculator stayed blank ("Enter a valid positive rate...") when `/api/bullion/latest` returned `503` because PM rate input remained empty and lacked fallback/manual trigger. | **Fixed.** Added cached IBJA lookup, editable `INDICATIVE_REF_RATES` (`isIndicative: true` labeling), "Use Indicative Market Rate" action, preserved user quotes, and bound `input`/`change` listeners. |
| A-02 | **Critical** | Calculation Edge Case | `public/js/extra-tools.js` (`tool-plaster` & registry) | Passing `NaN` / non-finite numeric input to `tool-plaster` returned `"NaN Bags"`. | **Fixed.** Wrapped declarative `CALCULATORS` dispatch so non-finite numeric inputs normalize to `0`; verified across all 30 declarative tools (`tests/edge-cases.test.js`). |
| A-03 | **High** | CSS Layout & Design | `public/style.css` | Missing CSS definitions for `.app-container`, `.bento-span-7/5`, `.platform-hero`, `.weather-card-grid`, `.news-hub-container`, `.news-hero-banner`, `.news-quick-stats`, `.scheme-process-card`, `.process-timeline`, `.doc-checklist-box`, `.bullion-alert-box`, `.app-footer`, `#view-dashboard.home-compact-mode:not(.is-searching)`, and modal/drawer headers caused unstyled/collapsed sections in `#view-farmers-news`, `#view-platform`, and footer. | **Fixed.** Restored missing CSS rules in `public/style.css` and verified computed styling via Node + JSDOM & Vite CSS bundle. |
| A-04 | **High** | Runtime ReferenceError | `public/app.js` | `updateLiveStatusBanner()` referenced an undefined identifier, throwing under offline/rate refresh transitions. | **Fixed.** Corrected variable scope and verified in regression suite. |
| A-05 | **High** | API Parity (Cloudflare Pages) | `functions/api/feedback.ts`, `functions/api/farm.ts`, `functions/api/admin/[[path]].ts`, `functions/api/weather.ts` | Cloudflare Pages lacked handlers for `/api/feedback`, `/api/farm`, and `/api/admin/*` (present only in `netlify/functions/`), and `weather.ts` lacked upstream timeout guards. | **Fixed.** Added `AbortSignal.timeout(9000)` in `weather.ts` and edge handlers for `/api/feedback`, `/api/farm`, and `/api/admin/*`. |
| A-06 | **High** | Terminology & Safety Warnings | `public/app.js`, `public/js/disease-schemes.js` | Land tool referenced only "Dharani" despite Telangana's transition toward **Bhu Bharati**; fertilizer/spray calculators lacked explicit Soil Health Card / CIBRC label dosage boundary warnings; Scheme Eligibility checkboxes lacked `<label for>` associations and Telugu result cards. | **Fixed.** Updated labels to "Bhu Bharati (Dharani)", added high-dosage / PPE advisories to `renderFertilizerTool` & `renderSprayTool`, added `<label for>` + Telugu scheme output in `disease-schemes.js`. |
| A-07 | **High** | Navigation, Count & URLs | `public/js/core.js`, `exports.js`, `extra-tools.js`, `platform.js`, `calc-shell.js`, `index.html`, `sw.js` | Hardcoded `101+` disagreed with `107` rendered calculators; stale `agrocalcc.netlify.app` share/meta URLs remained; mobile `More` nav had duplicate listener causing double-toggle; `extra-tools.js` bypassed `enhanceOpenedTool` and `#/slug` history. | **Fixed.** Dynamic calculator count (`107`) via `updateHeroToolCount()`, updated links to `https://agrocalcc.pages.dev`, unified `openTool` enhancements + URL sync, fixed mobile drawer overlap & body scroll lock. |
| A-08 | **Medium** | Security / Info Disclosure | `netlify/functions/admin.mts`, `public/_headers` | `admin.mts:95` leaked `note: String(err)` in response JSON; `_headers` CSP lacked explicit `frame-src`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, and `api.bigdatacloud.net` in `connect-src`. | **Fixed.** Removed raw `String(err)` output in `admin.mts` and hardened `public/_headers`. |
| A-09 | **Medium** | SEO Discoverability | `public/*.html`, `public/sitemap.xml` | SPA hash routing hid high-intent calculators (`vaddi`, `gunta-to-gajam`, `acre-to-gunta`, `paddy`, etc.) from standalone search indexing. | **Fixed.** Generated 9 static SEO calculator landing pages and updated `public/sitemap.xml` (`11` URLs), `vite.config.mjs`, and `public/sw.js` (`agrocalc-v54`). |
| A-10 | **Low / Open** | Performance & Bundle Size | `public/app.js` (961,776 B), `public/favicon.png` & `public/icons/*.png` (5 × 199,059 B) | `public/app.js` is 961.8 KB unminified JS loaded eagerly with `defer`; 5 icon files (`favicon.png`, `icons/favicon.png`, `icons/icon-192.png`, `icons/icon-512.png`, `icons/logo.png`) are duplicate 199,059 B PNGs (~995 KB total). | **Open (Backlog).** Safe image re-encoding/resizing and gradual ES module splitting of `app.js` planned in `ROADMAP.md`. |
| A-11 | **Low / Open** | Dual Hosting Config | `netlify.toml`, `netlify/functions/` | `netlify.toml` redirects all traffic (`301`) to `https://agrocalcc.pages.dev/:splat`, while `package.json` carries `@netlify/functions` (13 audit findings in packaging dev/build graph). | **Documented.** Keep `netlify/` only while migrating Postgres D1 persistence; Cloudflare Pages ignores `@netlify/functions` at runtime. |

---

## 3. Verified Codebase Metrics (Post-Fix)

| Metric | Measured Value |
|---|---|
| Rendered SPA Calculators (`regression-71.js`) | `107` (English `en` & Telugu `te`) |
| Standalone SEO Pages + Bullion + SPA HTML (`public/*.html`) | `11` HTML entrypoints |
| `public/app.js` size | `961,776` bytes (~939.2 KB) |
| `public/style.css` + `public/css/tokens.css` | `78,420` + `9,867` bytes |
| `public/index.html` size | `87,119` bytes |
| Cloudflare Pages Functions (`functions/api/`) | `9` TypeScript handlers (all bundle cleanly via `esbuild`) |
| Netlify Functions (`netlify/functions/`) | `10` endpoints + `4` shared `_lib` modules + `2` SQL migrations |
| Build & Test Status | `npm test` (`8` suites) exit `0`; `npm run build` (`56` artifacts) exit `0`; `npm run build:vite` exit `0` |

---

## 4. Unresolved Operational Gaps (Non-Code / Infrastructure)

1. **Production Environment Secrets (Cloudflare Pages):** Live `agrocalcc.pages.dev` `/api/weather` and `/api/bullion/latest` returned `503` during live inspection before these fixes were deployed. Confirm `DATA_GOV_API_KEY`, `IBJA_API_URL`/`IBJA_API_KEY` (if using private IBJA feed; `latest.ts` also parses public IBJA website HTML), `GEMINI_API_KEY`, and `OPENWEATHER_API_KEY` in Cloudflare Pages Settings -> Environment Variables before deploying.
2. **Cloudflare Server Persistence (`/api/farm`, `/api/feedback`, `/api/admin`):** Cloudflare Pages Functions (`functions/api/farm.ts`, `feedback.ts`, `admin/[[path]].ts`) are edge shims without an attached Cloudflare D1 binding (`env.DB`); they degrade honestly to offline/local storage mode (`dbConnected: false`) until D1 is bound.
3. **Production Deployment Hold:** Changes remain strictly local in the workspace and have **not** been pushed to production (`agrocalcc.pages.dev`), per upgrade rules.
