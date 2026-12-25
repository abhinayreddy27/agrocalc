# AgroCalc 4.0 — Security & Privacy Report

## Security Review & Hardening Implemented

### 1. API Keys, Secrets & Server-Side Protection
- Verified zero exposed API keys, Gemini secrets, database URLs, or admin credentials inside `public/` client JS/HTML (`tests/security.test.js`).
- Audited serverless endpoints in `functions/api/`:
  - `admin/[[path]].ts`: Timing-safe HMAC token checks, HTTP-only session cookie attributes, and IP rate limiting via `checkRateLimit`.
  - `disease-guide.ts`: Enforces MIME type allowlist (`image/jpeg`, `image/png`, `image/webp`), max image payload cap (6 MB), text length bounds, and IP rate limiting returning HTTP `429` + `Retry-After`.
  - `feedback.ts`: Strict field validation, HTML/control-character sanitization, and IP rate limiting (`429` + `Retry-After`).
  - `weather.ts`: Validates `lat` (`[-90, 90]`) and `lon` (`[-180, 180]`) strictly before upstream requests; avoids storing or transmitting raw GPS locations without user trigger.
  - `rate-limit.mts`: Shared sliding-window in-memory IP rate limiter (`netlify/functions/_lib/rate-limit.mts`) reused across Cloudflare/Netlify handlers.

### 2. XSS, Injection & Client Safety
- Preserved sandboxed `safeEvaluateMath()` parser (`tests/security.test.js`: 0 `eval()` / `new Function()` usage in `public/`).
- Verified `escapeHtml()`, `safeUrl()` (blocks `javascript:` and `data:text/html`), and CSV formula-injection neutralization (`csvCell()`) across calculation history and exports.
- Confirmed encrypted backup/restore roundtrip (`AES-GCM` WebCrypto PBKDF2 key derivation in `features-v4.js`) and localStorage isolation.

### 3. HTTP Security Headers (`public/_headers`)
- Confirmed & strengthened headers for Cloudflare Pages:
  - `Strict-Transport-Security: max-age=31536000; includeSubDomains; preload` (added in v4.0)
  - `X-Frame-Options: SAMEORIGIN`
  - `X-Content-Type-Options: nosniff`
  - `Referrer-Policy: strict-origin-when-cross-origin`
  - `Permissions-Policy: camera=(self), microphone=(self), geolocation=(self)`
  - Strict `Content-Security-Policy` (`object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, scoped third-party allowlists for Google Fonts, Open-Meteo, AdSense, GA4, and Clarity).
  - `/api/*` and `/admin*` return `X-Robots-Tag: noindex, nofollow`.

### 4. Privacy & Third-Party Cookies
- Deferred `telemetry.js` (AdSense, GA4, Clarity) behind real user interaction in `lazy-loader.js`; cold load triggers **0 third-party cookies** (`100` Best Practices score in Mobile & Desktop Lighthouse).

### 5. Dependency Audit (`npm audit --json`)
- Executed `npm audit`: reported `16` advisories (`1` critical, `8` high, `7` moderate) **exclusively in dev/legacy Node tooling** (`jsdom`, `@netlify/functions`, `zip-it-and-ship-it`, `cross-spawn`). Zero client runtime packages or Cloudflare edge runtime dependencies are affected.
- **Recommendation:** Remove unused `@netlify/functions` dependency if Netlify compatibility is retired in a future major release.
