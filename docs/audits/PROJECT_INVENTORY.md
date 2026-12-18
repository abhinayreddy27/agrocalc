# AgroCalc 3.0 — Complete Project Inventory (`PROJECT_INVENTORY.md`)

**Generated:** 2026-12-15  
**Repository:** `https://github.com/abhinayreddy27/agrocalc`  
**Production Target:** `https://agrocalcc.pages.dev/` (Cloudflare Pages + Pages Functions; `netlify.toml` redirects `/*` with 301 to `agrocalcc.pages.dev`)  
**Workspace Backup:** `agrocalc_backup_pre_v3.zip` (stored outside repo in artifact scratch storage; `git` CLI unavailable on host)

---

## 1. Calculator Inventory (`110` Unique Calculators Across `8` Categories)

Discovered across `public/index.html`, `public/app.js`, `public/js/agri-tools.js`, `public/js/price-compare.js`, and `public/js/extra-tools.js` (`33` declarative tools, including 3 new P0/P1 additions in v3.0):

- **Agriculture & Rural (`farm` — 25 tools):** `tool-fertilizer`, `tool-spray`, `tool-paddy`, `tool-kata`, `tool-mirchi`, `tool-cotton`, `tool-borewell`, `tool-drip`, `tool-livestock`, `tool-tractor`, `tool-dairy`, `tool-cattle-feed`, `tool-agri-loan` (KCC), `tool-rythu-bharosa`, `tool-cold-storage`, `tool-rainwater`, `tool-crop-calendar`, `tool-compost-pit`, `tool-seed-rate`, `tool-irrigation`, `tool-crop-profit`, `tool-plant-population`, `tool-machinery-labour`, `tool-kusum-pump`, `tool-pmfby-insurance` *(New P0)*
- **Land Measurement (`land` — 6 tools):** `tool-dharani` (Bhu Bharati / Dharani), `tool-plot`, `tool-layout`, `tool-survey`, `tool-leveling`, `tool-land-partition`
- **Money, Loans & Tax (`money` — 33 tools):** `tool-vaddi`, `tool-meter-vaddi`, `tool-price-compare`, `tool-gold-loan`, `tool-chit`, `tool-post-office`, `tool-ssy`, `tool-loan`, `tool-flat-loan`, `tool-mudra`, `tool-car-loan`, `tool-fd`, `tool-bank-rd`, `tool-salary`, `tool-grocery`, `tool-ppf`, `tool-epf`, `tool-nps`, `tool-lumpsum`, `tool-stepup-sip`, `tool-swp`, `tool-hra`, `tool-gratuity`, `tool-break-even`, `tool-loan-compare`, `tool-ppf-nps`, `tool-sip`, `tool-margin`, `tool-work`, `tool-currency`, `tool-roi`, `tool-compound`, `tool-cagr`
- **Gold, Silver & GST (`gold` — 6 tools):** `tool-gold`, `tool-gold-exchange`, `tool-gold-chit`, `tool-gst`, `tool-income-tax`, `tool-sgb-gold`
- **Home, Power & Construction (`home` — 15 tools):** `tool-house-tax`, `tool-house`, `tool-concrete`, `tool-fencing`, `tool-power`, `tool-solar`, `tool-appliances`, `tool-water-bill`, `tool-water`, `tool-tiles`, `tool-paint`, `tool-plaster`, `tool-rebar`, `tool-inverter`, `tool-ac-ton`
- **Unit & Everyday Converters (`conv` — 17 tools):** `tool-multi-buy`, `tool-words`, `tool-discount`, `tool-percentage`, `tool-converter`, `tool-fuel`, `tool-restaurant`, `tool-speed`, `tool-time-diff`, `tool-date-calc`, `tool-fuel-economy`, `tool-storage`, `tool-temp`, `tool-volume`, `tool-weight`, `tool-group-split`, `tool-ev-vs-petrol` *(New P1)*
- **Math & Science (`sci` — 6 tools):** `tool-calc`, `tool-stats`, `tool-geom`, `tool-fraction-ratio`, `tool-number-base`, `tool-cgpa-marks` *(New P0)*
- **Health (`health` — 2 tools):** `tool-bmi`, `tool-calorie`

**Region Group Counts:** `all: 4`, `telangana: 31`, `india: 49`, `intl: 26`.

---

## 2. Pages, Routes & Entrypoints (`11` HTML Files)

