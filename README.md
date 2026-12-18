# AgroCalc — Bilingual Kisan, Finance & Universal Calculator Platform

**Production URL:** `https://agrocalcc.pages.dev/`  
**Repository:** `https://github.com/abhinayreddy27/agrocalc`  
**Tagline:** *Every Calculation. Every Farmer. Every Day.* • *రైతు లెక్కలు ఇక చాలా సులభం.*

AgroCalc is an offline-capable bilingual (**English / తెలుగు**) Progressive Web App featuring **110 calculators** across 8 categories, **Ask AgroCalc** (EN / Telugu / Tanglish query parser), a live **Gold & Silver** rates and Jewellery GST estimator (`/gold-silver-rates`), **Weather & Markets** integration, **Farmers News & Government Schemes**, **My Farm Manager** (`localStorage` + `IndexedDB` + AES-GCM backup/restore), and **179 generated static SEO pages** (`173` canonical URLs in `sitemap.xml`).

---

## Repository Structure

```text
agrocalc/
├── .github/workflows/       # GitHub Actions CI (build, SEO audit & 9 Node test suites)
├── docs/                    # Architecture, API, Deployment, SEO & Design docs
│   └── audits/              # QA, Security, Calculation, Bullion & SEO audit reports
├── functions/api/           # Cloudflare Pages TypeScript backend handlers
├── netlify/functions/       # Optional Netlify Functions compatibility handlers
├── public/                  # Deployable Cloudflare Pages static root + client JS/CSS
│   ├── calculators/         # Category directory SEO pages
│   ├── news/                # News articles & RSS feed
│   └── te/                  # Telugu translated SEO landing pages
├── scripts/                 # SEO page generator, build verifier, SEO auditor & local server
└── tests/                   # 9 automated unit, formula, security, SEO & regression suites
```

---

## Development & Verification

```bash
# Install dependencies
npm ci

# Generate static SEO pages, sitemap.xml, rss.xml & verify build integrity + SEO audit
npm run build

# Run all 9 automated test suites
npm test

# Run Vite production bundle check
npm run build:vite
```

### Cloudflare Pages Deployment

```bash
npm run build && npm test && npx wrangler pages deploy public --project-name agrocalcc
```

---

## Documentation & Audit Index

### Guides (`docs/`)
- [ARCHITECTURE.md](docs/ARCHITECTURE.md) — Frontend modules, Cloudflare Pages Functions & build flow
- [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — Market, Bullion, Weather, Mandi & Farm API contracts
- [DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Colors, typography (`Inter` / `Noto Sans Telugu`) & card tokens
- [DEPLOYMENT_GUIDE.md](docs/DEPLOYMENT_GUIDE.md) — Production deploy & rollback runbook
- [ENVIRONMENT_SETUP.md](docs/ENVIRONMENT_SETUP.md) — Secrets & optional Cloudflare D1/KV bindings
- [GOOGLE_SEARCH_SETUP.md](docs/GOOGLE_SEARCH_SETUP.md) & [SEARCH_CONSOLE_SETUP.md](docs/SEARCH_CONSOLE_SETUP.md) — Indexing & Search Console setup
- [ROADMAP.md](docs/ROADMAP.md) — Completed phases & upcoming items

### Audit & QA Reports (`docs/audits/`)
- [FINAL_QA_REPORT.md](docs/audits/FINAL_QA_REPORT.md) — Latest 110-calculator browser matrix & 8-viewport QA
- [CALCULATION_VALIDATION.md](docs/audits/CALCULATION_VALIDATION.md) — Formula derivations, sources & test vectors
- [SECURITY_REPORT.md](docs/audits/SECURITY_REPORT.md) — CSP headers, math sandboxing & XSS/CSV checks
- [SEO_AUDIT_REPORT.md](docs/audits/SEO_AUDIT_REPORT.md) — Internal link, canonical & structured data audit
- [GOLD_AUDIT.md](docs/audits/GOLD_AUDIT.md) — Bullion provenance & Jewellery GST calculation review
- [CHANGELOG.md](CHANGELOG.md) — Version history summary
