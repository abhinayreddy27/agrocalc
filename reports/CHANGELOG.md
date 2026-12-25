# AgroCalc 4.0 — Changelog

## [4.0.0-prod-upgrade] — 2026-12-25

### Fixed
- **Live Data & News Integrity:** Eliminated fabricated static `"Today's Live"` Mandi estimates, hardcoded weather alerts, and misdated `"Today, 14 Nov 2026"` articles in `public/app.js`; replaced with verified publication dates, `lastVerified` timestamps, and official portal URLs.
- **Telangana Official Reference Accuracy:** Updated `rates.config.js`, `disease-schemes.js`, and `app.js` to **Rythu Bharosa ₹12,000/acre/year** (`rythubharosa.telangana.gov.in`), **Bhu Bharati** (`bhubharati.telangana.gov.in`), and **KMS 2026-27 Statutory MSPs** (Paddy Common ₹2,441, Grade A ₹2,461, Cotton Long ₹8,667, etc.).
- **SIP Zero-Return Bug:** Fixed divide-by-zero `NaN` in `renderSipTool` when annual rate is `0%`.
- **Service Worker Cold Reload:** Prevented initial SW registration `controllerchange` event from triggering `location.reload()` in `public/js/platform.js`.
- **Accessibility & Manifest:** Added `inert` and `visibility: hidden` states to closed `#history-drawer`, added `inert` to `#legacy-tools-catalog`, removed conflicting `aria-label` overrides causing label-in-name mismatches, added `"enctype": "application/x-www-form-urlencoded"` to `manifest.json`, and raised control focus outlines & touch target sizes.

### Added & Improved
- **Asset Bundler & Lazy Loader (`scripts/build-assets.js`, `public/js/lazy-loader.js`):** Split `app.js` and `public/js/*.js` into lean core + on-demand minified bundles in `public/dist/` (`app.min.css`, `core-bundle.min.js`, `app-core.min.js`, `ui-bundle.min.js`, plus lazy chunks).
- **Complete Telugu Coverage:** Added Telugu `<label>` translations for 12 remaining calculators, `tool-vaddi` breakdown labels, `agri-tools.js` metric rows, and `extra-tools.js` result/receipt labels (`EXTRA_TE_MAP`).
- **Mandi History & Price Alerts (`public/js/live-agri.js`):** Added observed Mandi snapshot recording, SVG trend charts, stale-cache badges, and crop-wise price alerts.
- **Domain Disclaimers (`public/js/core.js`):** Added category-specific EN/TE medical, agriculture, and financial disclaimers across calculators.
- **API Hardening & Security Headers (`functions/api/*`, `netlify/functions/_lib/rate-limit.mts`, `public/_headers`):** Added exponential-backoff retries, Cloudflare `caches.default` 24 h stale-cache fallbacks, lat/lon bounds checks, MIME/payload limits, IP rate limiting (`429` + `Retry-After`), and HSTS header.
- **Automated Verification (`tests/v4-validation.test.js`):** Added comprehensive 110-tool EN/TE validation, `0%` SIP edge test, reference checks, and API security checks.
