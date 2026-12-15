# Feature status for local review

| Area | Current status |
| --- | --- |
| Calculators and public directory | The catalog has 107 capabilities in 14 unified mode groups, and the public directory lists 107 calculator pages. The homepage now opens working All, Farmer and Universal directory views. |
| Farm and debt records | My Farm, debt repayment, local storage, PDF/CSV and backup/restore already exist. The local staff workspace supports a SQLite snapshot. Hosted staff access and cross-device synchronization remain disabled. |
| Ask AgroCalc and voice | Ask AgroCalc recognises supported phrases and opens or prefills matching tools. Other queries go to search. Voice depends on browser support, a microphone and permissions. Physical-device Telugu dictation remains unverified in this pass. |
| Weather | Current conditions and forecasts use the server-side WEATHERAPI_KEY. The app needs a configured key and weather enabled in local settings. This layout pass used provider fixtures. |
| Market prices | Live Mandi and IBJA data are disabled in the local runtime. Recheck provider access and display rights before activation. Market reference information and manual jewellery rates remain usable. |
| Launch verification | Hosted checks, full assistive-technology testing and remaining policy-sensitive assumptions are tracked in the existing deployment, accessibility and calculation reports. |

See [calculator validation](CALCULATION_VALIDATION.md), [API configuration](API_DOCUMENTATION.md), [accessibility](ACCESSIBILITY_REPORT.md) and [test results](TEST_REPORT.md).
