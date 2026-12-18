# AgroCalc 4.0 — Environment Variables Setup

Configure server-side secrets inside **Cloudflare Pages -> Settings -> Environment Variables** (or Netlify Site Settings if deploying to Netlify). **Never hardcode keys in `public/` frontend files.**

---

## Required & Optional Variables

| Variable | Required? | Purpose | Fallback When Unset |
| :--- | :--- | :--- | :--- |
| `DATA_GOV_API_KEY` | Optional (All-India Mandi) | Queries `data.gov.in` Agmarknet resource `9ef84268-d588-465a-a308-a864a43d0070` for non-Telangana states and Agmarknet fallback | Telangana state queries Govt. of Telangana (`tgmarketing`) directly; other states show safe unavailable status + Official MSP Reference table |
| `AGRO_ADMIN_PASSWORD` | Required for `/#admin` | Server-side Admin login (`functions/api/admin/*`) | Admin endpoints reject authentication (`401`) |
| `AGRO_EDITOR_PASSWORD` | Optional | Editor-role credentials for news/bullion updates | Single admin credential only |
| `AGRO_ADMIN_JWT_SECRET` | Recommended | 32+ char signing secret for HTTP-only Admin session tokens | Ephemeral fallback if omitted (sessions invalidate on cold start) |
| `GEMINI_API_KEY` | Optional | AI leaf photo assessment in `/api/disease-guide` | Built-in offline Crop Disease IPM guide & checklist remain fully usable |
| `IBJA_API_URL` / `IBJA_API_KEY` | Optional | Paid direct IBJA endpoint (public site also scrapes IBJA table when accessible) | Shows unavailable / holiday state cleanly without fabricated rates |
| `NETLIFY_DB_URL` / `DATABASE_URL` | Optional | Postgres persistence for server news/feedback/bullion history | Farm records, calculation history, and favorites continue operating 100% locally via `localStorage` + `IndexedDB` |

---

## Built-in Keyless APIs

- **Village Weather (`/api/weather`):** Uses Open-Meteo Geocoding & Forecast API (`timezone=Asia/Kolkata`) with no API key required.
- **Forex Rates (`/api/rates`):** Uses `open.er-api.com/v6/latest/USD` with no API key required.
