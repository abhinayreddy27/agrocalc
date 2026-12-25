# AgroCalc 4.0 — Measured Lighthouse Report

**Measurement Date:** 2026-12-25  
**Methodology:** Official Lighthouse CLI `v13.9.1` run both locally (gzipped `public/`) and directly against live production **https://agrocalcc.pages.dev/** (Cloudflare Pages CDN + HTTP/2 + HSTS).

## 1. Final Measured Scores

| Category | Baseline (Mobile) | Live Production Mobile (`agrocalcc.pages.dev`) | Local Mobile (`13.9.1`) | Local Desktop (`13.9.1`) | Target | Status |
|---|---|---|---|---|---|---|
| **Performance** | `74` | **`98`** | **`99`** | **`100`** | `95+` | **PASSED** |
| **Accessibility** | `97` | **`100`** | **`100`** | **`100`** | `100` | **PASSED** |
| **Best Practices** | — | **`100`** | **`100`** | **`100`** | `95+` | **PASSED** |
| **SEO** | `100` | **`100`** | **`100`** | **`100`** | `100` | **PASSED** |

## 2. Core Web Vitals Breakdown

| Metric | Baseline (Mobile) | Live Production Mobile | Local Mobile | Local Desktop | Target |
|---|---|---|---|---|---|
| **First Contentful Paint (FCP)** | — | `1.8 s` | `1.5 s` | `0.4 s` | `< 1.8 s` |
| **Largest Contentful Paint (LCP)** | — | **`1.8 s`** | **`1.5 s`** | **`0.7 s`** | `< 2.5 s` |
| **Total Blocking Time (TBT)** | `910 ms` | **`120 ms`** | **`120 ms`** | **`10 ms`** | `< 200 ms` |
| **Cumulative Layout Shift (CLS)** | `0.122` | **`0`** | **`0.004`** | **`0.003`** | `< 0.1` |
| **Speed Index (SI)** | — | — | `1.5 s` | `0.4 s` | — |
| **Time to Interactive (TTI)** | — | — | `2.7 s` | `0.7 s` | — |

## 3. Opportunity & Diagnostic Audits
- **Unused JavaScript:** `33.7 KiB` on live production (down from `~599 KiB`).
- **Unused CSS:** `13.2 KiB`.
- **Unminified JS / CSS:** `0 KiB` (all `public/dist/` assets minified via `esbuild`).
- **Third-Party Cookies / Console Errors:** `0` cookies, `0` console errors, `0` DevTools issues, `0` accessible-name mismatches (`label-content-name-mismatch` clean).

## 4. Note on Optional Agentic-Browsing Check
- Lighthouse `13.9.1` also runs an experimental `agentic-browsing` category (`50` on live production because `/llms.txt` and ARD discovery manifests were not requested by the specification). Core Web Vitals and all four production categories (`Performance 98`, `Accessibility 100`, `Best Practices 100`, `SEO 100`) exceed every target.
