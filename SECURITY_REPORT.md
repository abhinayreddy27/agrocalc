# AgroCalc 3.0 — Security Audit & Hardening Report (`SECURITY_REPORT.md`)

**Audit Date:** 2026-12-15  
**Scope:** Static frontend (`public/`), HTTP headers (`public/_headers`), Cloudflare Pages Functions (`functions/api/`), Netlify Functions (`netlify/functions/`), and dependency tree (`npm audit --json`).

---

## 1. Verified Security Controls (`tests/security.test.js` + `functions.test.js`)

- **Zero Dynamic Code Evaluation / Exposed Keys:** Verified `0` calls to `eval()` or `new Function()` and no exposed API keys (`AIza...`) across `public/app.js`, `public/sw.js`, and every `public/js/*.js` module.
- **Hardened HTTP Headers (`public/_headers`):**
  - `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(self), microphone=(self), geolocation=(self)`
  - Strict CSP directives: `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com`, scoped `connect-src` including `https://api.bigdatacloud.net`
- **Sanitizers & Formula Injection Protection:**
  - `safeEvaluateMath` uses shunting-yard tokenization; throws on `alert(1)`, `process.exit()`, `1/0`, malformed parentheses, and prototype-chain payloads.
  - `escapeHtml()` escapes angle brackets/quotes before HTML insertion.
  - `safeUrl()` rejects `javascript:` and `data:` schemes.
  - `csvCell()` prefixes formula triggers (`=`, `+`, `-`, `@`, `\t`, `\r`) with `'` before CSV export.
- **Error Disclosure Removal:** Removed unauthenticated `note: String(err)` traceback leak in `netlify/functions/admin.mts`.
- **Edge Timeout Guard:** `functions/api/weather.ts` enforces `AbortSignal.timeout(9000)`.
- **Local Storage Privacy:** Footer `#footer-privacy-note` explicitly discloses that calculator history & offline records remain on-device while weather/mandi/rates require internet connectivity.

---

## 2. Dependency Audit (`npm audit --json`)

- **Advisories:** `13` total (`1` critical, `6` high, `6` moderate, `0` low, `0` info).
- **Root Cause:** All `13` advisories originate inside `@netlify/functions` -> `@netlify/zip-it-and-ship-it` build/packaging dependencies (`cross-spawn`, `tar`, `extract-zip`, `toml`, `zod`, `@vercel/nft`, `archiver`, `archiver-utils`, `glob`, `minimatch`, `zip-stream`).
- **Production Impact:** Zero browser exposure (`dependencies` are unused in `public/`), and Cloudflare Pages production ignores `@netlify/functions`.

---

## 3. Unresolved Security Items (Tracked for Next Server Milestone)

1. **High — IDOR Risk in Netlify Farm Endpoint (`netlify/functions/farm.mts`):** `GET`/`POST /api/farm?profileId=...` lacks user/device ownership tokens if `NETLIFY_DB_URL` is configured. *(Currently non-exploitable in Cloudflare Pages production because `functions/api/farm.ts` does not share a DB.)* Do not connect shared DB sync without per-user token authentication.
2. **Medium — Deterministic JWT Fallback (`netlify/functions/_lib/auth.mts`):** `getSessionSecret()` falls back to `sha256('agrocalc-session:' + adminPw)` if `AGRO_ADMIN_JWT_SECRET` is unset. Always configure an explicit random 32+ char `AGRO_ADMIN_JWT_SECRET`.
3. **Medium — Inline Script/Style CSP (`'unsafe-inline'`):** `public/_headers` retains `'unsafe-inline'` for legacy inline `onclick=` handlers in `app.js`/`index.html`.
4. **Low — Unencrypted Upstream Mandi HTTP:** `http://183.82.5.184/tgmarketing/...` (Telangana Marketing govt origin lacks HTTPS); server handler parses strictly text/table fields without forwarding secrets.
