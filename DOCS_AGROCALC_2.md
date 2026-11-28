# AgroCalc 2.0 – Architecture, API Integration, Testing & Deployment Guide

## 1. Change Log (v1.0 → v2.0)

### Bug Fixes & Security Hardening
- **Eliminated fake "Live" timestamps & hardcoded bullion labels:** `fetchLiveRates()` and `initLiveRatesEngine()` in `public/app.js` now query `/api/rates`, display exact API sources and timestamps, and show `Ref / Manual` when bullion API keys are unconfigured or offline.
- **Secured Admin Publishing & Content Management:** Removed unauthenticated access to `#modal-dev-publisher`; replaced with server-side HMAC-SHA256 session authentication (`POST /api/admin/login`, `HttpOnly; SameSite=Strict` cookie + Bearer token) against `AGRO_ADMIN_PASSWORD` / `AGRO_EDITOR_PASSWORD` in `netlify/functions/admin.mts`.
- **XSS & Code-Eval Hardening:** Replaced `new Function()` calculator evaluation with a deterministic shunting-yard arithmetic parser (`safeEvaluateMath`); escaped dynamic strings (`escapeHtml`, `safeUrl`) across History, Farmers Hub, and custom news; mitigated CSV formula injection (`csvCell`).
- **Mobile (`390×844`) & Accessibility Fixes:** Removed `user-scalable=no`, fixed header action overflow and subtitle wrapping, made `.bottom-nav` flex-fit cleanly within 390px without clipping, removed brittle `suppressNetlifyBadge` polling, and added ARIA attributes + inline validation errors.
- **PWA & Deep Links:** Fixed `sw.js` (`agrocalc-v23`) so `/api/*` routes return structured JSON `503` offline errors instead of `index.html`, and added `?tool=` / `?view=` query-parameter handling so `manifest.json` shortcuts open directly.

### New & Expanded Modules
- **Module 2 – Expanded Farmer Super Tools (`public/js/agri-tools.js`):** Added 5 dedicated calculators alongside all 71 preserved calculators:
  1. `tool-seed-rate` (Seed Rate & Germination Calculator)
  2. `tool-irrigation` (Irrigation & Crop Water Requirement)
  3. `tool-crop-profit` (Crop Profit & Break-Even Estimator)
  4. `tool-plant-population` (Plant Population & Spacing Calculator)
  5. `tool-machinery-labour` (Machinery & Farm Labour Expense)
- **Module 3 – Live Agriculture (`public/js/live-agri.js` + `weather.mts`, `mandi.mts`):** Village-wise weather search + GPS + 7-day SVG rainfall chart + spray advisories; Telangana & India Mandi price filter & comparison table/chart.
- **Module 4 – My Farm Manager (`public/js/farm-manager.js` + `farm.mts`):** Offline-first IndexedDB/`localStorage` + Postgres cloud sync for Farmer Profiles, Multiple Farm Records, Income/Expense Ledger, Irrigation/Fertilizer Logs, Crop Calendar with auto-generated tasks & reminders, and PDF/Excel exports.
- **Module 5 – Crop Disease & Scheme Checker (`public/js/disease-schemes.js` + `disease-guide.mts`):** ICAR/PJTSAU disease database + photo upload & optional Gemini Vision analysis; interactive Central & State scheme eligibility checker (PM-KISAN, Rythu Bharosa, PMFBY, KCC, TSMIP, PM-KUSUM).
- **Module 6 & 8 – UX, Exports & Bilingual Support (`public/js/core.js`, `public/js/exports.js`, `public/js/platform.js`):** Farmer vs Universal split tabs, autocomplete + voice search, recently used shelf, formula explanations, zero-dependency PDF 1.4 & Excel `.xls` downloads, full EN/TE toggling, and extensible `AgroLangRegistry`.
- **Module 7 – Admin Panel (`public/js/admin-panel.js` + `admin.mts`, `feedback.mts`, `bullion-admin.mts`):** Role-based News Publisher, Calculator/Crop/Scheme/Source Manager, IBJA Bullion Status/Sync/Audit & Auditable Rate Correction, API Health Monitor, and Feedback Triage.
- **Gold & Silver IBJA Module (`public/js/bullion.js`, `public/gold-silver-rates.html`, `bullion.mts`, `bullion-sync.mts`, `bullion-admin.mts`):** Homepage Gold 24K (999) + Silver 999 IBJA card, dedicated `/gold-silver-rates` page (Gold 999, 995, 916, 750, 585 per 10g & Silver 999 per 1kg, AM & PM sessions, previous rate & daily change), historical SVG charts (`7d`, `30d`, `90d`, `6m`, `1y` with metal/purity/session filters), and IBJA jewellery calculator.

---

## 2. Backend, Database & API Integration

