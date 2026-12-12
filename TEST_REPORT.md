# Test report

The existing npm suite exercised 107 calculator cards in each locale, representative formulas, Netlify functions and staff authorization, and IBJA normalization and fallback paths. See [tests](tests) for exact assertions. The extended suite also checks several Ask AgroCalc input cases.

The smoke checks on production confirmed home load, 7 × 8 with history, a partial Telugu switch, and My Farm rendering. The live Mandi page returned no usable quotes.

The local browser reached Vite after the preview server was started outside the restricted network sandbox. It verified a keyboard skip link, Telugu workspace heading, dark and sunlight modes, the 107-link directory, Dharani deep-link and mode switching, and a debt repayment workflow. The homepage had no document-level horizontal overflow at configured widths of 320, 360, 375, 390, 412, 768, 1024, 1280, 1440 and 1920 px. This matrix covers the homepage.

The service-worker fixture tests successful visited-page caching, offline navigation fallback, unavailable pages, and JSON API failure. The release-candidate Chromium 159 run used the production build and checked 107/107 public pages and 107/107 interactive hash routes. The service worker installed, controlled the preview, and held `agrocalc-v58` after an update check. With the loopback server disconnected, a previously visited calculator page and the home keypad reopened, and the API returned structured offline JSON. The harness then restored the connection.

Desktop and 390 px mobile settings verified the selected theme, header and bottom-nav drawer opening and keyboard focus return. Staff sign-in's unavailable state was visible with unconfigured API fixtures. Both builds and the full npm advisory scan passed. Operating-system PWA installation, Firefox/WebKit and real credentialed services remain unverified.

## RC2 evidence

- Final `npm test`, artifact check and Vite production build passed. The first discount precision assertion returned ₹875 instead of ₹874.56. RC2 now displays two decimal places. The initial search-dock callback also logged teardown exceptions in jsdom. It now guards detached views.
- Chromium 159 opened 107/107 public and 107/107 interactive routes with the `agrocalc-v61` cache. The network-loss fixture reopened a visited public calculator page, loaded the home calculator, returned structured offline API JSON and restored connectivity.
- On the Signature home, document overflow was zero at 320, 360, 375, 390, 412, 768, 1024, 1280, 1440 and 1920 px. The browser showed 56 after keypad entry of 7 × 8, entered Scientific mode, returned keyboard focus to the Settings opener, and showed Vaddi results for the mixed query `వడ్డీ vaddi`.
- Eleven browser screenshots cover desktop and mobile home, dedicated keypad, directory, financial and agriculture calculators, My Farm, Settings, staff sign-in, dark mode and Telugu. The archive also includes the final browser log.
- Weather fixtures verified missing credentials, invalid coordinates, an observation of zero, provider timestamps, unknown precipitation and sanitized failures. Real provider data and credentialed staff actions remain unverified. Firefox and WebKit were unavailable in the browser tooling.


## RC3 release status

| Area | Result |
| --- | --- |
| Catalog | 107 calculator capabilities in 14 unified mode groups. Chromium 159 opened 107 public pages and 107 interactive routes. |
| Independent arithmetic checks | 27 calculators have independently calculated expected results. The RC3 suite adds 53 checks across 11 implementations. Zero failing checks in the final run. |
| Formula coverage still open | 80 calculators lack independent fixtures. Some tested calculators also have uncovered boundaries. Government rates, regional units, procurement rules and agronomic assumptions need source and effective-date confirmation where flagged. See [Calculation validation](CALCULATION_VALIDATION.md). |
| Repaired functions | Corrected break-even validation, zero-value ROI and CAGR, decimal fractions, integer base conversion, paise rounding for group splits, discount validation and empty-result handling. |
| Signature refinements | Desktop hero 315 px at 1440 × 900. At 390 × 844 it measured 248 px in English and 220 px in Telugu. No document overflow in these samples. The mobile wordmark, search, earlier categories and six shortcuts are visible. The keypad retains its expression, accepts selectable GST rates and uses desktop space for history and conversions. Chromium showed (100) × 1.05 = 105. |
| External services | Weather, market, exchange-rate and bullion paths were checked with fixtures. The two unapproved live scraping paths are off by default. Credentialed live behavior and provider deployment limits remain unverified. |
| Commercial readiness | Search Console verification support retained. Ads remain off. An optional script creates ads.txt from an owner-supplied publisher ID. See [API documentation](API_DOCUMENTATION.md) for provider attribution and outstanding permissions. |
| Security | Local tests exercised staff token shape, expiration, cookies, authorization, origin checks and key-gated endpoints. The npm advisory scan reported zero vulnerabilities. Live credentials and infrastructure rate enforcement require verification. See [Security report](SECURITY_REPORT.md). |
| Telugu | Updated homepage copy, search sizing and labels, with final mobile screenshot. Translation coverage and idiomatic terminology across all tool states remain partially verified. |
| Browser and offline | Chromium installed and used agrocalc-v65. Network loss reopened a visited page and home calculator, and the API returned structured offline JSON. Firefox, WebKit and physical-device PWA installation remain unverified. |
| Accessibility | Browser confirmed the four themes exposed their selected states, Escape returned focus to Settings, and the keypad exposed one Scientific tab. WCAG 2.2 AA conformance and full assistive-technology coverage remain unverified. |
| Performance | A local Chromium build sample reached DOMContentLoaded at 322 ms and load at 454 ms. The document transfer was 93,657 bytes. Field Core Web Vitals remain unmeasured. |
| Production readiness | Packaged as a release candidate for owner review. Formula, live service and remaining accessibility checks are open. No production deployment or paid services. Additional spending ₹0. |

