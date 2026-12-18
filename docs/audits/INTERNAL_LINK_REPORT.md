# Internal Link & Crawl Graph Report (`INTERNAL_LINK_REPORT.md`)

**Tool:** `scripts/seo-audit.js` (DOM `<a href>` BFS crawler starting from `/`)  
**Origin:** `https://agrocalcc.pages.dev`

## 1. Site Information Architecture & Hierarchy

1. **Homepage (`/`):**
   - Header / Sidebar / Footer directly link (`<a href="...">`) to `/gold-silver-rates`, `/calculators`, all **8** category pages (`/calculators/agriculture`, `/calculators/land`, `/calculators/finance`, `/calculators/gold`, `/calculators/construction`, `/calculators/everyday`, `/calculators/health`, `/calculators/scientific`), `/news`, **71** visible dashboard calculator cards, Pillar Guides, and **9** Trust pages.
2. **Master Directory (`/calculators`):**
   - Lists every calculator grouped into its primary category (`Farm & Crops`, `Land & Property`, `Money & Loans`, `Gold & Silver`, `Home & Construction`, `Everyday & Conversions`, `Health`, `Math & Science`) plus regional companion tools (`paddy-yield-calculator`, `acre-to-gunta`, `gunta-to-gajam`, `mandi-prices`, `village-weather`).
3. **Category Hubs (`/calculators/<category>`):**
   - Canonical category hubs link every calculator in that category plus cross-links to sibling `/calculators/*` hubs and Guides. Legacy category slugs (`farm-calculators`, etc.) remain on disk with `<link rel="canonical">` consolidated to `/calculators/<category>` so older bookmarks resolve without splitting search equity.
4. **Individual Calculator Pages & Telugu `/te/*` Pages:**
   - Include breadcrumb trails (`Home › Calculators › Category › Tool`), 4–6 related calculator links, language switcher links (`/te/<slug>` ↔ `/<slug>`), and header links to `/` & `/gold-silver-rates`.
5. **News & Trust Silos (`/news`, `/about`, etc.):**
   - `/news` cross-links all 4 `/news/category/*` archives, all 6 permanent articles, `/news/rss.xml`, and related calculators; Trust pages cross-link all 9 policy/methodology documents.

## 2. BFS Reachability & Orphan Check

- **Seed Node:** `/` (`public/index.html`)
- **Total Canonical Sitemap Pages:** `173`
- **Reachable via Static `<a href>` Crawl:** `175` (includes companion `/calculators/*` & `/te/*` hops)
- **Orphan Pages Detected:** `0` (`orphans: []`)
- **Hidden Link Check:** Zero `display:none` SEO footer stuffing blocks used for directory links; navigation is exposed cleanly through `<nav class="footer-seo-nav">` and dedicated visible directory/category pages.
