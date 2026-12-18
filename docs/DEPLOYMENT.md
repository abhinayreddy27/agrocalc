# AgroCalc 4.0 — Deployment & Rollback Guide

**Production Hosting:** Cloudflare Pages (`https://agrocalcc.pages.dev/`)  
**Development Branch:** `feat/agrocalc-4.0`

---

## 1. Pre-Deployment Verification

Run both commands locally before pushing or creating a preview/production deployment:

```powershell
npm.cmd run build
npm.cmd test
```

Ensure all build artifact checks (`scripts/verify-build.js`) and all suites in `tests/run-all.js` pass with exit code `0`.

---

## 2. Cloudflare Pages Configuration

- **Build output directory:** `public`
- **Functions directory:** `functions` (auto-detected by Cloudflare Pages: `/api/mandi`, `/api/rates`, `/api/weather`, `/api/bullion/latest`, `/api/bullion/history`, `/api/disease-guide`, `/api/feedback`, `/api/farm`, `/api/admin/*`)
- **Security Headers:** Configured in `public/_headers` (strict CSP, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, API `X-Robots-Tag: noindex, nofollow`).
- **Clean Pretty URLs:** Static HTML landing pages (`/gold-silver-rates.html`, `/vaddi-calculator.html`, `/loan-emi-calculator.html`, `/paddy-yield-calculator.html`, `/mandi-prices.html`, `/village-weather.html`, `/te/vaddi-calculator.html`, etc.) resolve automatically via Cloudflare Pages Pretty URLs (`/` prefix).

### Preview Deployment (Recommended First)

Deploy `feat/agrocalc-4.0` as a preview branch deployment via Git push or Wrangler CLI:

```powershell
npx wrangler pages deploy public --branch feat/agrocalc-4.0
```

### Production Deployment (Only After Owner Approval)

Merge `feat/agrocalc-4.0` into `main` only after reviewing the preview URL and obtaining explicit owner approval:

```powershell
git checkout main
git merge --no-ff feat/agrocalc-4.0
git push origin main
```

---

## 3. Data Migration Notes

- Existing user storage keys (`omni_history`, `agrocalc_farm_manager_v1`, `agrocalc_quick_tiles_v1`, `agrocalc_recent_tools`, `agrocalc_user_role_v1`, `omni_lang`) are **100% preserved** and forward-compatible.
- Service Worker cache was bumped from `agrocalc-v59` to `agrocalc-v60`, automatically purging stale static caches on activation while leaving IndexedDB (`AgroCalcFarmDB`) and `localStorage` untouched.

---

## 4. Rollback Procedure

1. **Cloudflare Dashboard Rollback:** Open Cloudflare Pages -> *Deployments* -> select the last known-good `main` commit (`64e96e7`) -> click **Rollback to this deployment**.
2. **Git Revert:**
   ```powershell
   git checkout main
   git reset --hard 64e96e7
   ```
   *(Or `git revert -m 1 <merge-commit-sha>` if already pushed to shared remote.)*
