# API documentation

| Cloudflare route | Inputs | Purpose |
| --- | --- | --- |
| /api/weather | q or validated lat/lon | WeatherAPI.com observations and up to three forecast days. Returns 503 without the server-only WEATHERAPI_KEY. |
| /api/mandi | state, district, market, commodity, limit | Telangana yard or Agmarknet quotes |
| /api/rates | — | FX and bullion status |
| /api/bullion/latest | — | Latest available IBJA rates |
| /api/bullion/history | See handler for history filters | Published history |
| POST /api/disease-guide | JSON crop, symptoms, optional imageBase64 and mimeType, lang | Crop disease guidance |

Mandi returns status, source where available, and records containing commodity, market, price fields and arrival date. Missing credentials or upstream failures can produce an empty record set and an unavailable status. Configure `DATA_GOV_API_KEY` using Pages environment secrets to enable Agmarknet. Keep the key out of client code and logs.

Netlify additionally includes staff administration, farm sync, feedback and bullion administration/sync handlers under [netlify/functions](netlify/functions). Those handlers require runtime-specific wiring and, where applicable, database configuration.

## RC3 provider and data-source inventory

| Provider and endpoint | Purpose, credentials, limits | Commercial permission and attribution | Freshness, errors and offline handling |
| --- | --- | --- | --- |
| WeatherAPI.com, `api.weatherapi.com/v1/forecast.json` | Current readings and forecast. Server-only `WEATHERAPI_KEY`. The free signup advertises 100,000 monthly calls. The adapter requests up to three forecast days. | Free signup permits commercial use, subject to the provider terms and end-user disclaimer. The browser shows linked attribution. [Free signup](https://www.weatherapi.com/signup) · [Terms](https://www.weatherapi.com/terms) | Observation timestamp comes from the provider. Five-second upstream timeout. Same-query browser storage for up to 45 minutes; unknown measurements remain blank. Without a key or cache, weather is unavailable. |
| ExchangeRate-API, `open.er-api.com/v6/latest/USD` | Public exchange-rate feed; no key. Open-access data updates daily. Provider applies request limits. | Commercial conversion and caching permitted. The home footer links the provider, and the service cannot be used to redistribute the feed. [Open access documentation](https://www.exchangerate-api.com/docs/free) | API returns the provider's update time separately from retrieval time. Bounded request and generic error. The UI may use labelled cached rates or manual inputs. |
| Agmarknet, `api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070` | Market lots, server-only `DATA_GOV_API_KEY`. Deployment quota and exact dataset terms remain to be confirmed. | Government Open Data License–India permits commercial use of covered data subject to provider, dataset and license attribution. [Government Open Data License–India](https://data.gov.in/Godl) | Market arrival date remains distinct from fetch time. Requests time out and unavailable quotes show no fabricated price. |
| Telangana Agricultural Marketing, `/tgmarketing/DailyArrivalsnPrices.aspx` | Legacy direct HTTP portal. No key. Availability from cloud networks and limits are unverified. | Direct-feed redistribution rights are unconfirmed. Scraper is gated by `ENABLE_TELANGANA_PUBLIC_FEED`, default off. | No direct request by default. Agmarknet can be configured independently. Historical MSP examples are reference figures only. |
| IBJA, `www.ibjarates.com` and optional configured account endpoint | AM/PM gold/silver benchmarks and dated historical records. Account key server-side if used. API rights and quota depend on the account. | Public source access does not establish redistribution permission. Public scraping is default off behind `ENABLE_IBJA_PUBLIC_FEED`. Manual jewellery quotes remain usable. [IBJA methodology](https://www.ibjarates.com/pdf/spot-polling-mechanism/spot-polling-mechanism.pdf) | Report the publication date. Explicitly disabled Cloudflare responses prevent the browser from replacing the value with cached benchmarks. Legitimate cached data can be labelled during ordinary outages. |
| GoldAPI, `www.goldapi.io/api/XAU/INR`, `/api/XAG/INR` | Legacy Netlify spot benchmarks behind `GOLDAPI_KEY`. Plan limits and commercial permission are unverified. | Owner account terms and attribution need review before configuration. No key or subscription was set up. | Optional rate route degrades without a token. Spot prices remain separate from the IBJA source. |
| Google Gemini, `generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent` | Optional crop image guidance behind a server key. Free eligibility, data processing and rate limits depend on account and region. | Commercial/privacy terms and operating quota need owner review. No credential was configured. | Online failure routes users to the local symptom guide. The guide cannot confirm a diagnosis. |
| Government scheme portals, including PM-Kisan, PMFBY, Jan Samarth and MNRE | Links and bundled scheme references. The checker uses offline assumptions and launches official pages for applications. | Site links do not imply endorsement. Review the source terms before republishing material beyond open data. | Bundled parameters may lag current rules. No claim of eligibility or current policy validation. |
| Farm records, staff news and public feedback, optional Netlify database | Same-origin `/api/farm`, `/api/admin/news` and `/api/feedback`. Database URL and staff auth are server-only; active Pages has no staff storage configured. | Review hosting and data-processing terms before connecting real user records. No database provisioned. | Farm records work locally. Published news and feedback require connected storage; bundled news is reference content. |
| Browser speech, WhatsApp, hosted fonts and embeds | Browser-vendor speech may send audio. WhatsApp opens a user-initiated share URL; embedded media and Google Fonts are external resources. | Vendor terms apply. No analytics or ad script was enabled. | Typed search remains available offline. Fonts have system fallbacks. No claim of offline speech, messaging, or playback. |

Localhost tracker URLs are development-only. Cloudflare and Netlify staff require separate runtime configuration. No provider credential, billing account or API entitlement was activated in RC3.



## RC5 provider follow-up

WeatherAPI documents commercial Free-plan use, 100,000 calls monthly and a shared account limit of 10 requests per second. Keep link attribution and use only a server environment secret. Verify the owner account’s active plan and preview traffic budget before routing users to the service. [WeatherAPI pricing](https://www.weatherapi.com/pricing) · [Attribution guidance](https://www.weatherapi.com/docs/attribution/)

ExchangeRate-API open access refreshes daily, requires attribution and can impose throttling. Display the upstream publication time, retain the cache, and preserve manual conversions during provider failures. [Open endpoint requirements](https://www.exchangerate-api.com/docs/free)

Cloudflare Web Analytics is an optional free service and remains inactive. Review the owner’s collection and deployment settings if activated later. Agmarknet dataset terms, Telangana market redistribution, bullion rights, Gemini processing conditions, and live provider credentials remain owner-dependent. [Cloudflare Web Analytics](https://developers.cloudflare.com/web-analytics/about/)

## Runtime configuration for staging

| Integration | Exact configuration and launch status |
| --- | --- |
| Weather | Pages Preview secret `WEATHERAPI_KEY`. Optional; leave unset for the unavailable response. Published Free plan permits commercial use, with 100,000 calls/month and 10 requests/sec across the account. Retain linked WeatherAPI attribution and verify permitted downstream use before republishing data. [WeatherAPI pricing](https://www.weatherapi.com/pricing) · [Terms](https://www.weatherapi.com/terms) |
| Mandi | Pages Preview secret `DATA_GOV_API_KEY`. Optional; confirm the specific Agmarknet dataset license, attribution, and quota in the account. Use the department, dataset and license in attribution when applicable. Leave `ENABLE_TELANGANA_PUBLIC_FEED` false or unset until redistribution rights are established. [Government Open Data License](https://data.gov.in/Godl) |
| Gold and silver | Pages implements public scraping only, behind `ENABLE_IBJA_PUBLIC_FEED`. Keep it off. `IBJA_API_URL`, `IBJA_API_KEY`, optional `IBJA_AUTH_HEADER`, `IBJA_AUTH_SCHEME` and `IBJA_HOLIDAYS` are legacy Netlify configuration. `GOLDAPI_KEY` is a separate Netlify spot-quote adapter. No approved entitlement, commercial redistribution right or applicable quota has been verified. Manual calculators remain available. |
| Currency | No credential. The ExchangeRate-API open endpoint publishes once daily, requires attribution and throttles excessive requests. Cache provider data and label its publication time. Do not market it as a real-time trading quote. Full dataset redistribution is outside the integration’s permitted use. Manual conversion remains available. [Open endpoint terms](https://www.exchangerate-api.com/docs/free) |
| Government schemes | No credential or live eligibility API. The app uses reference content and inputs from the user. Confirm rule dates, source terms and official eligibility. Do not represent an estimate as approval. |
| Staff and database | No Pages implementation for staff authentication, farm sync, feedback or publishing. Legacy Netlify uses `AGRO_ADMIN_PASSWORD`, `AGRO_ADMIN_JWT_SECRET` and optional `AGRO_EDITOR_PASSWORD`. For an approved legacy setup, set independent secrets and use a dedicated test database. The database adapter looks for `NETLIFY_DB_URL` or `DATABASE_URL`, while several legacy handlers also check `NETLIFY_DB_URL` specifically. Account quotas and data processing need owner verification. Local farm data requires no database. |
| Crop image guidance | Pages Preview secret `GEMINI_API_KEY`. Optional; leave unset. Confirm the chosen model’s region, free quota, processing terms and permission to submit user imagery before activation. [Gemini terms](https://ai.google.dev/gemini-api/terms) |
| Other integrations | Voice uses browser capabilities, with user microphone permission. WhatsApp uses user-initiated links. Hosted fonts and media need no credential. Analytics requires owner-selected configuration and stays off. `ADSENSE_PUBLISHER_ID` is supported by the optional preparation script only. `IMD_API_KEY` and `OPENWEATHER_API_KEY` are legacy diagnostic names with no active provider adapter. |
