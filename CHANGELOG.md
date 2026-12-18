# AgroCalc 4.0 — Changelog

## v4.0.0 (2026-12-17)

### Added
- `public/js/market-store.js`: Unified deduplicated data store (`AgroMarketStore`) for Forex, IBJA Bullion, Weather, and Mandi summaries with 4-state accessible status badges (`fresh`, `cached`, `unavailable`, `reference`).
- `public/js/features-v4.js`:
  - Versioned Backup & Restore (`.agrocalc.json`) with optional PBKDF2 + AES-GCM encryption, preview, storage stats, and duplicate-safe merge mode.
  - 6-mode Scenario Comparison modal (Loan EMI, Monthly Vaddi, Crop Profit, Gold Quote, Fertilizer Combo, Mandi Sale).
  - Accessibility Mode toggles (Larger Text, High Contrast, Large Calc Keys, Simple Farmer View, Reduced Motion).
  - Explicit opt-in Alerts toggle (zero auto-prompting on initial page load).
- Mobile Bottom Sheets (`#mobile-more-sheet`, `#mobile-markets-sheet`) and Desktop 60/40 Hero Split layout.
- Smart Mandi Net Return Comparator (transport, loading/hamali, commission % -> Net Return winner).
- New SEO landing routes (`public/loan-emi-calculator.html`, `public/paddy-yield-calculator.html`, `public/mandi-prices.html`, `public/village-weather.html`, `public/te/vaddi-calculator.html`) with `hreflang` and `sitemap.xml` entries.
- `tests/v4-qa.test.js` covering mandatory math/agri edge cases, Weather privacy, encrypted Backup/Restore roundtrip, and new SEO routes.

### Changed & Fixed
- `functions/api/mandi.ts` & `netlify/functions/mandi.mts`: Added request timeouts (`AbortSignal.timeout`) + controlled retry and removed internal Cloudflare/Netlify env instructions from public messages.
- `public/js/live-agri.js`: Added loading skeletons, **Retry** + **View MSP Reference** buttons, Village/Mandal/District Weather selector with observation timestamp persistence, and nearby Mandi net-return comparator.
- `public/app.js`: Fixed `0.1 + 0.2` float precision in `safeEvaluateMath`, added `Cannot divide by 0` error text, unit-aware `Acre -> Sq.Yd` / `Gunta -> Sq.Yd` / `Quintal -> Kg` / `GST ±` breakdown panels, fixed `"updated just now"` false cache labels, removed silent Hyderabad default weather lookup, and synced bottom-nav `Tools` / `Markets` labels.
- `public/css/tokens.css` & `public/style.css`: Applied `#087F5B` / `#064E3B` / `#ECFDF5` / `#F8FAF9` design tokens, fixed mobile `360×800` horizontal overflow and desktop right-stack bullion overflow, and ensured `safe-area-inset-bottom` clearance.
- `public/js/core.js` & `public/js/calc-shell.js`: Consolidated repeated calculator export buttons into `[Save] [Share] [Download ▼] [More ▼]`, added personalized role chips on Popular Calculators, typo tolerance & `<mark>` highlighting in Search, and improved ambiguous Ask AgroCalc handling.
- `public/js/farm-manager.js`: Added separate Labour & Machinery categories, Harvest Qtl input, Profit/Acre, Break-Even Price, Crop & Season table, and `quickSaveFromTool` integration.
- `public/sw.js` & `public/js/platform.js`: Removed eager `skipWaiting()` on install; wired compact dismissible Telugu/English SW update notification on genuine `controllerchange` updates.
