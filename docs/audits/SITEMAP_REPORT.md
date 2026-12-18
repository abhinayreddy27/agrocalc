# XML Sitemap & Robots Report (`SITEMAP_REPORT.md`)

**Sitemap File:** `public/sitemap.xml`  
**Robots File:** `public/robots.txt`  
**RSS Feed:** `public/news/rss.xml`  
**Generator:** `scripts/generate-seo-pages.js` (auto-regenerated on every `npm run build`)

## 1. Sitemap Composition (`173` Canonical URLs)

- **Homepage (`/`):** 1 (`priority 1.0`)
- **Gold & Silver Rates (`/gold-silver-rates`):** 1 (`priority 0.9`)
- **Calculators Master Directory (`/calculators`):** 1 (`priority 0.95`)
- **Canonical Category Directory Hubs (`/calculators/agriculture`, `/calculators/land`, `/calculators/finance`, `/calculators/gold`, `/calculators/construction`, `/calculators/everyday`, `/calculators/health`, `/calculators/scientific`):** 8 (`priority 0.9`)
- **Canonical Calculator Pages (110 registry tools + companion regional landing slugs):** Included once per canonical slug (`priority 0.8–0.9`)
- **Bilingual Telugu Calculator Pages (`/te/*`):** 28 (`priority 0.85`)
- **Pillar Guides (`telangana-farmer-schemes-guide`, `telangana-land-measurement-guide`):** 2 (`priority 0.85`)
- **Trust & Transparency Pages (`/about`, `/contact`, `/privacy-policy`, `/terms`, `/disclaimer`, `/editorial-policy`, `/data-sources`, `/calculation-methodology`, `/corrections`):** 9 (`priority 0.7`)
- **News Hub, Categories & Articles (`/news`, 4 `/news/category/*`, 6 `/news/*`):** 11 (`priority 0.75–0.85`)

## 2. Explicit Exclusions Verified

- `/api/*` and `/admin*` (also disallowed in `public/robots.txt` and tagged `X-Robots-Tag: noindex, nofollow` in `public/_headers`).
- Private client-only My Farm passbook/debt ledgers and local Calculation History.
- Legacy category alias files (`farm-calculators.html`, `land-calculators.html`, etc.) remain on disk for backwards bookmark compatibility with `<link rel="canonical">` consolidated to `/calculators/<category>` and excluded from `public/sitemap.xml` so duplicate URLs are not indexed.
- `scripts/seo-audit.js` confirmed `0` duplicate URLs, `0` non-matching origin entries, and `0` missing disk files across all 173 entries.

## 3. Custom Domain Readiness

Running `SITE_ORIGIN=https://yourdomain.example npm run build` updates `public/sitemap.xml`, `public/robots.txt`, `public/news/rss.xml`, canonical links, JSON-LD URLs, Open Graph URLs, and `hreflang` URLs automatically from `scripts/seo-registry.js`.
