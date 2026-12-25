# AgroCalc 4.0 — Cloudflare Pages Deployment Guide

**Deployment Status:** Ready for authorized deployment (**not deployed yet** per deployment authorization policy).

## 1. Hosting Architecture Preserved
- **Static Output Directory:** `public/` (serves `index.html`, `dist/*` minified assets, `manifest.json`, `sw.js`, `_headers`, `_redirects`, and 179 pre-generated SEO pages).
- **Serverless Edge Functions:** `functions/api/*.ts` (automatically compiled by Cloudflare Pages).
- **Cloudflare Pages Build Command:** `npm run build`
- **Build Output Directory:** `public`

## 2. Environment Variables & Bindings (Cloudflare Pages Dashboard)
Set these in **Workers & Pages -> agrocalcc -> Settings -> Variables and Secrets**:
- `GEMINI_API_KEY` *(Secret)*: Required for AI Crop Disease image analysis (`/api/disease-guide`).
- `DATA_GOV_API_KEY` *(Secret)*: Required for nationwide Agmarknet Mandi fallback (`/api/mandi`) beyond Telangana `tgmarketing`.
- `ADMIN_PASSWORD_HASH` / `SESSION_SECRET` *(Secrets)*: Required for `/api/admin/*` portal login and session signing.
- *(Optional)* `BULLION_API_URL` / `BULLION_API_KEY`: If using a licensed commercial IBJA bullion feed instead of automated spot-INR reference.
- *(Optional)* **D1 / Hyperdrive Binding (`DB`):** Enables optional server-side farm ledger cloud sync (`/api/farm/sync`). Local browser IndexedDB/localStorage + encrypted export work with zero DB required.

## 3. Pre-Deployment Checklist
1. Confirm Git workspace is clean and tested:
   ```bash
   npm run build
   npm run seo:audit
   npm test
   ```
2. Deploy to preview/staging first via Wrangler (only when authorized):
   ```bash
   npx wrangler pages deploy public --project-name=agrocalcc --branch=preview
   ```
3. Smoke test live endpoints after preview deploy:
   - `GET /api/health`
   - `GET /api/mandi?state=Telangana`
   - `GET /api/rates`
   - `GET /api/weather?lat=17.385&lon=78.4867`
   - Check security headers (`Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options`) and `ads.txt` on root origin.
4. Promote to production (`main`) only after preview verification passes.

## 4. Rollback Procedure
- Restore previous Git state via backup branch `backup/pre-v4-upgrade` or rollback directly to the previous immutable deployment inside **Cloudflare Pages -> Deployments**.
