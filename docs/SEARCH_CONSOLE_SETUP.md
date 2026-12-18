# Search Engine & Analytics Verification Setup (`SEARCH_CONSOLE_SETUP.md`)

**Production Origin:** `https://agrocalcc.pages.dev`  
**Google Verification Meta Location:** Preserved `<meta name="google-site-verification" content="K8l1tFoEDSzVoLCaQggMmtKboqv66kL2w5XTHX-DozY">` injected cleanly by `scripts/generate-seo-pages.js` (`VERIFY_TOKEN`) and in `public/index.html` & `public/gold-silver-rates.html`.

> **Important Note:** AgroCalc does not hardcode placeholder analytics IDs or unverified third-party tracking scripts. All telemetry tags (`agro-ga-id`, `agro-clarity-id`) remain empty until configured with real measurement IDs.

## 1. Google Search Console

1. **Ownership Verification:** The `<meta name="google-site-verification" ...>` tag is already present across `public/index.html` and every generated static page. If issuing a new property or custom domain via `SITE_ORIGIN`, update `VERIFY_TOKEN` in `scripts/generate-seo-pages.js` and re-run `npm run build`.
2. **Submit Sitemap:** In Search Console -> **Sitemaps**, submit:
   - `https://agrocalcc.pages.dev/sitemap.xml` (contains 173 canonical public URLs; excludes `/api/*` and `/admin`).
   - Optionally submit `https://agrocalcc.pages.dev/news/rss.xml` alongside HTML sitemaps.
3. **URL Inspection & Indexing Requests:** After approving production deploy, inspect priority pages (`/`, `/calculators`, `/gold-silver-rates`, `/calculators/agriculture`, `/vaddi-calculator`, `/te/vaddi-calculator`, `/acre-to-gunta`) in URL Inspection and verify rendered HTML + coverage status.
4. **Monitor Indexing Reports:** Check **Pages -> Why pages aren't indexed** for any Cloudflare edge 5xx, soft 404, or parameter crawl noise (`/?tool=...` vs canonical clean `/slug` URLs).

## 2. Bing Webmaster Tools

1. Either import verified property directly from Google Search Console inside Bing Webmaster Tools, OR insert your real Bing code in `public/index.html` (`<meta name="msvalidate.01" content="YOUR_BING_CODE">`) and in `scripts/generate-seo-pages.js` (`renderHead`).
2. Submit `https://agrocalcc.pages.dev/sitemap.xml`.

## 3. Cloudflare Web Analytics & Telemetry

- **Recommended Privacy-Safe Option (Cloudflare Web Analytics):** Enable directly in Cloudflare Pages Dashboard -> **Web Analytics** -> Automatic setup (zero cookie banner needed, does not duplicate `telemetry.js`).
- **Optional GA4 / Microsoft Clarity (`public/js/telemetry.js`):**
  - Activates **only** if a valid non-empty measurement ID is set in `<meta name="agro-ga-id" content="G-XXXXXXXXXX">` or `<meta name="agro-clarity-id" content="...">`.
  - Loads deferred after `window.load` / `requestIdleCallback` so FCP/LCP remain unaffected, anonymizes IP, and strips sensitive query inputs (`allow_google_signals: false`). Do not enable both Cloudflare automatic RUM and redundant third-party trackers simultaneously if minimizing third-party script weight.

## 4. Google PageSpeed Insights

After production deployment, test representative URLs (`https://agrocalcc.pages.dev/`, `/calculators`, `/vaddi-calculator`, `/gold-silver-rates`) in `https://pagespeed.web.dev/` across Mobile & Desktop to verify live CrUX/Lighthouse scores (avoid claiming Lighthouse numbers prior to measuring live deployed origin).
