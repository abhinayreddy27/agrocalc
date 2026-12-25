# AgroCalc 4.0 — Project Audit Report

**Audit Date:** 2026-12-25  
**Repository:** `https://github.com/abhinayreddy27/agrocalc`  
**Production URL:** `https://agrocalcc.pages.dev/`  
**Hosting Architecture:** Cloudflare Pages (`public/` static SPA & 179 SEO pages + `functions/api/*` serverless edge functions)

## 1. Executive Summary
An end-to-end repository, frontend, serverless API, security, localization, SEO, PWA, and performance audit was conducted before and after implementing the AgroCalc 4.0 production-readiness upgrade. Existing functionality, emerald agriculture branding, `localStorage`/`IndexedDB` user schemas, and all **110 unique calculators** were preserved and verified.

## 2. Baseline Findings
1. **Unminified / Eager JavaScript Payload:** `public/index.html` eagerly loaded 21 unminified scripts (~1.65 MB raw, including 910 KB `public/app.js`) plus an eager AdSense `<script async>` tag in `<head>` (duplicated in `gold-silver-rates.html` and SEO pages), driving baseline Mobile Lighthouse Performance to **74**, TBT to **910 ms**, Unused JS to **~599 KiB**, and CLS to **0.122**.
2. **Stale & Misleading Live Market / News Data:** `renderFarmersNewsHub()` in `public/app.js` contained hardcoded `"Today's Live"` Mandi estimates, hardcoded weather advisories, `"Today, 14 Nov 2026"` labels on historical scheme articles, and outdated Telangana figures (**₹15,000/acre/yr** for Rythu Bharosa instead of the official **₹12,000/acre/yr** and legacy Dharani links instead of Bhu Bharati `https://bhubharati.telangana.gov.in`).
3. **Calculator Edge Cases & Telugu Gaps:** `renderSipTool` produced `NaN` when return rate was `0%` (`0 / 0`); 12 calculators rendered English-only `<label>` text in Telugu (`te`) mode; `extra-tools.js` and `agri-tools.js` had English-only result metrics/export headings in Telugu mode; health and several agriculture/finance tools lacked domain disclaimers.
4. **Accessibility & PWA Manifest Issues:** `#history-drawer` (`aria-hidden="true"`) lacked `visibility: hidden` and `inert` when closed, exposing focusable controls inside an `aria-hidden` container; `public/manifest.json` `share_target` lacked `"enctype": "application/x-www-form-urlencoded"`; several header/card buttons had `aria-label` values mismatched from visible text.
5. **Serverless API Resilience & Rate Limiting:** `/api/mandi`, `/api/rates`, and `/api/weather` lacked retry-with-backoff, edge cache staleness metadata, or strict coordinate bounds validation; `/api/disease-guide`, `/api/feedback`, and `/api/admin/*` lacked IP rate limiting.

## 3. Architecture Preserved
- **Zero-regression Client Data:** All existing keys (`omni_history`, `omni_theme`, `omni_lang`, `agrocalc_mandi_*`, `agrocalc_ibja_*`) remain backward-compatible.
- **Readable Testable Sources + Production Bundles:** Readable sources remain in `public/app.js` and `public/js/*.js` for existing JSDOM regression suites while `scripts/build-assets.js` (`esbuild`) emits code-split, minified bundles into `public/dist/`.

## 4. Remaining Limitations & Recommendations
- **Live Upstream Dependencies:** Telangana Agricultural Marketing Portal (`tgmarketing`) and `data.gov.in` require live network access and (for `data.gov.in` / IBJA licensed gold feeds / Gemini AI / Postgres DB) Cloudflare Pages environment secrets.
- **Dev Dependency Advisories:** `npm audit` reported 16 vulnerabilities in dev/legacy tooling (`jsdom`, `@netlify/functions`, `cross-spawn`), none of which execute in production browser bundles or Cloudflare Pages Functions. Removing unused legacy `@netlify/functions` in a future major cleanup is recommended once Netlify deployment compatibility is no longer needed.
