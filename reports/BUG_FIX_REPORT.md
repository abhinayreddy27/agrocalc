# AgroCalc 4.0 — Bug Fix Report

## Resolved Defects

| # | Area | Root Cause | Fix Implemented | Verification |
|---|---|---|---|---|
| 1 | `tool-sip` 0% return `NaN` | `renderSipTool` divided by `i = 0` when annual return rate was `0%` (`((1+i)^n - 1)/i`). | Added linear accumulation branch (`i === 0 ? p * n : ...`) and zero-year guard in `public/app.js`. | `tests/v4-validation.test.js` (`0%` & `0 yr` assertions pass). |
| 2 | Stale `"Today"` news & fabricated dashboard advisories | `renderFarmersNewsHub()` rendered hardcoded `"Today, 14 Nov 2026"` tags and static weather/mandi summaries. | Replaced with actual publication dates, `lastVerified: '2026-12-25'`, official `sourceName`/`sourceUrl` links, cached Mandi snapshot view, KMS 2026-27 Statutory MSP table, and explicit extension advisories in `public/app.js`. | Headless Chrome QA & `tests/v4-validation.test.js`. |
| 3 | Outdated Telangana Rythu Bharosa & Dharani references | Content cited ₹15,000/yr and Dharani portal. | Updated `rates.config.js`, `disease-schemes.js`, and `app.js` to **₹12,000/acre/yr** (`₹6,000` Vanakalam + `₹6,000` Yasangi, `rythubharosa.telangana.gov.in`) and **Bhu Bharati** (`bhubharati.telangana.gov.in`). | `tests/v4-validation.test.js` & news view QA. |
| 4 | Cold-start Service Worker self-reload loop | `platform.js` triggered `location.reload()` on first `controllerchange` event during initial registration. | Guarded reload with `const hadControllerAtBoot = Boolean(navigator.serviceWorker.controller)` so reloads only fire on active-worker upgrades. | Verified in Lighthouse Mobile/Desktop (0 redirects/reloads). |
| 5 | Closed drawer exposing focusable buttons to screen readers | `.history-drawer` translated off-screen with `transform: translateX(105%)` without `visibility: hidden` or `inert`. | Added `inert` attribute in `index.html`, toggled `drawer.inert` in `app.js`/`calc-shell.js`, and added `visibility: hidden` / `visibility: visible` in `public/style.css`. | Chrome CDP QA & Lighthouse Accessibility `100`. |
| 6 | Duplicate eager AdSense loading | Static `<script async src="...adsbygoogle.js">` in `<head>` duplicated deferred `telemetry.js` loader. | Removed eager `<script>` tags from `index.html`, `gold-silver-rates.html`, and `generate-seo-pages.js`; loaded via `lazy-loader.js` on user interaction. | Verified in Lighthouse Mobile & Desktop (`100` Best Practices). |
| 7 | PWA Manifest warning | `manifest.json` `share_target` omitted `enctype`. | Added `"enctype": "application/x-www-form-urlencoded"` in `public/manifest.json`. | JSON schema & PWA manifest verification. |
| 8 | Standalone bullion page boot timing | Deferring `renderHomepageBullionCard()` after `DOMContentLoaded` broke `tests/bullion.test.js` timing; guarding initial SW/rate fetches resolved cold-load contention without delaying `bullion.js` mount. | Kept immediate `boot()` in `public/js/bullion.js`. | `tests/bullion.test.js` passed all 6 sections. |

## Remaining Known Issues / Limitations
- None blocking production release in tested paths; upstream government API availability (`tgmarketing`, Open-Meteo, `data.gov.in`) depends on live internet connectivity and external portal uptime.
