# AgroCalc 4.0 — Complete Audit Report

**Audit Target:** AgroCalc 3.0 -> AgroCalc 4.0 (`https://agrocalcc.pages.dev/`)  
**Audit Date:** 2026-12-17  
**Branch:** `feat/agrocalc-4.0` (from `main` `64e96e7`)

---

## P0 — Critical Issues Confirmed & Fixed

| Area | Issue Found in Existing Codebase | File(s) Affected | Resolution Implemented |
| :--- | :--- | :--- | :--- |
| **Mandi API & Public Errors** | Returned developer setup message (`"Add DATA_GOV_API_KEY in Cloudflare..."`) in JSON responses and UI banner. | `functions/api/mandi.ts`, `netlify/functions/mandi.mts`, `public/js/live-agri.js` | Replaced with farmer-friendly public messages, added `AbortSignal.timeout` + 1 controlled retry, loading skeletons, explicit **Retry** button, **View MSP Reference** toggle, and clear Live vs Reference table separation. |
| **Duplicate & Out-of-Sync Rate Fetches** | `app.js` and `bullion.js` fetched `/api/bullion/latest` independently and used separate `localStorage` keys; homepage cards could diverge. | `public/js/market-store.js`, `public/app.js`, `public/js/bullion.js`, `public/gold-silver-rates.html` | Created unified `AgroMarketStore` deduplicating in-flight requests and syncing verified IBJA Gold/Silver, Forex, Weather, and Mandi data across Homepage cards, Calculators, and `/gold-silver-rates`. |
| **Inaccurate "Updated Just Now" Timestamps** | `syncCurrencyMarketCards` fell back to `Date.now()` for cached/MSP items and rendered `"updated just now"` falsely on MSP/cached rows. | `public/app.js`, `public/js/market-store.js` | Preserved original server `fetchedAt`, `publishedAt`, and `observedAt` timestamps; added 4-state accessible badges (**Green Fresh**, **Orange Cached/Delayed**, **Red Unavailable**, **Blue Reference**). |
| **Silent Default Location for Weather** | `syncCurrencyMarketCards` defaulted `weatherCity` to `'Hyderabad'` even when no location was selected by the user. | `public/app.js`, `public/js/market-store.js`, `public/js/live-agri.js` | Enforced permission-only GPS and explicit Village/Mandal/District selection (`agrocalc_weather_location_v1`); shows `"Select Village"` reference prompt when unconfigured. |
| **Mobile Horizontal Overflow & Clipping (360×800)** | Header `<input>` lacked `min-width: 0` inside single-row nowrap flex header, clipping the calculator keypad's 4th column and bottom nav off-screen on 360px mobile. | `public/style.css`, `public/index.html` | Redesigned 2-row Mobile Header + strict `min-width: 0; max-width: 100%; overflow-x: clip;` rules + compact responsive `.calc-widget` sizing and `safe-area-inset-bottom` clearance. |
| **Main Calculator Precision & Errors** | `0.1 + 0.2` returned IEEE-754 drift `0.30000000000000004`; divide-by-zero showed generic `'Error'`; agro shortcuts (`ACRE`, `GUNTA`, `QNT`) inserted unexplained bare numbers like `4840`. | `public/app.js` | Normalized float output in `safeEvaluateMath` (`0.1 + 0.2 === 0.3`), added explicit `'Cannot divide by 0'` UI message, and made shortcuts unit-aware with full breakdowns (`4,840 Sq.Yd`, `40 Guntas`, `43,560 Sq.Ft`, `100 Cents`) + Copy/Share/More actions. |

---

## P1 — High-Priority Improvements Implemented

- **Design System Overhaul:** Applied AgroCalc 4.0 palette tokens (`#087F5B`, `#064E3B`, `#ECFDF5`, `#F8FAF9`, `#FFFFFF`, `#172B23`, `#52665D`, `#E2E8E4`, `#B45309`, `#B91C1C`, `#2563EB`) in `public/css/tokens.css`.
- **Navigation Simplification:** Grouped Desktop Sidebar into `WORKSPACE`, `FARMING`, `FINANCE`, `PERSONAL`; simplified Mobile Bottom Nav to 5 items (`Home`, `Tools`, `Markets`, `My Farm`, `More`) backed by native bottom sheets (`#mobile-more-sheet`, `#mobile-markets-sheet`); removed duplicate header platform pill bar clutter.
- **Desktop Layout Balance:** Configured 60/40 Row 1 Desktop split (`Calculator` left, `Live Weather/Mandi/Gold + IBJA Rates` right) and resolved 3-column bullion card horizontal overflow inside `.home-right-stack`.
- **Consolidated Result Bar:** Merged redundant Copy/WhatsApp/PDF/Excel/PNG/Print/Reset/Report buttons into `[Save] [Share] [Download ▼] [More ▼]`, including optional `[Save to My Farm]` on farm/crop/interest calculators.
- **Telugu Localization & Typography:** Synchronized `#lbl-nav-tools` / `#lbl-nav-rates` across `app.js` & `platform.js`, translated SW update prompts (`ఇప్పుడే నవీకరించండి`), and improved `17px` Telugu base body scaling.
- **Backup & Restore:** Added versioned `.agrocalc.json` export/import with optional WebCrypto PBKDF2 + AES-GCM encryption, storage usage readout, last backup timestamp, schema validation, preview, and merge/skip-duplicate conflict handling (`public/js/features-v4.js`).
- **Accessibility Mode:** Added Large Text, High Contrast, Large Calc Keys, Simple Farmer View, and Reduced Motion toggles persisted locally.

---

## P2 & P3 — Platform, PWA & SEO Enhancements

- **Personalized Home Roles:** Added `Farmer`, `Finance & Business`, `Everyday`, and `All Tools` filter pills above Popular Calculators.
- **Smart Mandi Net Return Comparator:** Added nearby market comparison inside Mandi view accounting for transport, hamali loading charges, and commission %.
- **My Farm Upgrade:** Separated Labour vs Machinery expense tracking, added Harvest Qtl input, Profit/Acre, Break-Even Price/Qtl, Crop & Season performance table, and 1-click calculator save integration.
- **PWA Service Worker Update Flow:** Removed automatic `skipWaiting()` during SW `install` so updates only prompt via a compact, dismissible toast when a real new waiting worker is installed.
- **SEO Routes:** Added `/loan-emi-calculator`, `/paddy-yield-calculator`, `/mandi-prices`, `/village-weather`, and `/te/vaddi-calculator` with `hreflang`, breadcrumbs, JSON-LD, and `sitemap.xml` registration.
- **Scenario Comparisons & Opt-in Alerts:** Added 6-mode Scenario Comparison modal (Loan EMI, Vaddi, Crop Profit, Gold Quote, Fertilizer, Market Sale) and explicit click-only notification opt-in (never requesting permissions on load).

---

## Remaining Limitations & Configuration Notes

- **External Paid/Keyed APIs:** All-India (non-Telangana) Agmarknet live lots require `DATA_GOV_API_KEY`; live Gemini leaf diagnosis requires `GEMINI_API_KEY`; DB-backed admin news publishing requires `AGRO_ADMIN_PASSWORD` and database binding. Without those keys, UI degrades safely to official reference benchmarks or unavailable states without exposing developer instructions or fake prices.
- **Telangana Marketing Portal (`tgmarketing`):** Upstream govt portal is HTTP-only (`183.82.5.184`) and occasionally blocks cloud edge IPs; `/api/mandi` now retries cleanly with timeouts and surfaces MSP Reference fallback when blocked.
