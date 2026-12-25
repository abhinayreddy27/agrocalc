# AgroCalc 4.0 — Live Data, News & Gov Schemes Integrity Report

## Highest-Priority Data Fixes Implemented

### 1. Eliminated Fabricated Data & Misleading `"Today"` Labels (`public/app.js`)
- Removed hardcoded `"Today's Live"` static Mandi values and hardcoded static `weatherAlerts` cards from `renderFarmersNewsHub()`.
- Fixed historical scheme and MSP news articles mislabeled `"Today, 14 Nov 2026"` -> replaced with true publication dates, `lastVerified: '2026-12-25'`, `sourceName`, clickable official `sourceUrl` links, and `[ARCHIVED]` status indicators on historical seasonal notices.
- Replaced weather/mandi cards inside Farmers News Hub with live cached snapshot readouts (showing `unavailable`/`offline` when no snapshot exists), **KMS 2026-27 Statutory MSP** table, and general agronomic safety reminders (distinct from live alerts).

### 2. Telangana Live Mandi Integration & Price Alerts (`functions/api/mandi.ts`, `public/js/live-agri.js`)
- Added `fetchWithRetry()` (8.5 s timeout, exponential backoff retries) to `/api/mandi`.
- Preserved dual-provider resilience for Telangana: tries `tgmarketing` (`http://183.82.5.184/tgmarketing/DailyArrivalsnPrices.aspx`) across a **5-day IST lookback**, falling back to official `data.gov.in` Agmarknet resource `9ef84268-d588-465a-a308-a864a43d0070` when configured (`DATA_GOV_API_KEY`).
- Added Cloudflare Edge Cache (`caches.default`) 24-hour fallback explicitly tagged `status: "cached", cached: true, fallbackUsed: true` with `sourceUrl` — never silently labeled as live.
- Added browser-side real observed Mandi snapshot history (`agrocalc_mandi_history_v1`), SVG trend chart rendering from actual fetched prices only, stale-cache warnings (>24 h), and **Crop-Wise Market Price Alerts** (`agrocalc_mandi_alerts_v1`).

### 3. Official Telangana Schemes, MSP & Land Records Verification (`rates.config.js`, `disease-schemes.js`, `app.js`)
- **Rythu Bharosa:** Updated benefit from incorrect ₹15,000 to verified **₹12,000/acre/year** (`₹6,000` Vanakalam + `₹6,000` Yasangi) and official portal `https://rythubharosa.telangana.gov.in`.
- **Telangana Land Records:** Updated Dharani references to **Bhu Bharati** (`https://bhubharati.telangana.gov.in`).
- **KMS 2026-27 Statutory MSPs:** Updated `rates.config.js` & UI reference tables: Paddy Common **₹2,441/qtl**, Paddy Grade A **₹2,461/qtl** (+₹500 Telangana fine-paddy bonus), Cotton Medium **₹8,267/qtl**, Cotton Long **₹8,667/qtl**, Tur/Arhar **₹8,450/qtl**, Maize **₹2,410/qtl**, Soybean **₹5,708/qtl**.

### 4. Forex, Bullion & Weather (`functions/api/rates.ts`, `functions/api/weather.ts`)
- Added retry logic & edge-cache fallback in `/api/rates`; `/api/bullion/latest` reports explicit `unconfigured` / `spot_indicative` / `verified` provenance rather than fabricating IBJA PM/AM sessions.
- Validated coordinate ranges strictly in `/api/weather` (`|lat| <= 90`, `|lon| <= 180`).

### 5. Verified Agri Guidance vs. AI Advisory (`disease-schemes.js`, `functions/api/disease-guide.ts`)
- Added explicit UI banner distinguishing static reference guides (ICAR / PJTAU / KVK bulletins) from AI photo analysis, and labeled Gemini Vision outputs strictly as probabilistic AI suggestions requiring AEO/KVK confirmation before chemical purchase.

## Remaining External Dependencies
- Non-Telangana live Mandi queries require setting `DATA_GOV_API_KEY` in Cloudflare Pages secrets.
- Authoritative IBJA bullion endpoints (beyond free commercial spot reference) require configuring a licensed bullion provider key/URL in Cloudflare environment variables.
