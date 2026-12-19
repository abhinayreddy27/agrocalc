# AgroCalc — Bilingual Agricultural, Financial & Utility Super App

[![AgroCalc CI](https://github.com/abhinayreddy27/agrocalc/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/abhinayreddy27/agrocalc/actions/workflows/ci.yml)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=abhinayreddy27_agrocalc2&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=abhinayreddy27_agrocalc2)
[![Live App](https://img.shields.io/badge/Live-agrocalcc.pages.dev-087F5B?style=flat)](https://agrocalcc.pages.dev/)
[![Languages](https://img.shields.io/badge/Languages-English%20%7C%20%E0%B0%A4%E0%B1%86%E0%B0%B2%E0%B1%81%E0%B0%97%E0%B1%81-064E3B?style=flat)](https://agrocalcc.pages.dev/te/vaddi-calculator)
[![Cloudflare Pages](https://img.shields.io/badge/Deployed%20on-Cloudflare%20Pages-F38020?style=flat)](https://agrocalcc.pages.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Live Production:** https://agrocalcc.pages.dev/  
**Tagline:** *Every Calculation. Every Farmer. Every Day.* • *రైతు లెక్కలు ఇక చాలా సులభం.*

AgroCalc is an offline-capable, bilingual (**English & తెలుగు**) Progressive Web Application built for Indian farmers, rural households, and small businesses (with regional depth for Telangana & Andhra Pradesh). It pairs **110 verified calculators** across 8 categories with offline farm record management, live commodity/bullion/weather feeds, and **179 statically generated SEO pages**.

---

## Highlights & Engineering Scope

- **110 Interactive Calculators Across 8 Categories:** Agriculture & Yield, Bhu Bharati / Dharani Land Units, Money & Village Vaddi Loans, Gold & Silver Jewellery GST, Construction, Everyday Conversions, Health, and Math/Scientific tools.
- **Centralized Formula Engine ([calculator-registry.js](public/js/calculator-registry.js)):** Separates deterministic calculation formulas, valid input bounds, metadata, and assumptions from UI rendering.
- **Ask AgroCalc NLP Query Parser ([calc-shell.js](public/js/calc-shell.js)):** Understands English, Telugu, and Tanglish queries with Indian currency & land units (e.g., `"50000 ki 2 rupees vaddi 8 months"`, `"1 acre lo enni guntalu"`, `"25 bags 40 kg paddy total"`).
- **Live Markets, Weather & Gold Tracker ([market-store.js](public/js/market-store.js), [bullion.js](public/js/bullion.js)):** Synchronized market store with mutually exclusive data provenance (`Fresh`, `Cached`, `Indicative`, `Manual`, `Unavailable`), international spot INR fallback, and an offline-ready Jewellery GST Estimator (`/gold-silver-rates`).
- **Offline-First PWA & My Farm Manager ([sw.js](public/sw.js), [farm-manager.js](public/js/farm-manager.js), [features-v4.js](public/js/features-v4.js)):** Stores calculation history, Land Passbook surveys, and Debt/Vaddi ledgers in `localStorage` + `IndexedDB` (`AgroCalcFarmDB`) with PDF/CSV exports and **AES-GCM encrypted local backup/restore**.
- **Serverless Edge APIs ([functions/api/](functions/api/)):** Cloudflare Pages Functions TypeScript endpoints for `/api/rates`, `/api/bullion/latest`, `/api/bullion/history`, `/api/mandi`, `/api/weather`, `/api/disease-guide`, `/api/farm`, `/api/feedback`, and `/api/admin/*`.
- **Technical SEO & Multilingual Crawling ([scripts/](scripts/)):** Automated build generates **179 static HTML pages** (including **28 Telugu `/te/` pages**, category directories, trust/policy pages, news articles, RSS feed, and a **173-URL** validated `sitemap.xml` with `0` orphan pages).
- **Security & Testing:** Zero `eval()`/`new Function()`, sandboxed arithmetic parser, strict CSP ([public/_headers](public/_headers)), verified by **9 automated test suites** and headless Chromium testing (`320x568` to `1920x1080`).

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | Vanilla ES6+ JavaScript, Semantic HTML5, Design Tokens CSS (`Inter` + `Noto Sans Telugu`), PWA Service Worker |
| **Backend / Edge** | Cloudflare Pages Functions (TypeScript), optional Netlify Functions compatibility |
| **Storage & Security** | IndexedDB, `localStorage`, Web Crypto API (AES-GCM), Strict Content-Security-Policy |
| **SEO & Build** | Node.js static generator (`179` pages), JSON-LD Schema, XML Sitemap + RSS, Vite build |
| **Testing & CI/CD** | Node assert + JSDOM (`9` suites), Chromium DevTools Protocol QA, GitHub Actions, Wrangler CLI |

---

## Repository Structure

```text
agrocalc/
├── .github/workflows/       # GitHub Actions CI (npm test, npm run build, npm run build:vite)
├── docs/                    # Architecture, API, Deployment, SEO & Design docs
│   └── audits/              # QA, Security, Calculation Accuracy, Bullion & SEO audit reports
├── functions/api/           # Cloudflare Pages TypeScript edge endpoints
├── netlify/functions/       # Optional Netlify Functions compatibility handlers
├── public/                  # Production web root deployed to Cloudflare Pages
│   ├── calculators/         # 8 category hub SEO pages
│   ├── css/                 # Centralized design tokens
│   ├── js/                  # Modular calculator engine, shell, market store & PWA modules
│   ├── news/                # Farmer advisories & RSS feed
│   └── te/                  # 28 Telugu landing pages with hreflang symmetry
├── scripts/                 # Static SEO generator, sitemap/link auditor & local dev server
└── tests/                   # 9 automated test suites (math, formulas, 110-tool EN/TE, API, security, SEO)
```

---

## Local Development & Verification

```bash
# Install dependencies
npm ci

# Generate 179 static SEO pages, sitemap.xml, rss.xml & run SEO/artifact audit
npm run build

# Run all 9 automated test suites
npm test

# Verify Vite production bundle
npm run build:vite

# Deploy to Cloudflare Pages
npx wrangler pages deploy public --project-name agrocalcc --branch main
```

---

## Documentation & Audit Reports

- **Guides ([docs/](docs/)):** [Architecture](docs/ARCHITECTURE.md) • [API Reference](docs/API_DOCUMENTATION.md) • [Design System](docs/DESIGN_SYSTEM.md) • [Deployment Guide](docs/DEPLOYMENT_GUIDE.md) • [Search Console Setup](docs/GOOGLE_SEARCH_SETUP.md) • [Roadmap](docs/ROADMAP.md)
- **Reports ([docs/audits/](docs/audits/)):** [Final QA Report](docs/audits/FINAL_QA_REPORT.md) • [Calculation Validation](docs/audits/CALCULATION_VALIDATION.md) • [Security Report](docs/audits/SECURITY_REPORT.md) • [SEO Audit](docs/audits/SEO_AUDIT_REPORT.md) • [Gold Module Audit](docs/audits/GOLD_AUDIT.md)
- **Release Notes:** [CHANGELOG.md](CHANGELOG.md)

---

## License

Licensed under the [MIT License](LICENSE).