- `/` (`public/index.html`) — Main 110-tool PWA shell, Ask AgroCalc, Live Agri views (`?view=weather|mandi|farm-manager|crop-disease|schemes|news`), deep tool routing (`?tool=...` & `#/slug`)
- `/gold-silver-rates` (`public/gold-silver-rates.html`) — Dedicated IBJA AM/PM bullion page, trend SVG chart, GST jewellery calculator
- **9 SEO Calculator Landing Pages (`scripts/generate-seo-pages.js` -> `public/*.html`):** `vaddi-calculator.html`, `gunta-to-gajam.html`, `acre-to-gunta.html`, `paddy-calculator.html`, `mirchi-kaata.html`, `meter-vaddi.html`, `fertilizer-calculator.html`, `gold-calculator.html`, `land-partition.html`
- **Metadata & Asset Files:** `public/manifest.json`, `public/sw.js` (`agrocalc-v55`), `public/robots.txt`, `public/sitemap.xml` (`11` URLs), `public/_headers`, `public/_redirects`, `public/.well-known/assetlinks.json`

---

## 3. Client Architecture (`public/`)

| Component / Module | File Path | Purpose |
|---|---|---|
| Design Tokens & Styles | `public/css/tokens.css`, `public/style.css` | Cream `#F7F8F2` / Forest `#064E3B` / Dark `#090F1C` tokens, 4 themes, 7 color swatches |
| Formula Registry | `public/js/calculator-registry.js` | Centralized formulas, units, sources, valid ranges, pure compute helpers |
| Policy Benchmarks | `public/js/rates.config.js` | KCC, MSP, land unit constants, small savings & rate sources/asOf dates |
| Core & Exports | `public/js/core.js`, `public/js/exports.js`, `public/js/db.js`, `public/js/icons.js` | Tool enhancement bar (Reset/Copy/WhatsApp/PDF/Excel), IndexedDB, SVG sprites |
| Calculators | `public/app.js`, `public/js/agri-tools.js`, `public/js/extra-tools.js`, `public/js/price-compare.js` | Interactive domain calculators + 33 declarative tools |
| Navigation & Ask AI | `public/js/calc-shell.js`, `public/js/platform.js` | Collapsible desktop sidebar, mobile bottom nav, EN/TE/Tanglish Ask AgroCalc, `?view=` sync |
| Agri Platform Views | `public/js/live-agri.js`, `public/js/farm-manager.js`, `public/js/disease-schemes.js`, `public/js/admin-panel.js`, `public/js/bullion.js` | Weather, Mandi, Farm Ledger + Debt & Vaddi + Land Passbook, Disease AI, Schemes, IBJA Bullion, Admin |

---

## 4. APIs, Database, Auth & Dependencies

- **Cloudflare Pages Functions (`functions/api/` — 9 handlers):** `rates.ts`, `weather.ts`, `mandi.ts`, `disease-guide.ts`, `feedback.ts`, `farm.ts`, `admin/[[path]].ts`, `bullion/latest.ts`, `bullion/history.ts`.
- **Legacy Netlify Functions (`netlify/functions/` — 10 endpoints + `_lib/{auth,db,http,ibja}.mts`):** Full Postgres (`@netlify/database`, migrations in `netlify/database/migrations/*.sql`) and HMAC session cookie parity (`auth.mts`).
- **Storage Mechanisms:** Client-first `localStorage` (`omni_lang`, `agrocalc_theme_mode`, `omni_color_theme`, `agrocalc_farm_manager_v1`, `agrocalc_weather_cache_v2`, `agrocalc_mandi_cache_v1:*`, `agrocalc_favorites_v1`, `agrocalc_recent_v1`) + `IndexedDB` (`AgroCalcFarmDB` store `state`).
- **Translations:** `164` `I18N.en` keys & `164` `I18N.te` keys (`0` missing keys across `153` `data-i18n` DOM bindings).
- **npm Packages (`package.json`):** Runtime dependencies `@netlify/database ^1.0.0`, `@netlify/functions ^3.0.0` (Netlify build/adapter only; zero frontend npm dependencies); devDependencies `esbuild ^0.28.2`, `jsdom ^26.0.0`, `vite ^8.4.1`.
- **Test Suites (`tests/` — 8 suites):** `test_new_tools.js`, `formulas.test.js`, `regression-71.js`, `functions.test.js`, `bullion.test.js`, `edge-cases.test.js`, `security.test.js`, `seo-and-farm.test.js` orchestrated by `tests/run-all.js` + `.github/workflows/ci.yml`.
