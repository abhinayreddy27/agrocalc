# Data Source & Commercial Redistribution License Review (`DATA_SOURCE_LICENSE_REVIEW.md`)

**Date:** 2026-12-17  
**Scope:** AgroCalc live and reference external feeds (`functions/api/*`, `netlify/functions/*`, `.env.example`)

> **Important Legal Notice:** This document is a technical configuration and permission status audit, not formal legal counsel. Where commercial redistribution permissions have not been confirmed with a written license or API terms agreement, AgroCalc treats the source as unconfirmed and keeps automatic scraping disabled by default.

## 1. Feed-by-Feed Licensing & Permission Status

| Feature | Provider / Endpoint Inspected | Commercial Display / Redistribution Status | Implemented Safeguard in Codebase |
|---|---|---|---|
| **Bullion Benchmark Rates** (`/api/bullion/latest`, `/api/bullion/history`) | Primary optional licensed feed via `BULLION_PROVIDER_URL` + `BULLION_API_KEY`. Automatic free-commercial international spot reference via `Gold-API.com` (`XAU`/`XAG`, free tier allows commercial CORS/REST use up to 6 req/s) + `ExchangeRate-API` (`USD/INR`). Legacy `ibja.co/IndustryNews.aspx` & `ibjarates.com` public HTML tables reserve copyright (`© IBJA Ltd. All Rights Reserved`) and require paid API licensing (`indiagoldratesapi.com`). | **Spot Reference (`Gold-API.com` + `ExchangeRate-API`): Active Automatic Fallback (`Indicative Rate`).** **IBJA Commercial Benchmark: Requires Paid Subscription / Written Consent.** | Disabled automatic public IBJA HTML scraping by default (`ALLOW_PUBLIC_BULLION_FALLBACK=0`). Zero daily manual updates needed: `/api/bullion/latest?live=1` automatically supplies live INR spot references cached 900s at edge and labeled **Indicative Rate (excl. customs duty & local dealer spread)**, while keeping AM/PM columns marked **Not Published** unless a licensed benchmark provider is configured. |
| **Village Weather** (`/api/weather`) | Open-Meteo Forecast & Geocoding API (`api.open-meteo.com`, `geocoding-api.open-meteo.com`) + BigDataCloud reverse geocode. | **Requires Commercial License Check for Commercial Production Traffic:** Open-Meteo free endpoint terms allow non-commercial use; high-volume commercial deployments require a paid Open-Meteo commercial plan or IMD (`IMD_API_KEY`) / OpenWeather (`OPENWEATHER_API_KEY`) commercial tier. | Displays explicit source attribution, Asia/Kolkata timestamp, permission-gated location lookup, and manual village/district fallback (`public/js/market-store.js`). |
| **Mandi Agricultural Market Prices** (`/api/mandi`) | `data.gov.in` Agmarknet resource API (`DATA_GOV_API_KEY`) + Telangana market reference parser (`tgmarketing`). | **Requires Owner API Registration (`DATA_GOV_API_KEY`) & Compliance with Government Open Data License India (GODL).** Direct scraping of state portals can be blocked by cloud edge WAFs and requires source attribution. | Never displays MSP tables as live spot market quotes; separates reference CACP/Govt MSP benchmarks from live market arrivals and removes developer setup instructions from end-user UI errors. |
| **Currency Forex** (`/api/rates`) | `open.er-api.com/v6/latest/USD` | **Public Attribution Required / Rate-Limited:** ExchangeRate-API Open Access permits attribution-backed display; high-SLA commercial use requires a paid API key. | Caches response in `localStorage` with original fetch timestamp (`state: fresh` vs `cached` vs `unavailable`). |

## 2. How to Configure Licensed Bullion Data

Set the following server-side environment secrets in Cloudflare Pages (`Settings -> Environment variables`) — **never commit keys to `public/`**:

```env
BULLION_PROVIDER_NAME=Your Licensed Bullion Feed
BULLION_PROVIDER_URL=https://api.your-licensed-provider.example/v1/rates
BULLION_API_KEY=your-secret-api-key
BULLION_AUTH_HEADER=x-api-key
BULLION_AUTH_SCHEME=
ALLOW_PUBLIC_BULLION_FALLBACK=0
```