### PostgreSQL Schema (`netlify/database/migrations/20261125160000_init_agrocalc.sql`)
- `api_cache` — Server-side response cache (`cache_key`, `source`, `payload`, `fetched_at`, `expires_at`)
- `farmer_profiles` & `farm_records` — Multi-profile & multi-farm records
- `farm_transactions`, `farm_logs`, `crop_calendar_tasks` — Farm ledger, irrigation/fertilizer logs, and crop calendar
- `admin_news`, `admin_content_items`, `user_feedback`, `api_health_logs` — Admin CMS, feedback queue, and API health monitoring

### Serverless Endpoints (`netlify/functions/`)
| Endpoint | Methods | Purpose | Rate Limit |
| :--- | :--- | :--- | :--- |
| `/api/rates` | `GET` | Live Forex (`open.er-api.com`) + optional Bullion (`GOLDAPI_KEY`) | 60 req/min/IP |
| `/api/weather` | `GET` | Village geocoding + 7-day forecast & advisories (`Open-Meteo`) | 45 req/min/IP |
| `/api/mandi` | `GET` | State/District/Market/Commodity prices (`data.gov.in` Agmarknet) | 40 req/min/IP |
| `/api/disease-guide` | `POST` | Leaf photo & symptom guidance (optional `GEMINI_API_KEY`) | 15 req/min/IP |
| `/api/farm` | `GET`, `POST` | Farm Manager Postgres sync (`@netlify/database`) | 40 req/min/IP |
| `/api/feedback` | `POST`, `GET`, `PATCH` | Public feedback submission (`POST`); Admin triage (`GET`/`PATCH`) | 25 req/min/IP |
| `/api/admin/*` | `GET`, `POST`, `DELETE` | Login/logout/session, News CMS, Content CMS, API Health Monitor | 30 req/min/IP |
| `/api/bullion/latest`, `/api/bullion/history` | `GET` | Verified IBJA Gold/Silver AM/PM latest rates, daily diffs & historical series | 60 req/min/IP |
| `/api/admin/bullion/*` | `GET`, `POST` | IBJA connection status, manual sync, audit log & auditable admin rate correction | 30 req/min/IP |
| `bullion-sync` (Scheduled) | Cron `30 7,13 * * 1-5` | Automated Mon–Fri AM/PM IBJA rate fetch (`Asia/Kolkata` market-closed guard) | Scheduled |

---

## 3. Pending API Keys & Netlify Configuration Checklist

Configure these in **Netlify Dashboard → Site Settings → Environment Variables** (scopes: **Functions**):

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `AGRO_ADMIN_PASSWORD` | **Required** | Unlocks `/api/admin/login` (admin role) |
| `AGRO_EDITOR_PASSWORD` | Optional | Unlocks editor-role publishing without delete privileges |
| `AGRO_ADMIN_JWT_SECRET` | Recommended | 32+ char secret for HMAC session signing |
| `IBJA_API_URL` | **Required for IBJA Bullion** | Subscribed official IBJA JSON API endpoint URL |
| `IBJA_API_KEY` | **Required for IBJA Bullion** | Official IBJA subscription API key (`IBJA_AUTH_HEADER` defaults to `x-api-key`) |
| `IBJA_HOLIDAYS` | Optional | Comma-separated `YYYY-MM-DD` market holidays (`Asia/Kolkata`) |
| `DATA_GOV_API_KEY` | **Required for Live Mandi** | Free Agmarknet key from https://data.gov.in |
| `GOLDAPI_KEY` | Optional | Enables live INR spot bullion prices in `/api/rates` |
| `GEMINI_API_KEY` | Optional | Enables AI Vision leaf-photo analysis in `/api/disease-guide` |
| `IMD_API_KEY` / `OPENWEATHER_API_KEY` | Optional | Open-Meteo works without keys; add these if integrating paid feeds |
| `NETLIFY_DB_URL` | Auto-provisioned | Provisioned automatically by `@netlify/database` on Netlify deploy |

---

## 4. Deployment Instructions (Netlify)

1. Push the updated repository to GitHub (`git push origin main`) or deploy via Netlify CLI (`npx netlify deploy --prod`).
2. Link the GitHub repo in **Netlify → agrocalcc → Site configuration → Build & deploy** (Publish directory: `public`, Functions directory: `netlify/functions`).
3. Ensure `@netlify/database` is installed (already in `package.json`) so Netlify auto-provisions Neon Postgres and runs `netlify/database/migrations/20261125160000_init_agrocalc.sql` on deploy.
4. Set the environment variables listed in Section 3 and trigger a **Clear cache and deploy site** build.
5. Verify `/api/rates`, `/api/weather?q=Suryapet`, `/api/mandi?state=Telangana`, and `/api/admin/session` on `https://agrocalcc.netlify.app/`.