## RC4 launch review

| Area | Evidence and status |
| --- | --- |
| Calculator coverage | 63/107 calculator capabilities have at least one independent expected-result check. The in-app and direct formula fixture runner executes 155 checks across 47 implementations. The earlier suite covers 16 additional IDs. This leaves 44 IDs without independent results. Covered calculators may still have untested branches and input boundaries. |
| Expected and observed | The [calculator matrix](CALCULATION_VALIDATION.md) records inputs, units and expected and observed outputs. Representative matches include ₹10,400 for the stated AY 2026–27 marginal-relief example, ₹2,95,000 at 0% assumed pump subsidy, 8 July 2024 after 130 calendar days from leap day, and ₹349.83 per diner. |
| Calculation repairs | Added AY 2026–27 marginal relief for supported resident salary cases, preserved a zero assumed PM-KUSUM subsidy, rejected impossible crop calendar dates, capped projection duration at 100 whole years in Step-Up SIP and SWP, preserved zero home budget rate, rejected impossible target margins and validated restaurant participant counts. |
| Formula consolidation | The combined PPF/NPS tool uses the same annuity-due helper as standalone NPS and SIP. Margin discount mode uses the shared discount helper. The catalog, 14 mode groups, local data and routes were preserved. |
| Policy uncertainties | NPS projection allocations are illustrative and eligibility depends on exit circumstances. The pump benchmarks are estimates. Crop durations and procurement and local utility rates need current regional confirmation. The tax tool covers ordinary salary and the stated assessment year up to ₹50 lakh of gross income. |
| Functionality | The regression suite exercised saved farm repayments, validated backup restoration, history, exports, search and related controls. A new interaction fixture validates Telugu restaurant labels and results. The exhaustive control inventory, real sharing/PDF workflows and live speech recognition remain open. |
| Telugu and accessibility | Automated rendering succeeded for all 107 calculators in both languages and the existing mixed-language search, Telugu digit and focus regressions passed. Restaurant fields have explicit labels and localized result text. Comprehensive editorial review, axe or equivalent coverage, assistive technology, contrast, touch and scaling verification remain open. WCAG 2.2 AA conformance is unverified. |
| Browsers | Chromium 159 passed 107 public and 107 interactive routes, service-worker control with agrocalc-v66 and offline reopening with a structured API failure. Firefox and WebKit were unavailable in the connected browser surfaces. |
| External APIs | Existing server-side fixtures passed for market, weather, FX and bullion failure states. Credential-gated paths retain their unavailable behavior. See [API documentation](API_DOCUMENTATION.md) for the provider inventory, attribution and permission status. Live quotas, current provider terms and commercial permissions were not fully reverified in RC4. |
| Security | Existing authentication, cookie, session expiry, authorization, origin, input and sanitized error fixtures passed. Owner-provided credentials and a configured staging environment are still needed for live provider and staff flows and infrastructure rate enforcement. |
| SEO and ads | All 107 built pages passed canonical, sitemap, heading, unique title and workspace link checks. Ten new worked examples bring the static page total to 19. Search Console ownership verification is supported. The deployment guide documents optional analytics, which stays inactive. Ads remain disabled. |
| Release status | Both builds, npm regression tests and git diff --check passed. This candidate still has formula, policy, localization, accessibility and provider verification blockers. No production deployment. Additional spending ₹0. |

### RC4 policy references

