# AgroCalc — Product & Engineering Roadmap (`ROADMAP.md`)

## Phase Completion Summary (AgroCalc 3.0 Transformation)

- [x] **Phases 1–2 — Discovery & Functionality Audit:** `PROJECT_INVENTORY.md` & `FUNCTIONALITY_AUDIT.md` completed; all CSS, navigation, `ReferenceError`, bullion `503` fallback, and scheme bugs resolved.
- [x] **Phases 3–4 — Calculator Engine & Missing Gaps:** `public/js/calculator-registry.js`, `CALCULATION_VALIDATION.md`, and `MISSING_FEATURES.md` delivered; 33 declarative tools hardened against `NaN`; added **PMFBY Crop Insurance**, **CGPA/Marks**, and **EV vs Petrol** (`110` calculators).
- [x] **Phases 5–6 — Design System & Ask AgroCalc:** `DESIGN_SYSTEM.md` applied (`#064E3B`, `#10B981`, `#F7F8F2`, `#090F1C`, Plus Jakarta Sans / Noto Sans Telugu); Ask AgroCalc upgraded for EN/Telugu/Tanglish, Indian lakhs/crores, typos, and transparent assumptions.
- [x] **Phases 7–9 — Farmer Platform, API Reliability & Security:** Debt & Vaddi + Land Passbook added in `farm-manager.js`; client retries & `stale >6h` warnings in `live-agri.js`; `_headers` CSP, `admin.mts` fix & `SECURITY_REPORT.md` delivered.
- [x] **Phases 10–13 — Accessibility, PWA, Performance & SEO:** `ACCESSIBILITY_REPORT.md`, `PERFORMANCE_REPORT.md` (`-23.5%` homepage decoded bytes), `SEO_REPORT.md` (`9` landing pages + `11`-URL `sitemap.xml`), `agrocalc-v55` SW, and PNG icon optimization completed.
- [x] **Phases 14–15 — QA & Deployment Readiness:** `TEST_REPORT.md`, `DEPLOYMENT_GUIDE.md`, `8` automated suites, `10`-viewport Chrome CDP sweep, and `.github/workflows/ci.yml` delivered without deploying unapproved changes to production.

---

## Upcoming Priorities (v3.1+)

1. **Cloudflare D1 Persistence & User Token Auth (`functions/api/farm.ts`, `feedback.ts`, `admin/[[path]].ts`):**
   - Bind Cloudflare D1 and issue per-user device/auth tokens before enabling cloud sync (mitigating the Netlify `farm.mts` `profileId` IDOR pattern).
   - Provision production keys (`DATA_GOV_API_KEY`, `GEMINI_API_KEY`, `IBJA_API_*`, `AGRO_ADMIN_JWT_SECRET`, `AGRO_ADMIN_PASSWORD`) on Cloudflare Pages.
2. **Code-Splitting `public/app.js` (`961.8 KB`) & PNG Lossy Quantization:**
   - Break legacy calculator categories in `app.js` into dynamic lazy chunks for lower parse overhead on entry-level Android phones.
3. **Full Nonce/Hash CSP Migration & Multi-Browser E2E (Firefox/WebKit + Live SW Offline):**
   - Eliminate `'unsafe-inline'` by refactoring legacy inline `onclick=` attributes, and run automated Playwright tests across Chromium, Firefox, WebKit, and live `wrangler pages dev` Service Worker cycles.
4. **P1 Rural Calculator Backlog (`MISSING_FEATURES.md`):**
   - Soil Health Card Gypsum/Lime Amendment, Triangular Heron Plot Area, and Polyhouse/Shade-Net MIDH Subsidy (pending verified Telangana SRO & horticulture circulars).
