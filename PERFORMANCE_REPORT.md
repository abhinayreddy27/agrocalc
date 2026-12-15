# AgroCalc 3.0 — Performance Measurement & Optimization Report (`PERFORMANCE_REPORT.md`)

**Measurement Date:** 2026-12-15  
**Measurement Method:** Real Headless Google Chrome (`chrome.exe --headless=new` via Chrome DevTools Protocol over local `http://127.0.0.1` loopback at `1280×800`, 1× DPR) + filesystem byte measurements + Vite 8.4.1 build metrics. No simulated/synthetic Lighthouse scores are claimed.

---

## 1. Before vs After Chrome CDP Measurements (`/` Homepage)

| Metric | Before v3.0 Upgrade | After v3.0 Upgrade | Delta |
|---|---|---|---|
| **DOM Interactive** | `21 ms` | `20 ms` | `-1 ms` (`-4.8%`) |
| **First Paint (`first-paint`)** | `360 ms` | `332 ms` | **`-28 ms` (`-7.8%`)** |
| **First Contentful Paint (`first-contentful-paint`)** | `360 ms` | `332 ms` | **`-28 ms` (`-7.8%`)** |
| **DOMContentLoaded** | `368 ms` | `329 ms` | **`-39 ms` (`-10.6%`)** |
| **Page Load (`loadEventEnd`)** | `447 ms` | `402 ms` | **`-45 ms` (`-10.1%`)** |
| **Resources Loaded** | `34` | `35` *(+ `calculator-registry.js`)* | `+1` |
| **Total Decoded Payload (`decodedBodySize`)** | `2,170 KB` | **`1,661 KB`** | **`-509 KB` (`-23.5%`)** |
| **Console / Runtime Exceptions** | *Not tracked pre-fix* | **`0` (`runtimeErrors: []`)** | Clean |

---

## 2. Specific Optimizations Applied

1. **Image & Icon Right-Sizing (Eliminated Duplicate 512px Files):**
   - Before: All 5 PNG icons (`public/favicon.png`, `public/icons/favicon.png`, `public/icons/icon-192.png`, `public/icons/icon-512.png`, `public/icons/logo.png`) were identical `512×512` `199,059`-byte copies (`995,295` bytes total).
   - After:
     - `public/favicon.png` (`64×64`): **`6,931` bytes** (`-96.5%`)
     - `public/icons/favicon.png` (`64×64`): **`6,931` bytes** (`-96.5%`)
     - `public/icons/logo-sm.png` (`96×96`, used in topbar/sidebar with explicit `width="32" height="32"`): **`11,872` bytes** (`-94.0%` vs `logo.png`)
     - `public/icons/icon-192.png` (`192×192`, matching `manifest.json`): **`29,307` bytes** (`-85.3%`)
2. **Typography & Stylesheet Loading Cleanup:**
   - Removed unused `Inter` family download from Google Fonts request across `index.html`, `gold-silver-rates.html`, and SEO landing pages; loads only `Plus Jakarta Sans` & `Noto Sans Telugu` asynchronously (`media="print" onload="this.media='all'"`).
   - Removed full-page CSS radial background gradient attachment on `body`.
3. **Vite Production Bundle Output (`npm run build:vite`):**
   - Built in **`155 ms`** (`vite` bundler):
     - `dist/index.html`: `87.88 kB` (`gzip: 17.93 kB`)
     - `dist/assets/style-UfC_R1wl.css`: `73.15 kB` (`gzip: 12.75 kB`)
     - `dist/vaddi-calculator.html` & SEO pages: `10.16 kB`–`11.48 kB` (`gzip: 3.32–3.68 kB`)
     - `dist/gold-silver-rates.html`: `5.11 kB` (`gzip: 1.87 kB`)

---

## 3. Remaining Performance Bottlenecks & Next Targets

- **`public/app.js` Monolith (`961,776` bytes uncompressed):** Currently served with `<script defer>` and relies on Cloudflare edge Brotli/Gzip compression. Splitting rarely opened categories into on-demand dynamic `import()` ES modules will further reduce initial parse/compile time on low-end Android devices.
- **`public/icons/icon-512.png` & `public/icons/logo.png` (`199,059` bytes each):** Retained at `512×512` (`any` + `maskable` manifest entries); running `pngquant`/`optipng` can reduce these offline manifest assets without changing dimensions.
- **Production Field CWV / Lighthouse:** Because local benchmarks measured `http://127.0.0.1` loopback latency, real-world LCP/INP on Indian 3G/4G networks should be monitored via Google Search Console CrUX after deployment.
