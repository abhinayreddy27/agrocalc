# AgroCalc 4.0 — Feature Report

## Preserved & Upgraded Platform Capabilities

### 1. Core Calculation Platform
- **All 110 Calculators Preserved:** Home Normal/Scientific dual-mode calculator + 110 specialized Telangana, Indian, Construction, Health, Finance, Date/Time, Unit, and Everyday calculators.
- **Ask AgroCalc NLP Search:** Supports English, Telugu (`తెలుగు`), and Tanglish natural-language queries (e.g., `"50000 2 vaddi 8 months"`, `"1 acre lo enni guntalu"`, `"25 bags 40 kg paddy total"`).
- **Exports & Persistence:** History drawer (`omni_history`), Favorites, Quick Compare, PDF receipt export, Excel `.xls` download, WhatsApp share, and AES-GCM encrypted/JSON Farm & App Backup/Restore.

### 2. Agriculture Features Upgraded (`live-agri.js`, `farm-manager.js`, `disease-schemes.js`, `rates.config.js`)
- **Village Weather & Rain Advisories:** Live Open-Meteo coordinates + reverse-geocoding for Telangana mandals/villages, rainfall probability, spraying/harvesting guidance, and explicit offline/error indicators.
- **Telangana Live Mandi & Price History Charts:** Dual upstream lookup (`tgmarketing` 5-day lookback + `data.gov.in` Agmarknet fallback), real observed price snapshot logging (`agrocalc_mandi_history_v1`), SVG price trend visualization, Crop-Wise Market Price Alerts (`agrocalc_mandi_alerts_v1`), and side-by-side Statutory **KMS 2026-27 MSP** reference comparison.
- **My Farm Manager:** Crop cycle logs, fertilizer & irrigation records, farm income/expense ledger, Vaddi debt ledger, Bhu Bharati Land Passbook, and farm profitability summaries backed by `localStorage` + optional DB sync (`/api/farm/sync`).
- **Government Schemes & Bhu Bharati Alignment:** Verified Rythu Bharosa (`₹12,000/acre/year`, `rythubharosa.telangana.gov.in`), Fine Paddy Bonus (`+₹500/qtl`), **Bhu Bharati** (`bhubharati.telangana.gov.in`), PM-KISAN, PMFBY, PM-KUSUM, and TSMIP drip eligibility checks.
- **Crop Symptom Guide vs. AI Differentiation:** Clear separation between verified extension reference symptom guides and probabilistic Gemini Vision AI diagnosis (`/api/disease-guide`) with mandatory KVK/AEO verification notices.

## Remaining Limitations
- Mandi historical price charts populate strictly from real observed API snapshots stored in the browser (`agrocalc_mandi_history_v1`); no synthetic historical series are fabricated when first opened.
- Optional cloud farm sync requires attaching Cloudflare D1/Hyperdrive (`DB` binding) or `NETLIFY_DATABASE_URL`.
