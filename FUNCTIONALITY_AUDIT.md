# Functionality audit

| Feature | File | Expected | Observed | Result | Severity | Fix or next test |
| --- | --- | --- | --- | --- | --- | --- |
| Home keypad | public/app.js | 7 × 8 evaluates and appears in history | Observed 56 and history entry on production | Pass | — | Exercise scientific keys and invalid expressions in browsers |
| Calculator catalog | tests/regression-71.js | Open each tool and exercise its primary action where present | All 107 rendered per locale in jsdom | Pass for covered actions | — | Add independent oracles per tool |
| Market widget | public/app.js | Show dated quote or unavailable state | Production showed ₹2,320/q with a fresh-looking label during an upstream failure | Repaired locally | High | Browser-test release with dated, empty and stale responses |
| Telangana quote feed | functions/api/mandi.ts | Fetch source records or report unavailable | Production direct fetch reported unavailable | Blocked on upstream or configured key | High | Verify Agmarknet in preview |
| Ask AgroCalc | public/js/calc-shell.js | Prefill only explicit amounts, units and terms | Land routing could select the target unit. EMI opened with defaults. | Repaired locally | High | Expand grammar and browser assertions |
| My Farm | public/js/farm-manager.js | Open ledger and persist entries | Dashboard and form opened on production | Partial | Medium | Test save, reload, restore and conflicts |
| Language toggle | public/app.js | Translate user-facing copy | Main content switched. Some headings stayed English. | Partial | Medium | Inventory every visible string |
| Offline | public/sw.js | Load cached tools after installation | jsdom covered offline app behavior | Partial | Medium | Verify browser install, update and recovery |

Credential-dependent admin and API workflows, every control per calculator, and the requested browser and viewport matrix remain open.

| Follow-up feature | Location | Result |
| --- | --- | --- |
| Calculator modes and route compatibility | public/js/calc-shell.js | Browser switched from Dharani to Joint Land Partition. Both tools retain their original IDs and implementations. |
| Debt tracker | public/js/farm-manager.js | Browser and regression fixture verified ₹1,000 minus ₹200.25 leaves ₹799.75. Automated test rejects a payment above outstanding principal. |
| Bullion loading | public/js/bullion.js | Initial status waits for a response. Unavailable rates no longer show a fabricated update time. |
| Offline navigation | public/sw.js | Automated fixture verifies visited pages retain their identity and unvisited pages get an explicit unavailable response. |
| Settings backup | public/js/calc-shell.js | Import limits writes to known backup keys, validates payload shapes and requires user confirmation. |

Release-candidate checks confirmed the shared loan formulas, the zero-return SIP result, and the lower-total-cost offer's EMI. Farm debt summaries can be exported to UTF-8 CSV and appear in the farm PDF. The PDF exporter uses Base-14 Helvetica and strips text outside its supported character range. Use CSV when retaining Telugu text is required.

## Local redesign feature inventory

The baseline is `fd280ad`. Source, the original backup, the existing browser evidence and the current static build informed the changes below.

| Feature | Before | Current acceptance status and evidence |
| --- | --- | --- |
| Brand and homepage | Partially Working | Working. The backup logo is restored byte for byte. Search, shortcuts, categories and a farm-services panel sit above the secondary content. |
| Calculator library and exports | Working | Working for the tested routes. Shared styling covers all 107 tools and keeps the 14 mode groups. Land precision, visible results, report export and invalid receipt gating pass. |
| Keypad | Partially Working | Working for sampled operations. Added memory clear, recall, add and subtract to existing scientific modes, keyboard input and conversions. |
| Conversion center | Broken description and incomplete category list | Working. Added metric area, volume, temperature, speed, time, pressure, energy, power and data storage to the existing tool. Currency and number wording link to their existing tools. |
| Farm management | Partially Working | Working for exercised flows. Added outstanding principal, ledger search and crop totals while retaining existing profiles, calendar, logs and backup formats. |
| Local staff and reference data | Requires Credentials | Working with isolated accounts. Stored audit events, report resolution and local weather availability are exposed under server-side roles. Reference records remain inactive and do not change calculator formulas. The owner's private credentials are required for personal testing. |
| Full database restore in the browser | Missing | Farm JSON restore is available. Whole SQLite recovery remains a closed-server file operation documented in the guide. |
| Weather | Requires Credentials | Live verification requires a valid WeatherAPI key. Forecast, attribution, missing-key and provider errors have fixture coverage. |
| Mandi, bullion and optional crop image analysis | Restricted | Offline references and manual calculators remain usable. Unapproved feeds and credential-dependent services stay gated. |
| Disease, scheme and procurement decisions | Partially Working | Reference guides and calculator estimates are available. Local eligibility, diagnosis and the current payable price need the official or professional source. |
| Telugu | Partially Working | All calculator routes display results in Telugu. New conversion and farm screens have bilingual controls. Existing copy still needs native editorial review. |
| Live microphone, speech and external sharing | Unverified | Tests exercise simulated speech and the share payload. Device microphone, voice output and WhatsApp delivery require owner testing. |
| Public directory, calculator pages and policies | Working | Static content, crawlable links, search, canonicals, sitemap and policy routes are preserved and restyled. |
| PWA and accessibility | Working for sampled paths | Three engines ran offline and route checks. Automated accessibility, focus and touch target checks cover representative screens, with broader manual coverage still open. |
| Hosted staff, analytics, ads and billing | Restricted | No activation. Hosting, staff identity and permissions require separate owner approval. |

