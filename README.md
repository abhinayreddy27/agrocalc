# AgroCalc 3.0 — Bilingual Kisan, Finance & Universal Calculator Platform

**Production URL:** `https://agrocalcc.pages.dev/`  
**Repository:** `https://github.com/abhinayreddy27/agrocalc`  
**Tagline:** *Every Calculation. Every Farmer. Every Day.* • *రైతు లెక్కలు ఇక చాలా సులభం.*

AgroCalc 3.0 is an offline-capable bilingual (**English / తెలుగు**) Progressive Web App featuring **110 verified calculators**, **Ask AgroCalc** (EN / Telugu / Tanglish query engine), a dedicated **IBJA Gold & Silver** benchmark tracker (`/gold-silver-rates`), **Farmers News & Government Schemes Hub**, **My Farm Manager** (Expense Ledger, Debt & Vaddi APR tracker, Bhu Bharati/Dharani Land Passbook, and Crop Calendar), and **9 standalone SEO landing pages**.

---

## Key Capabilities

- **110 Calculators Across 8 Categories:** Telangana agriculture & Bhu Bharati/Dharani land converters, Village & Meter Vaddi, Paddy/Cotton/Mirchi Kaata, NPK Fertilizer & Spray Pumps (with dosage/PPE safety warnings), KCC & **PMFBY Crop Insurance**, **CGPA/Marks**, **EV vs Petrol**, EMI/SIP/FD/RD/Chit Funds, GST, Construction, and Unit Converters.
- **Centralized Formula Engine ([calculator-registry.js](./public/js/calculator-registry.js)):** Separates core math and metadata (`source`, `asOf`, `validRange`, `assumptions`) from UI rendering.
- **Ask AgroCalc Smart Assistant ([calc-shell.js](./public/js/calc-shell.js)):** Understands natural-language queries with Indian notation (e.g., `"50000 ki 2 rupees vaddi 8 months"`, `"1 acre lo enni guntalu"`, `"25 bags 40 kg paddy total"`, `"2 lakhs loan 12 percent 3 years EMI"`), with zero-voice text fallback.
- **Offline-First My Farm Manager ([farm-manager.js](./public/js/farm-manager.js)):** Stores farmer profiles, ledger, Debt & Vaddi APR, Land Passbook surveys, logs, and reminders in `localStorage` + `IndexedDB` (`AgroCalcFarmDB`) with JSON/CSV/PDF/Excel exports.
- **Cloudflare Pages Architecture ([functions/api/](./functions/api/)):** TypeScript edge handlers for `/api/rates`, `/api/weather`, `/api/mandi`, `/api/disease-guide`, `/api/bullion/latest`, `/api/bullion/history`, `/api/feedback`, `/api/farm`, and `/api/admin/*`.

---

## Quick Start & Verification

```bash
# Install dependencies
npm ci

# Run all 8 automated test suites (math, formulas, 110-tool EN/TE regression, APIs, IBJA, edge cases, security, SEO/Farm/Ask)
npm test

# Verify all 58 build & deploy artifacts
npm run build

# Build Vite multi-page output to dist/
npm run build:vite

# Regenerate the 9 SEO landing pages & 11-URL sitemap.xml
node scripts/generate-seo-pages.js
```

---

## Engineering & Audit Documentation (16 Deliverables)

1. [PROJECT_INVENTORY.md](./PROJECT_INVENTORY.md) — Complete file, calculator, route, API, i18n & storage inventory
2. [FUNCTIONALITY_AUDIT.md](./FUNCTIONALITY_AUDIT.md) — Component & interactive control verification matrix
3. [CALCULATION_VALIDATION.md](./CALCULATION_VALIDATION.md) — Formulas, units, references, ranges, assumptions & edge tests
4. [MISSING_FEATURES.md](./MISSING_FEATURES.md) — P0–P3 rural domain gap analysis & duplicate check
5. [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) — Color tokens (`#064E3B`, `#10B981`, `#F7F8F2`, `#090F1C`), typography & layouts
6. [ARCHITECTURE.md](./ARCHITECTURE.md) — Client modules, Cloudflare edge topology & build flow
7. [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — Endpoints, retries, caching, stale warnings & `.env.example` vars
8. [SECURITY_REPORT.md](./SECURITY_REPORT.md) — CSP headers, input sandboxing, `npm audit` & server security gaps
9. [ACCESSIBILITY_REPORT.md](./ACCESSIBILITY_REPORT.md) — WCAG 2.2 AA controls & Telugu localization parity
10. [PERFORMANCE_REPORT.md](./PERFORMANCE_REPORT.md) — Measured Chrome CDP before/after metrics & icon optimization
11. [SEO_REPORT.md](./SEO_REPORT.md) — 9 landing pages, `sitemap.xml`, JSON-LD schemas & canonical alignment
12. [TEST_REPORT.md](./TEST_REPORT.md) — Automated suites, Chrome 10-viewport sweep & coverage limits
13. [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Cloudflare Pages configuration, CI/CD & rollback runbook
14. [CHANGELOG.md](./CHANGELOG.md) — Summary of v3.0 additions & fixes
15. [ROADMAP.md](./ROADMAP.md) — Phase completion status & v3.1+ engineering backlog
16. [README.md](./README.md) — Project overview & developer guide
