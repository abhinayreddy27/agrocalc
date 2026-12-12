# Changelog

## AgroCalc 3.0 development

### RC2

- Rebuilt the landing page around search, category navigation, shortcuts and the dedicated calculator workspace. Added original SVG artwork and responsive Signature styling.
- Replaced Open-Meteo hosted calls with an optional server-side WeatherAPI.com integration. Removed the direct fallback and speculative spray-readiness text.
- Added bilingual token search and Telugu digit normalization for catalog lookup.
- Corrected currency precision and out-of-range behavior in Percentage & Discount.

- Refined the settings drawer and staff authentication states, including keyboard return focus and a dedicated public feedback link.
- Consolidated reducing-balance EMI and annuity-due formulas. Corrected the zero-return SIP and loan comparison result paths.
- Added a UTF-8 debt summary CSV and principal balances to the existing farm PDF.
- Added related calculator links and examples, origin checks for admin mutations, and a loopback production-build browser verification suite.

- Added a shared workspace design, calculator mode links across fourteen groups, and a keyboard skip link.
- Generated public pages for all 107 calculator IDs plus a directory and site information pages. Added an inert advertisement placement.
- Added local farm debt and principal-repayment records with JSON backup support.
- Validated settings/farm backup inputs, removed an unsupported bullion timestamp, and repaired offline navigation for previously visited pages.

- Replaced the undated Mandi widget placeholder with a dated source quote, an explicitly cached quote, or an unavailable state.
- Removed the default exchange rate from the home widget before verified or cached FX data is available.
- Added Cloudflare Mandi timeouts and improved request-limit parsing and upstream failure responses.
- Added Ask AgroCalc validation for Vaddi, regional land conversion and yearly EMI requests, with Telugu digits and Indian currency notation.
- Scoped service-worker cache cleanup to AgroCalc and refreshed changed asset versions.
- Handled malformed staff cookies as invalid sessions.

