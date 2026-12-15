# AgroCalc 3.0 — System Architecture (`ARCHITECTURE.md`)

**Target Platform:** Cloudflare Pages + Cloudflare Pages Functions (`https://agrocalcc.pages.dev/`)  
**Frontend Pattern:** Zero-runtime-dependency modular ES6 PWA (`agrocalc-v55`) + Centralized Formula Registry + Multi-Page SEO Entrypoints

---

## 1. System Topology

```text
+-------------------------------------------------------------------+
|                        Clients (Web / PWA)                        |
|  - public/index.html (110-Tool PWA + Ask AgroCalc + Farm Hub)     |
|  - public/gold-silver-rates.html (IBJA AM/PM Bullion & Jeweller)  |
|  - 9 Standalone SEO Calculator Pages (e.g. /vaddi-calculator)     |
|  - Offline Storage: localStorage + IndexedDB (AgroCalcFarmDB)     |
|  - Service Worker: public/sw.js (agrocalc-v55)                    |
+---------------------------------+---------------------------------+
                                  | HTTPS (/api/*)
                                  v
+-------------------------------------------------------------------+
|              Cloudflare Pages Edge Runtime (functions/api/)       |
|  - GET  /api/rates            (Forex + Gold/Silver/Bullion status)|
|  - GET  /api/weather          (Open-Meteo 9s timeout + Geo)       |
|  - GET  /api/mandi            (Telangana tgmarketing + data.gov)  |
|  - POST /api/disease-guide    (Gemini Vision crop diagnosis)      |
|  - GET  /api/bullion/latest   (IBJA live/cached AM/PM rates)      |
|  - GET  /api/bullion/history  (7D/1M/3M/6M/1Y historical series)  |
|  - GET/POST /api/feedback     (Validation shim; D1 pending)       |
|  - GET/POST /api/farm         (Offline-first sync shim; D1 pending)|
|  - *    /api/admin/*          (RBAC status shim; D1/JWT pending)  |
+-------------------------------------------------------------------+
```

---

## 2. Frontend Module Structure (`public/`)

| Layer | File(s) | Responsibility |
|---|---|---|
| **Design Tokens & CSS** | `css/tokens.css`, `style.css` | Cream `#F7F8F2`, Forest `#064E3B`, Emerald `#10B981`, Dark `#090F1C`, Sunlight contrast, responsive sidebar & bottom nav |
| **Registry & Policy** | `js/calculator-registry.js`, `js/rates.config.js`, `js/db.js` | Pure math helpers (`computeVaddi`, `computeLoanEmi`, `computeDharani`, `computePaddy`), `FORMULA_SPECS`, policy `asOf` metadata, IndexedDB |
| **Core & Exports** | `js/icons.js`, `js/core.js`, `js/exports.js` | SVG icons, `updateHeroToolCount()`, unified Reset/Copy/WhatsApp/PDF/Excel toolbar (`csvCell` hardened) |
| **Calculators (110 Total)** | `app.js`, `js/agri-tools.js`, `js/extra-tools.js`, `js/price-compare.js` | Interactive domain calculators + 33 declarative auto-bound calculators (`PMFBY`, `CGPA`, `EV` added in v3.0) with `NaN` guard |
| **Shell, Routing & Ask NLP** | `js/calc-shell.js`, `js/platform.js` | Collapsible desktop sidebar, EN/TE/Tanglish Ask AgroCalc engine (`parseAskQuery`), themes, font scale, `?view=` & `#/slug` history |
| **Agri & Bullion Modules** | `js/live-agri.js`, `js/disease-schemes.js`, `js/farm-manager.js`, `js/bullion.js`, `js/admin-panel.js` | Retry-enabled Weather/Mandi (`stale >6h` pill), Schemes EN/TE, Farm Ledger + Debt & Vaddi + Passbook, IBJA charts & GST bill |
| **SEO Landing Pages** | `scripts/generate-seo-pages.js` -> `public/*.html` | 9 standalone calculator HTML pages with `WebApplication` + `FAQPage` JSON-LD & deep links into full SPA |

---

## 3. Build & Dual-Host Verification

- `npm test` -> `tests/run-all.js` (executes 8 test suites in ~39 s)
- `npm run build` -> `scripts/verify-build.js` (verifies `58` required files)
- `npm run build:vite` -> `vite.config.mjs` (bundles `11` HTML entrypoints & static assets into `dist/`)
- `netlify.toml` -> redirects `/*` with `301` to `https://agrocalcc.pages.dev/:splat`; `netlify/functions/` and `netlify/database/` remain tested Postgres/JWT reference code.
