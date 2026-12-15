# AgroCalc 3.0 — SEO & Discoverability Report (`SEO_REPORT.md`)

**Updated:** 2026-12-15  
**Canonical Origin:** `https://agrocalcc.pages.dev`  
**Generator Script:** `scripts/generate-seo-pages.js`

---

## 1. SEO Architecture Upgrades

1. **9 Indexable Telangana/India Calculator Landing Pages (`public/*.html`):**
   - `vaddi-calculator.html` (`11,479` B -> `./?tool=vaddi`)
   - `gunta-to-gajam.html` (`10,304` B -> `./?tool=dharani`)
   - `acre-to-gunta.html` (`10,150` B -> `./?tool=dharani`)
   - `paddy-calculator.html` (`10,637` B -> `./?tool=paddy`)
   - `mirchi-kaata.html` (`10,808` B -> `./?tool=mirchi`)
   - `meter-vaddi.html` (`10,536` B -> `./?tool=meter`)
   - `fertilizer-calculator.html` (`10,703` B -> `./?tool=fertilizer`)
   - `gold-calculator.html` (`10,717` B -> `./?tool=gold`)
   - `land-partition.html` (`10,864` B -> `./?tool=partition`)
2. **Sitemap & Canonical Alignment:**
   - Updated `public/sitemap.xml` (`11` URLs: `/`, `/gold-silver-rates`, and all 9 SEO pages).
   - Replaced all stale `agrocalcc.netlify.app` canonical, OG, manifest, and share links with `https://agrocalcc.pages.dev`.
   - Aligned `public/index.html` `<title>` and `<meta name="description">` to **AgroCalc 3.0** (`110` calculators) and updated cross-links (`All 110 Calculators`).
3. **Structured Data & On-Page Verification (`tests/seo-and-farm.test.js`):**
   - Every SEO page passes automated verification for unique `<title>`, unique `<meta name="description">`, exact `<link rel="canonical">`, valid `WebApplication` + `FAQPage` JSON-LD schemas, Open Graph metadata (`og:title`, `og:description`, `og:url`, `og:image`), Telugu guide (`తెలుగు వివరణ`), worked formulas/examples, internal links, and working live widget math.
4. **SPA Route & Title Synchronization:**
   - Opening tools updates `#/slug` and `<title>`; switching hubs updates `?view=weather|mandi|farm-manager|crop-disease|schemes|news` and `<title>` (`public/js/platform.js`, `extra-tools.js`).

---

## 2. Webmaster Verification, Analytics & Crawl Optimization

- **Google Search Console:** `<meta name="google-site-verification" content="K8l1tFoEDSzVoLCaQggMmtKboqv66kL2w5XTHX-DozY">` is present on `public/index.html`, `public/gold-silver-rates.html`, and all 9 SEO landing pages; `public/robots.txt` declares `Sitemap: https://agrocalcc.pages.dev/sitemap.xml`; `/api/*` emits `X-Robots-Tag: noindex, nofollow`.
- **Google Trends Keyword Optimization:** Updated `<meta name="keywords">` and `<script type="application/ld+json">` (`FAQPage` + `WebApplication`) across `index.html` and SEO pages for Telugu/Telangana queries (`vaddi calculator telugu`, `gunta to gajam calculator`, `acre to gunta telangana`, `bhu bharati land conversion`, `pmfby crop insurance`, `ibja gold rate today`).
- **Google Analytics & Microsoft Clarity (`public/js/telemetry.js`):** Added CSP allowances in `public/_headers` and an idle-deferred telemetry loader (`agro-ga-id` / `agro-clarity-id` meta tags) plus `data-clarity-mask="true"` privacy masking on My Farm Manager data tables.
- **Bing Webmaster Tools & PageSpeed Caching:** Ready for 1-click Google Search Console import in Bing Webmaster Tools (or direct `<meta name="msvalidate.01" ...>` insertion), with immutable/SWR `Cache-Control` rules across static assets and SEO HTML pages in `public/_headers`.

## 3. Post-Deploy SEO Actions

- Submit updated `https://agrocalcc.pages.dev/sitemap.xml` in Google Search Console once deployed.
- Add your actual Google Analytics `G-...` Measurement ID, Microsoft Clarity Project ID (`agro-ga-id` / `agro-clarity-id` meta tags or `telemetry.js`), and optional Bing `msvalidate.01` code (or import via Search Console).
- Preserve existing 301 redirect (`netlify.toml`) from legacy `netlify.app` to `agrocalcc.pages.dev`, or update `BASE_URL` cleanly if moving to a custom brand domain (e.g. `agrocalc.in`).
