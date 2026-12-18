# Copyright, Branding & Content Originality Review (`COPYRIGHT_REVIEW.md`)

**Date:** 2026-12-17  
**Repository:** `https://github.com/abhinayreddy27/agrocalc`  
**Audit Scope:** `public/`, `functions/`, `netlify/`, `scripts/`

## 1. Branding & Trade-Body Affiliation Sweep

An automated scan (`public/**/*.html`, `js`, `css`, `txt`, `xml`) and manual inspection of `functions/` and `netlify/` identified unsupported phrases (`Official IBJA`, `Verified IBJA`, `IBJA Verified Live`, `Officially Verified`, `IBJA Official Benchmark`) and outdated `916 KDM` labels.

**Changes Completed:**
- Renamed `/gold-silver-rates` `<title>` and `<h1>` to `Gold & Silver Rates Today | AgroCalc`.
- Renamed homepage sidebar navigation item (`public/index.html`) from `Gold & Silver Rates` to `Gold & Silver` (`బంగారం & వెండి`).
- Replaced `916 KDM` labels in `public/js/bullion.js`, `public/app.js`, and `scripts/generate-seo-pages.js` with `Gold 916 (22K BIS)` / `22K BIS Hallmark`.
- Added explicit **Independent Platform Disclaimers** on `/gold-silver-rates`, `/disclaimer`, `/about`, and in `/api/bullion/latest` JSON payloads clarifying that AgroCalc is not affiliated with, sponsored by, or endorsed by IBJA, RBI, NABARD, or any government body.
- Re-verified `public/` via recursive regex sweep (`DONE_SWEEP`): `0` remaining matches for `\bKDM\b`, `Official IBJA`, `Verified IBJA`, `IBJA Verified`, `Officially Verified`, or `IBJA Official`.

## 2. Visual Assets, Charts & Content Originality

- **UI Layout & Charts:** Custom-coded CSS Grid layouts (`.bullion-primary-3`, `.bullion-compare-table`, `.jewellery-2col`) using AgroCalc design tokens (`#087F5B`, `#064E3B`, `#B88719`, `#FFF7DF`, `#64748B`, `#F7F9F7`) and custom inline SVG polyline plotting (`renderHistoryChartSvg`) — no copied third-party HTML tables, proprietary charts, or third-party trade logos embedded.
- **Icons:** Inline SVG iconography (`public/js/icons.js`) authored within the repository and local app icons in `public/icons/`.
- **Guide & News Content:** Authored directly from operational checklists (`Agricultural Department / PM-KISAN / TSMIP / CCI` scheme workflows) under organizational byline `AgroCalc Editorial Team` (`/editorial-policy`), with source citations and zero scraped third-party news duplication.

## 3. Items Requiring Ongoing Owner Confirmation

- Ensure any future third-party logo or banner artwork added to `public/images/` or `public/icons/` carries explicit redistribution rights or original authorship.
- Keep `ALLOW_PUBLIC_BULLION_FALLBACK=0` unless written redistribution authorization is obtained for an upstream public webpage.
