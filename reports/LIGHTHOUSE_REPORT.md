# AgroCalc 4.0 — Measured Lighthouse Report

**Measurement Date:** 2026-12-25  
**Methodology:** Official Lighthouse CLI `v13.9.1` against a local gzip-enabled Node HTTP server serving `public/` (with deterministic `/api/*` stubs and live Google Fonts/Chrome headless engine, post-final-edit).

## 1. Final Measured Scores

| Category | Baseline (Mobile) | Final Mobile (`13.9.1`) | Final Desktop (`13.9.1`) | Target | Status |
|---|---|---|---|---|---|
| **Performance** | `74` | **`99`** | **`100`** | `95+` | **PASSED** |
| **Accessibility** | `97` | **`100`** | **`100`** | `100` | **PASSED** |
| **Best Practices** | — | **`100`** | **`100`** | `95+` | **PASSED** |
| **SEO** | `100` | **`100`** | **`100`** | `100` | **PASSED** |

## 2. Core Web Vitals Breakdown

| Metric | Baseline (Mobile) | Final Mobile | Final Desktop | Target |
|---|---|---|---|---|
| **First Contentful Paint (FCP)** | — | `1.5 s` | `0.4 s` | `< 1.8 s` |
| **Largest Contentful Paint (LCP)** | — | **`1.5 s`** | **`0.7 s`** | `< 2.5 s` |
| **Total Blocking Time (TBT)** | `910 ms` | **`120 ms`** | **`10 ms`** | `< 200 ms` |
| **Cumulative Layout Shift (CLS)** | `0.122` | **`0.004`** | **`0.003`** | `< 0.1` |
| **Speed Index (SI)** | — | `1.5 s` | `0.4 s` | — |
| **Time to Interactive (TTI)** | — | `2.7 s` | `0.7 s` | — |

## 3. Opportunity & Diagnostic Audits
- **Unused JavaScript:** `33.1 KiB` (down from `~599 KiB`).
- **Unused CSS:** `13.2 KiB`.
- **Unminified JS / CSS:** `0 KiB` (all dist assets minified via `esbuild`).
- **Third-Party Cookies / Console Errors:** `0` cookies, `0` console errors, `0` DevTools issues, `0` accessible-name mismatches (`label-content-name-mismatch` clean).

## 4. Environment Note & Live Verification Recommendation
- These runs executed against a local gzip server representing Cloudflare Pages static delivery + edge `/api/*` responses without live AdSense creatives rendered until user interaction. Re-running PageSpeed Insights against `https://agrocalcc.pages.dev/` after deployment will confirm real Cloudflare CDN TTFB and TLS HSTS scoring in production.