- [Income Tax Department guidance for AY 2026–27](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/file-itr-2-online) and [ITR-3 section 87A validation rules](https://www.incometax.gov.in/iec/foportal/sites/default/files/2026-06/CBDT_e-filing_ITR-3_Validation%20Rules_V%201.0_AY%2026-27.pdf#page=59)
- [Income Tax Department HRA regime guidance](https://www.incometax.gov.in/iec/foportal/help/new-tax-vs-old-tax-regime-faqs)
- [India Post savings schemes](https://www.indiapost.gov.in/banking-services/savings)
- [National Pension System exit regulations](https://npstrust.org.in/sites/default/files/act-and-regulations-documents/exits-and-withdrawals-under-the-national-pension-system-regulations-2015-last-amended-on-16-december-2025.pdf)
- [MNRE PM-KUSUM scheme and tender basis](https://mnre.gov.in/offerings/schemes-and-services/details/pradhan-mantri-kisan-urja-suraksha-evam-utthaan-mahabhiyaan-pm-kusum-kzM2IjMtQWa)

## RC5 release status

| Area | Result |
| --- | --- |
| Independent calculator coverage | 107/107 capabilities have an independent expected-result fixture. The fixture runner has 253 checks across 91 implementations, and the existing suite covers the other 16. RC5 added 98 checks across the 44 previously open calculators. The matrix records expected and observed results. Individual mode and invalid-input coverage still varies. |
| Repaired calculations | Fixed near-integer upward rounding for tiles and fertilizer, explicit zeros in the tile, layout and Mirchi estimates, paddy input bounds, invalid layout deductions, zero-month MUDRA terms, and signed livestock loss display. Replaced the date-difference weekday loop with a bounded calculation. Shared the rooftop solar subsidy calculation across both tools and corrected fractional capacity. Updated drip and sprinkler assumptions to follow the current programme overview while labeling the amounts as estimates. |
| Functionality | Local regression covers calculator modes, mixed search and Telugu digits, history, mocked Telugu speech, clipboard, WhatsApp URL, calculator PDF download, farm CSV, repayments, backup and restore. Browser tests cover four theme selections and persistence, favorites persistence, history focus and offline navigation. Live microphone recognition, third-party delivery, and every interaction state remain unverified. |
| Telugu | Rendered all 107 tools in Telugu and English. Tested Telugu paddy form naming, validation and mocked speech routing. Updated regional irrigation labels and error messages. A complete native-language editorial pass of all output states remains open. |
| Browser and accessibility | The browser evidence records Chromium, Firefox and WebKit results for all public and interactive routes. Fixed closed-drawer focus, expression labeling, timestamp contrast, adjacent calculator labels and the tiles mobile target. Browser evidence covers keyboard focus and a 200% root text-size example. Automated coverage samples representative screens. WCAG conformance and physical-device assistive technology remain unverified. |
| SEO | All 107 public calculator pages have calculator-specific worked examples. Checked canonical URLs, public-to-workspace links and sitemap via the existing static check and browser harness. No public URL was changed. |
| Security and external services | Local authentication, authorization, session, validation and unavailable-provider tests passed. npm audit reported zero vulnerabilities. WeatherAPI free commercial use and FX conditions are documented. The direct Telangana and public bullion scrapers remain off by default. Actual credentialed service checks, staff/storage and host-specific rate limiting require owner access on staging. Nonpublic redistribution and provider entitlements still need confirmation. |
| Release | Source and both build checks passed. RC5 retains all modes and the Signature design, leaves originals and backups in place, and does not enable ads, billing or deployment. Additional spending ₹0. |

## WeatherAPI local staging follow-up

The owner selected local preview only. No provider key was entered or used. Wrangler returned structured HTTP 503 for an unset WeatherAPI secret and HTTP 400 for out-of-range coordinates. In Chromium, simulated responses passed desktop measurements, three forecast days, attribution, village-plus-district search, district search, browser GPS coordinates, Telugu conditions at mobile width, unavailable-location messaging, same-query cached fallback, and retry suppression after HTTP 429. Function fixtures verified five-minute named-place caching, GPS no-store, quotas, bounded requests and sanitized failures. Actual provider observations, account plan status, and Cloudflare-hosted caching remain to be verified after approval and owner-side secret entry.

## Local owner acceptance build

| Area | Result |
| --- | --- |
| Calculators | Independent expected-result coverage remains 107/107. The matrix runner passed 259 cases across 92 implementations, with the other 15 covered by existing tests. All 14 mode groups and public URLs were preserved. See the validation matrix for remaining policy assumptions. |
| Regression and builds | Full npm regression suite, static build and Vite production build passed. Vite reports existing classic-script bundling notices. The scripts are copied into the build and loaded by the application. |
| Functionality | Regression covered normal and scientific calculation, history, favorites, search, mocked speech, sharing, PDF, CSV, backups, farm records and repayments. SQLite tests covered staff authorization, database restart persistence, account-separated farm snapshots and feedback. Chromium exercised staff sign-in, news publication and a farm database backup download through the UI. |
| Browsers and PWA | Chromium, Firefox and WebKit each passed 107 public and 107 interactive routes. Service-worker and offline checks passed in all three. Chromium returned zero PWA installability errors. Physical-device installation and voice input/output remain open. |
| English, Telugu and accessibility | All 107 calculators rendered in both languages in regression. Added staff and feedback form label associations. Tested responsive homepage widths of 1440, 768 and 390 px without horizontal overflow. Six Chromium mobile axe scans reported zero violations. Keyboard navigation, focus return, five 48 px mobile navigation targets and 200% text sizing passed the sampled checks. A native-language editorial review and formal WCAG conformance review remain open. |
| SEO | Build checks verified all 107 calculator pages, worked examples, canonical URLs, public-to-interactive links and sitemap entries. Local responses set noindex. Analytics and advertising remain disabled. |
| Release status | Available for local owner review. Live WeatherAPI requires the owner’s eligible key. Staff database and authentication are local only. Additional spending was ₹0. |

## Signature screenshot acceptance

- **Build** `signature-local-v82` with service-worker cache `agrocalc-v82`. Playwright captured the 15 views against the same production assets served by the isolated localhost test instance on port 4222. Owner review uses the same build on port 4211. Farm and staff screenshots use synthetic records and a disposable account.
- **Calculators** Chromium observed visible results on 107/107 interactive routes in English and 107/107 in Telugu. Test fixtures apply valid inputs and check rendered output. Independent arithmetic coverage remains 107/107. EMI showed ₹21,696 per month on the default illustration and Paddy showed ₹94,513 net on its default inputs. Invalid EMI and Paddy inputs hide the result and prevent receipt export. Water tank input validation and number-to-words formatting have regression checks. The ₹2,461 and ₹2,441 Paddy presets match the published 2026–27 Grade A and common MSP respectively. [Press Information Bureau schedule](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2260618&lang=2&reg=3)
- **Browsing and accessibility** Chromium, Firefox and WebKit each passed 107 public and 107 interactive routes and offline navigation. Nine mobile page scans reported no axe violations. Chromium also passed keyboard focus, 200% root text sizing, and a 44 px input-target check. The directory keeps all calculator links in static HTML and filters in English and Telugu. Native Telugu editorial coverage and full assistive-technology testing remain open.
- **PWA** A clean browser profile saw no spurious update notice. A separate simulated returning profile detected a genuinely waiting worker, dismissed the notice, then activated the update. Previous caches were cleaned up and saved language and recent tools stayed available. EMI remained usable offline.
- **Build and security** Full regression, both build checks, local staff role/expiry/rate and per-account data isolation tests, and npm advisory scan passed. Weather displayed the unconfigured response. Mandi and bullion integrations remain disabled in the local runtime. Historical price and weather examples are labeled illustrative in the app and on share output. Live account verification and hosted services remain separate gates.

## RC4 deliverable from the current development branch

The packaged local build is `signature-local-v84` with cache `agrocalc-v84`. The current development branch already contains the later RC5 fixes and local owner acceptance changes. The package preserves that history and keeps the Signature design.

- Independent fixture coverage is **107/107**. The matrix runner executes **267 checks across 92 implementations** and prior independent fixtures cover the other 15. New land fixtures include 2.5 guntas → 302.5 square yards; one acre plus ten guntas split four ways → 1,512.5 square yards per share, displayed as 1,513; zero and fractional share counts and extreme land area are rejected. Layout and family partition share the Telangana acre-to-gunta and gajam calculation. The matrix records expected and observed values. Exhaustive per-mode boundary and local policy coverage remains open.
- Replaced the outdated Mandi fallback with the dated national MSP schedule, removed inferred bonus ranges from that table, aligned Paddy’s grade presets, removed server redistribution of the currency dataset, and use provider timestamps rather than the local clock for quote freshness. Legacy GoldAPI requires a separate default-off opt-in. The FX and Mandi tests ran against local fixtures.
- Local authentication, role, expiry, throttling and farm-record isolation checks are part of the full regression suite. Clipboard, share-link construction, PDF, CSV, backup/restore, debt and mocked Telugu speech are covered locally. Real microphone recognition, delivery via WhatsApp, native Telugu editorial review, screen-reader testing and exhaustive control-state checks remain open.
- Candidate packaging is local. Hosted security header and rate-limit enforcement, owner provider entitlements, hosted smoke tests and webmaster property verification require owner access and approval. Analytics and advertisements remain disabled.
