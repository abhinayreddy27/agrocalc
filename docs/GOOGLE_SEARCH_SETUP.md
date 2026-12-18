# Google Search Console Setup & Indexing Guide — AgroCalc

This guide explains how to verify ownership, submit your auto-generated XML sitemap, inspect URLs, request indexing, and monitor Search Console health for **https://agrocalcc.pages.dev/**.

---

## 1. Prerequisites Before Submitting to Google
1. Ensure your latest build (`npm run build`) has been deployed to **Cloudflare Pages** (`https://agrocalcc.pages.dev/`).
2. Confirm these live endpoints return **HTTP 200** in an incognito browser:
   - `https://agrocalcc.pages.dev/robots.txt`
   - `https://agrocalcc.pages.dev/sitemap.xml`
   - `https://agrocalcc.pages.dev/vaddi-calculator`
   - `https://agrocalcc.pages.dev/te/vaddi-calculator`
3. Confirm `/api/*` and `/admin*` return `X-Robots-Tag: noindex, nofollow` (configured in `public/_headers` and `public/robots.txt`).

---

## 2. Ownership Verification (HTML Meta Tag)

AgroCalc supports **URL-prefix property verification** via the `<meta name="google-site-verification" ...>` tag.

- **Current verification slot locations:**
  1. Homepage: `public/index.html` (`<meta name="google-site-verification" content="...">` inside `<head>`)
  2. Generated SEO pages generator: `scripts/generate-seo-pages.js` (`const VERIFY_TOKEN = '...'` near line 12, rendered in `renderHead()`)
  3. Stand-alone benchmark page: `public/gold-silver-rates.html`

> **Existing tag in repo:** `K8l1tFoEDSzVoLCaQggMmtKboqv66kL2w5XTHX-DozY` is already present from prior setup. **If you are verifying with a different Google account or property**, copy the exact verification token string from Google Search Console → **HTML tag** method, replace it in:
> - `public/index.html`
> - `public/gold-silver-rates.html`
> - `scripts/generate-seo-pages.js` (`VERIFY_TOKEN`)
> Then run `npm run build` so all 150 generated pages update consistently before deploying.

### Steps in Google Search Console:
1. Open [Google Search Console](https://search.google.com/search-console).
2. Click **Add Property** → Choose **URL prefix** → Enter `https://agrocalcc.pages.dev/` (include `https://` and trailing `/`).
3. Choose **Verification method → HTML tag**.
4. Confirm your deployed HTML `<head>` contains your matching `google-site-verification` meta tag, then click **Verify**.
   *(Tip: If you add a custom apex domain later, e.g. `agrocalc.in`, use the **Domain** verification method via Cloudflare DNS TXT record instead.)*

---

## 3. Submit Your XML Sitemap

1. In Google Search Console left sidebar, open **Indexing → Sitemaps**.
2. Under **Add a new sitemap**, enter:
   `sitemap.xml`
   *(Full URL: `https://agrocalcc.pages.dev/sitemap.xml`)*
3. Click **Submit**.
4. Check status becomes **Success** and verify the discovered URL count matches `public/sitemap.xml` (**152 URLs** as of the current build).
5. `public/sitemap.xml` is automatically regenerated during every `npm run build` (`node scripts/generate-seo-pages.js && node scripts/verify-build.js`), so re-deploying updates `<lastmod>` cleanly.

---

## 4. URL Inspection & Request Indexing (Priority URLs)

Wait a few hours after deployment, then inspect and manually request indexing for your highest-priority landing pages first (Google enforces a daily quota for manual indexing requests, so start with core hubs & top Telugu/rural searches):

1. Open **URL Inspection** in the top search bar of Google Search Console.
2. Test & click **Request Indexing** for these priority routes:
   - `https://agrocalcc.pages.dev/` (Homepage)
   - `https://agrocalcc.pages.dev/vaddi-calculator`
   - `https://agrocalcc.pages.dev/te/vaddi-calculator`
   - `https://agrocalcc.pages.dev/acre-to-gunta`
   - `https://agrocalcc.pages.dev/gunta-to-gajam`
   - `https://agrocalcc.pages.dev/paddy-calculator`
   - `https://agrocalcc.pages.dev/cotton-price-calculator`
   - `https://agrocalcc.pages.dev/loan-emi-calculator`
   - `https://agrocalcc.pages.dev/gold-silver-rates`
   - `https://agrocalcc.pages.dev/fertilizer-calculator`
   - `https://agrocalcc.pages.dev/farm-calculators` (Category hub linking all farm tools)
   - `https://agrocalcc.pages.dev/land-calculators` (Category hub linking all land tools)
3. Click **Test Live URL → View Tested Page → Screenshot / HTML** inside URL Inspection to confirm Googlebot sees:
   - Clean HTTP 200 (no redirect loop)
   - Single `<h1>`, full calculator card, Formula box, Worked Example, Telugu Guide, and FAQs in rendered HTML
   - Declared canonical equal to Google-selected canonical

---

## 5. Check Indexing Errors & Enhancements

Check Google Search Console weekly after deployment:

1. **Indexing → Pages (`Why pages aren't indexed`):**
   - Look out for `Crawled - currently not indexed`, `Duplicate without user-selected canonical`, or `Soft 404`.
   - Every static SEO route (`/<slug>`) contains unique `<title>`, `<meta name="description">`, `<h1>`, worked example, Telugu summary, and FAQs specifically designed to avoid thin-content / soft-404 flags.
2. **Experience → Core Web Vitals & Mobile Usability:**
   - Check Mobile & Desktop URLs stay in **Good** (`LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`).
3. **Enhancements → Breadcrumbs & FAQ:**
   - Validate JSON-LD structured data parsing via Search Console Enhancements or [Rich Results Test](https://search.google.com/test/rich-results).
4. **Search Results → Performance:**
   - Filter by Country = **India** and Page = `/te/` to monitor Telugu rural search growth (`వడ్డీ కాలిక్యులేటర్`, `vaddi calculator`, `gunta to gajam`, `acre to gunta`, `paddy calculator`).

---

## 6. Optional: Fast Bing / DuckDuckGo Indexing
1. Open [Bing Webmaster Tools](https://www.bing.com/webmasters/).
2. Sign in and click **Import directly from Google Search Console** once GSC is verified — this automatically submits `sitemap.xml` to Bing and DuckDuckGo.
