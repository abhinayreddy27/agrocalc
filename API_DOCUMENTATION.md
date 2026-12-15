# AgroCalc 3.0 — API Documentation (`API_DOCUMENTATION.md`)

All backend endpoints return structured JSON (`Content-Type: application/json`) with explicit status codes, source metadata, and honest unavailable/unconfigured responses when API keys or databases are absent.

---

## 1. Cloudflare Pages Endpoints (`functions/api/`)

| Endpoint | Methods | Source | Behavior & Reliability Guarantees |
|---|---|---|---|
| `/api/rates` | `GET` | `functions/api/rates.ts` | Fetches live USD/INR forex rates + bullion status; reports `forexAvailable: false` if upstream fails |
| `/api/weather` | `GET` | `functions/api/weather.ts` | Queries Open-Meteo Geocoding + 7-day forecast with `AbortSignal.timeout(9000)`; `400` on missing query, `503` on upstream error |
| `/api/mandi` | `GET` | `functions/api/mandi.ts` | Parses Telangana `tgmarketing` HTML tables (`rowspan`-aware) or `data.gov.in` (`DATA_GOV_API_KEY`); never fabricates non-TG data |
| `/api/bullion/latest` | `GET` | `functions/api/bullion/latest.ts` | Returns AM (`12:00 IST`) / PM (`17:00 IST`) IBJA Gold (`999/995/916/750/585`) & Silver (`999`), preserving holidays/weekends |
| `/api/bullion/history` | `GET` | `functions/api/bullion/history.ts` | Returns verified IBJA historical records (`7d|30d|90d|6m|1y`) without gap interpolation |
| `/api/disease-guide` | `POST` | `functions/api/disease-guide.ts` | Enforces image payload limit & invokes Gemini Vision (`GEMINI_API_KEY`); returns honest error if key unset |
| `/api/feedback` | `GET`, `POST` | `functions/api/feedback.ts` | Validates feedback payload (`POST`) on edge and reports `dbConnected: false` until Cloudflare D1 is bound |
| `/api/farm` | `GET`, `POST` | `functions/api/farm.ts` | Graceful offline-first sync response (`dbConnected: false`) until Cloudflare D1 is attached |
| `/api/admin/*` | `GET`, `POST` | `functions/api/admin/[[path]].ts` | Handles `/session`, `/news`, `/login`, `/logout`; returns `adminConfigured: false` when Cloudflare secrets/D1 are unbound |

---

## 2. Client Resilience Layer (`public/js/live-agri.js` & `bullion.js`)

- **`fetchJsonWithRetry(url, timeoutMs, retries)`:** Uses `AbortController` timeouts (`8s`–`9s`) and retries once on HTTP `5xx` or transient network errors.
- **Freshness & Stale-Data Detection:** Cached weather & mandi payloads compute `isStaleIso(lastUpdated, 6)` (> 6 hours) and render `⚠️ Stale Cache` badges distinctly from `🟢 Live` and `🟠 Cached`.
- **Fallback Transparency:** `/gold-silver-rates` shows `Not Published` / `Unavailable` if `/api/bullion/latest` returns `503` and clearly marks `"Use Indicative Market Rate"` estimates (`isIndicative: true`).

---

## 3. Environment Variables (`.env.example`)

- **Admin Auth:** `AGRO_ADMIN_PASSWORD`, `AGRO_EDITOR_PASSWORD`, `AGRO_ADMIN_JWT_SECRET`
- **Market / Agri:** `DATA_GOV_API_KEY`, `GEMINI_API_KEY`
- **Bullion:** `IBJA_API_URL`, `IBJA_API_KEY`, `IBJA_AUTH_HEADER`, `IBJA_AUTH_SCHEME`, `IBJA_HOLIDAYS`, `GOLDAPI_KEY`
- **Weather (Optional):** `IMD_API_KEY`, `OPENWEATHER_API_KEY` *(Open-Meteo requires no key)*
- **Database:** `NETLIFY_DB_URL` *(Netlify Postgres)* / Cloudflare D1 binding (`env.DB`, planned)
