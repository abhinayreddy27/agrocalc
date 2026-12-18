# AgroCalc 3.0 — Deployment, CI/CD & Rollback Guide (`DEPLOYMENT_GUIDE.md`)

**Primary Production Host:** Cloudflare Pages (`https://agrocalcc.pages.dev/`)  
**Legacy Host Redirect:** Netlify (`netlify.toml` issues HTTP `301` redirect `/* -> https://agrocalcc.pages.dev/:splat`)

---

## 1. Pre-Deployment Verification Checklist

Run and confirm exit code `0` locally (or via `.github/workflows/ci.yml` on `main` / `dev` / `feat/*`):

```bash
npm ci
npm test           # Runs all 8 Jest/Node/JSDOM/esbuild verification suites
npm run build      # Verifies all 58 required frontend, SEO, DB & function artifacts
npm run build:vite # Verifies Vite multi-page HTML/CSS build output (clean dist/ if needed)
```

Note on `.gitignore`: `dist/`, `node_modules/`, `.netlify/`, and `.env*` are ignored from version control.

---

## 2. Cloudflare Pages Configuration

- **Static Build Output Directory:** `public` (or Vite `dist` if deploying Vite output; all HTML, `_headers`, `_redirects`, `sw.js`, `manifest.json`, `robots.txt`, `sitemap.xml`, `css/`, `js/`, `icons/` live in `public/`)
- **Pages Functions Directory:** `functions/api/` (Cloudflare automatically compiles TypeScript endpoints under `/api/*`)
- **Required Production Environment Variables (Cloudflare Dashboard -> Settings -> Environment Variables):**
  - `DATA_GOV_API_KEY` — Agmarknet / non-Telangana mandi API
  - `GEMINI_API_KEY` — `/api/disease-guide` plant diagnosis
  - `IBJA_API_URL`, `IBJA_API_KEY` *(optional private IBJA feed; public IBJA website parser active in `functions/api/bullion/latest.ts`)*
  - `AGRO_ADMIN_PASSWORD`, `AGRO_ADMIN_JWT_SECRET` *(32+ random chars)*
- **Webmaster & Analytics Keys (Client Config in `public/index.html`, `gold-silver-rates.html`, `scripts/generate-seo-pages.js`):**
  - Google Search Console (`google-site-verification` already set on all 11 HTML pages)
  - Bing Webmaster Tools: either click **Import from Google Search Console** inside Bing Webmaster Tools, or add `<meta name="msvalidate.01" content="YOUR_BING_CODE">`
  - Google Analytics 4 (`agro-ga-id` meta tag or `telemetry.js` `gaMeasurementId: "G-..."`)
  - Microsoft Clarity (`agro-clarity-id` meta tag or `telemetry.js` `clarityProjectId: "..."`)
- **Optional Cloudflare D1 Binding (`env.DB`):** Required in future when upgrading `/api/farm`, `/api/feedback`, and `/api/admin/*` from offline-graceful edge shims to shared cloud storage.

---

## 3. Preview Deployment & Controlled Rollout

1. **Create Git Branch (on a host with `git` installed):**
   ```bash
   git checkout -b release/agrocalc-3.0
   git status
   ```
2. **Preview First (Never push directly to production without approval):**
   ```bash
   npx wrangler pages dev public
   # Or deploy a Cloudflare Pages Preview branch via GitHub Pull Request -> Pages Preview URL
   ```
3. **Verify Preview Live Endpoints:** Check `/`, `/gold-silver-rates`, `/vaddi-calculator`, `/api/rates`, `/api/weather?q=Suryapet`, `/api/bullion/latest`, and DevTools Service Worker update (`agrocalc-v55`).
4. **Promote to Production:** Merge PR into `main` only after owner sign-off and passing CI (`AgroCalc CI`).

---

## 4. Rollback Procedures

- **Instant Cloudflare Rollback (Recommended, < 10 seconds):**
  Open **Cloudflare Dashboard -> Workers & Pages -> `agrocalcc` -> Deployments**, locate the prior healthy production deployment, and click **Manage deployment -> Rollback to this deployment**.
- **Git / Backup Restore Rollback:**
  Revert the merge commit on `main` (`git revert -m 1 <merge_sha>`) or restore workspace snapshot from `agrocalc_backup_pre_v3.zip`.
- **Service Worker Client Recovery:** When reverting frontend assets, bump `CACHE_NAME` in `public/sw.js` (e.g. `agrocalc-v56`) so returning PWA clients evict stale caches cleanly on `activate`.
