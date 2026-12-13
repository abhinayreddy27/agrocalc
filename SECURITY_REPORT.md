# Security report

Netlify staff routes use signed admin/editor sessions. Existing tests cover unauthorized access and role enforcement. Malformed cookie encoding now fails as an invalid session. The Mandi API returns generic upstream errors, and the service worker scopes cache cleanup to AgroCalc cache keys.

The initial production dependency audit reported one critical, six high and six moderate findings. A compatible npm lockfile remediation reported zero advisories and resolves `@netlify/functions` to 3.0.4. The PowerShell development server binds to loopback and checks lexical path containment.

Release review remains open for rate limits, login abuse, CSRF across authenticated routes, source-wide secret scanning, local data restore inputs and CSP. The current Cloudflare policy allows inline scripts and styles. Inventory inline handlers before tightening it. Netlify admin test outcomes do not establish Cloudflare admin availability.

The follow-up full dependency audit, including development packages, reported zero advisories. Settings backup writes are allowlisted and validated before import. Farm JSON backups validate record identifiers, profile presence and debt/payment shapes. The dashboard advertisement placement is inert and makes no third-party requests.

Netlify admin mutations now reject cross-origin browser requests. Session, successful sign-in and sign-out responses use `Cache-Control: no-store`. Invalid credential shapes fail closed, and public news errors no longer expose database exception text. Tests cover cross-origin rejection, invalid JSON shapes, same-origin authentication and server-side role checks. Signed-in staff publishing and cloud sync still need a configured runtime. The current Cloudflare Pages backend does not supply the Netlify admin endpoints.

RC2 keeps the weather key server-only, validates coordinate ranges, uses a bounded upstream timeout, and returns generic upstream failures. Missing measurements remain unknown, and the weather view switches to an explicitly cached result only for the same recent request. Removed direct Open-Meteo access from the browser and response CSP. Authorized weather and staff credentials were unavailable for live testing.

RC3 restricts the size and shape of signed staff tokens and rejects them at expiry. Local fixtures cover valid cookies, expired sessions, malformed cookies, malformed token structure, unauthorized access and cross-origin mutations. Netlify route rate limits are configured in code, but deployed enforcement and Cloudflare staff publishing were not verified. The default Cloudflare bullion routes return a structured disabled response, and the unapproved direct market scraper is off by default.

## Local staff and SQLite

The owner review server binds to loopback and checks Host, same-origin writes, input limits and staff roles. It uses random session tokens with hashed in-memory storage, four-hour expiry and HttpOnly, Secure, SameSite=Strict cookies. The SQLite database remains outside the public build. Tests verified disabled authentication without credentials, sign-in throttling, cookie and expiry handling, cross-origin rejection, role and record isolation, route and input handling, noindex and database persistence. The legacy Netlify farm synchronization route remains closed until authenticated farm-profile ownership is implemented.

The latest npm audit reported zero known advisories. Active credentials and private data belong in ignored files outside the static asset directory. The public CSP still permits existing inline code. Hosted enforcement, browser/OS isolation outside loopback and a production identity backend remain separate verification gates.

The RC4 package was tested on localhost with a disposable staff account. Chromium verified CSP, nosniff and noindex headers, a 403 response for anonymous staff-content access, and literal rendering of markup-like characters in a staff news title. The serverless and SQLite suites also passed role enforcement, cross-origin write rejection, session expiry, throttling and account-scoped farm backups. These checks do not extend to hosted infrastructure or establish complete XSS coverage.

## Local redesign

Local staff activity logs record timestamp, role and a fixed action name. The endpoint only returns the audit list to an administrator. Feedback status updates require authentication and a same-origin request. The local WeatherAPI availability switch requires the administrator role and does not reveal or replace the server secret. It cannot enable bullion or other restricted providers. Tests use temporary accounts and databases.
