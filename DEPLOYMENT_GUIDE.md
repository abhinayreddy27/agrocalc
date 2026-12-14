# Deployment guide

Use Node 22 or newer. Run `npm ci`, `npm test` and `npm run build`. The latter checks required artifacts. `npm run build:vite` produces optional `dist/` assets and reports that classic scripts are copied instead of bundled.

For the existing Cloudflare Pages architecture, publish `public` and keep `functions` at the repository root. Confirm the existing Pages settings before changing them. Set credential names from [.env.example](.env.example) in the applicable runtime as secrets. Check Mandi with and without valid Agmarknet credentials, and check that API URLs return JSON. Netlify has a separate config and a redirect to the existing Pages domain.

Promote a preview only after fixture tests and browser verifications pass and the owner approves production. For rollback, select the prior successful Cloudflare deployment and verify data availability and service-worker updates with an existing browser profile. The local backup branch points at the unchanged checkout baseline.

### Local production-build browser verification

1. Run `npm run build:vite`, then `node tests/browser-preview.js`.
2. Open `http://127.0.0.1:4173/__verify.html` and select **Run checks**. The loopback-only server supplies API failure fixtures, validates static pages and exercises service-worker behavior against a temporarily disconnected preview server. It is a test tool and lives outside the publish directory.
3. For rollback verification, use a profile carrying the release worker and reload after restoring the preceding deployment. Validate the cached calculator shell, rate source labels and preserved local history before confirming rollback.

The source branch contains the Cloudflare Pages Functions. `dist/` is a static browser-verification artifact. Run the Pages platform build with the repository and its Functions directory for an API-capable release.

The weather route stays unavailable unless `WEATHERAPI_KEY` is set as a server secret. RC2 uses the published free plan's three-day forecast API with linked attribution. If an authorized free-plan key becomes available, validate quota handling, actual observations and geographic match before preview promotion. Existing Netlify staff functions are separate from the Pages runtime. Cloudflare staff publishing and sync require backend configuration and authorized test credentials before verification.

### Optional ownership, analytics and ads configuration

- Search Console URL-prefix verification uses the owner-supplied `google-site-verification` meta tag in `public/index.html`. Retain the existing owner token unless the owner replaces it. The production property must be verified from the owner's account. [Search Console help](https://support.google.com/webmasters/answer/9008080)
- Analytics stays inactive by default. Keep the privacy description aligned with any provider and consent settings approved later. Cloudflare Web Analytics can be configured separately if the owner approves it, with a preview check for the current CSP before production.
- After AdSense approval, supply the owner's actual `ADSENSE_PUBLISHER_ID` and run `node scripts/prepare-ads-txt.js`. The script refuses blank or placeholder values and will not overwrite an existing file. Generating the file does not enable scripts or reveal the hidden ad placements. [Google ads.txt guidance](https://support.google.com/adsense/answer/12171244)


## Cloudflare Pages launch runbook

The accepted RC5 commit is `85f9096`, tagged `agrocalc-3-rc5`. The original backup remains at `backup/agrocalc-pre-3` (`de4315b`). The owner chose local preview only. There is no hosted staging deployment. The current production homepage returns its own canonical URL, and the live sitemap has two URLs and no calculator entries.

### Preview setup after separate authorization

1. In Cloudflare **Workers & Pages**, open the existing AgroCalc Pages project. Confirm the linked repository, production branch, preview branch controls, and Free plan. The intended repository is `abhinayreddy27/agrocalc`, with the repo root as build root, `npm run build` for static verification, `public` as output, and root-level `functions` compiled by Pages. Keep the existing production branch and domain settings. Enable preview builds for `development/agrocalc-3` only if approved. [Branch deployment controls](https://developers.cloudflare.com/pages/configuration/branch-build-controls/)
2. Enter authorized test secrets under **Settings → Variables and Secrets → Preview**. Enter them in the dashboard or approved secret manager. Use test accounts and test data. Keep scraper flags off and optional services unconfigured until their use is approved. If the project uses Git integration, push the development branch only after preview authorization and after checking that branch is excluded from production. Use the immutable deployment URL from the dashboard to record the result. [Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/)
3. Keep production canonical URLs in the generated HTML and sitemap. Verify `X-Robots-Tag: noindex` on preview HTML, including the deployment URL and branch alias. Never add a global noindex rule to the shared production assets. Preview URLs can be public, so use access controls before attaching any private data. [Pages preview behavior](https://developers.cloudflare.com/pages/configuration/preview-deployments/)
4. Test all 107 public pages and corresponding interactive links, plus all 14 mode groups and representative independent examples. Check both languages, three engines and mobile/desktop views. Use a fresh profile and a profile from the previous deployment to check worker update and offline navigation. With synthetic records only, test favorites, history, farm data, backup/restore, PDF, CSV, search and navigation. Check six Pages Functions for JSON, source dates and clear failures. Test headers on HTML, API responses and the service worker separately. Check account quotas and low-volume throttling in staging within an owner-approved request budget. Cloudflare Free documents 500 builds/month and 100,000 shared Workers/Functions requests/day. _headers rules apply to static assets, so confirm Function response headers separately. [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) · [Function limits](https://developers.cloudflare.com/pages/functions/pricing/) · [Header scope](https://developers.cloudflare.com/pages/configuration/headers/)

### Search ownership

- Google Search Console. Add the production URL-prefix property `https://agrocalcc.pages.dev/`. Use the owner’s HTML tag if verification is needed. After the calculator URLs are live, submit `/sitemap.xml` and inspect the homepage and representative calculator URLs. [Google ownership verification](https://support.google.com/webmasters/answer/9008080)
- Bing Webmaster Tools. Import the verified Google property or add the production URL and complete Bing’s verification. Submit the production sitemap if it was not imported. [Bing verification](https://www.bing.com/webmasters/help/add-and-verify-site-12184f8b) · [Bing sitemaps](https://www.bing.com/webmasters/help/Sitemaps-3b5cf6ed)
- Keep analytics and ads disabled. Verify actual property and publisher eligibility with the owner’s account before considering any placement. No approval or eligibility is asserted for the Pages subdomain.

### Android checklist

- [ ] In Chrome, open the preview and choose **Install app** or **Add to Home screen**. Launch it from the home screen.
- [ ] Visit several calculators online. Turn on airplane mode, reopen the installed app and repeat a calculation. Check that unavailable quotes are labeled.
- [ ] Switch to Telugu. Try voice search and read-result aloud. Deny the microphone once to confirm typed search still works. Try one agriculture and one finance calculation.
- [ ] Share a synthetic result through WhatsApp without sending it to someone else. Download PDF and CSV and open both files.
- [ ] Try Light, Dark, AMOLED and Sunlight. Increase Android font size and check search, labels, settings and bottom navigation.
- [ ] Export a backup of synthetic entries. Restore it in a separate test browser/profile and check history, favorites and farm records. Keep the original backup safely stored.

### Release decision and rollback

| Priority | Gate |
| --- | --- |
| Critical | Owner-approved hosted preview, confirmed preview isolation and noindex, hosted route/API/offline smoke, Android smoke, live header and quota behavior, and a recorded last-good deployment. Keep financial and regional estimates properly scoped. |
| Owner-dependent | Cloudflare project access and branch settings, production authorization, provider license and account confirmation, consent for optional integrations, and webmaster verification. Staff and DB sync require a supported backend and separate launch decision. |
| Non-critical | Expand native-language and assistive technology review, check remaining formula branches and regional exceptions, and document live performance after the core launch gates pass. |
| Post-launch | Review optional analytics, publisher eligibility and any credential-backed data feeds if the owner approves them. |

After explicit production approval and passing the hosted gates, merge only the approved commit into the confirmed production branch. Record the active production deployment ID beforehand. Verify the canonical host, sitemap and indexability after deployment. To revert, use the Pages deployment list to roll back to the last successful **production** deployment. Also revert the production branch with an ordinary Git revert so an automated build cannot reintroduce the problem. Verify routing, API state, worker/cache behavior and local data using a previously installed test profile. Preview deployments are not production rollback targets. [Pages rollbacks](https://developers.cloudflare.com/pages/configuration/rollbacks/)

### Verified on the local Pages preview

Wrangler compiled the root Functions and served `public` on `http://127.0.0.1:4210`. All 107 public routes returned HTTP 200 with their expected production canonical and interactive links, and all 107 interactive routes rendered in Chromium. The Telugu home fit a 390 px viewport without horizontal overflow. The service worker controlled the app and a visited calculator reopened after disconnecting the browser. Static CSP, nosniff, and service-worker cache policy were observed.

No test credentials were configured. Weather returned 503 unconfigured and 400 for invalid coordinates. Mandi returned structured unconfigured JSON. Both bullion endpoints returned 503 disabled. Image guidance returned structured unconfigured JSON and rejected a null request with 400. FX returned live provider JSON in the local sample and reported bullion disabled. Hosted noindex, host rate limits, live credentialed flows and physical-device installation remain unverified.

The launch preparation restricts the currency converter to a provider quote, a saved provider quote, a user-entered rate, or same-currency arithmetic. It removes the fictional timestamp and stops offering a conversion when its quote is missing. Gold savings presets are explicitly estimates. This preserves manual calculation and avoids implying an unavailable feed is live.

### WeatherAPI preview secret and acceptance checks

The Pages Functions binding is **`WEATHERAPI_KEY`**. When a hosted preview is separately authorized, open **Workers & Pages → AgroCalc → Settings → Variables and Secrets**, select **Preview**, and add the key as an encrypted secret. Do not enter the key under Production or paste it into chat, shell commands, source, or screenshots. The owner should verify that the account is on the Free plan before enabling the binding. The adapter requests three days with no paid endpoints, and preserves linked provider attribution. [Pages secret bindings](https://developers.cloudflare.com/pages/functions/bindings/#secrets) · [WeatherAPI Free plan](https://www.weatherapi.com/pricing) · [WeatherAPI attribution](https://www.weatherapi.com/docs/attribution/)

With the authorized preview ready, test one district name, one village with its district included, one browser GPS lookup and one invalid name. Check matched place, observation time, temperature, humidity, precipitation and wind. Switch to Telugu and confirm conditions in both the observation and the forecast. Repeating a place lookup should reuse the five-minute cache. Check rate-limit and quota states with simulated responses. Use ordinary low-volume requests on the live account. GPS results are excluded from shared caching and persistent weather storage.

### Staff and farm synchronization after public launch

Staff sign-in and cloud synchronization stay disabled on Pages. The public calculator launch can use the existing device-local farm records and backup/restore. The legacy Netlify handlers and PostgreSQL migrations are separate implementations and do not run on Cloudflare Pages.

Pages Functions can bind to D1 on Workers Free. Official limits currently include 5 million rows read and 100,000 rows written per day with 5 GB total storage. A separate project phase should implement and test an identity-backed staff route with server-side roles, and separately authorize each farm record against its owner. Use distinct preview and production bindings, indexed queries, bounded writes, audit and restore tests, and explicit handling when free-tier limits are reached. No database or staff access resource was created for this preview. [Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/) · [D1 Free limits](https://developers.cloudflare.com/d1/platform/pricing/)

### Owner review on localhost

From the source directory, run the following with Node 22.18 or later and open [AgroCalc on localhost](http://127.0.0.1:4211/).

```powershell
npm ci
npm run build:vite
$env:AGRO_LOCAL_PORT = '4211'
npm run dev:local
```

- Create an ignored `.env.local` in the source directory and privately set `WEATHERAPI_KEY` for live weather. Leave it unset until the account and plan authorize the intended use. Restart the local server after editing the file. WeatherAPI lists 100,000 calls per month, 10 requests per second and a three-day forecast on Free. Free terms require source credit, limit a key to one application and prohibit selling the underlying data. AgroCalc includes provider credit. [Pricing](https://www.weatherapi.com/pricing) · [Terms](https://www.weatherapi.com/terms)
- To test the [staff dashboard](http://127.0.0.1:4211/?view=admin), set `AGRO_LOCAL_ADMIN_PASSWORD` and optionally `AGRO_LOCAL_EDITOR_PASSWORD`. Use separate, strong passwords of at least 16 characters. The usernames are `admin` and `editor`. Staff sessions expire and sign-in stays disabled without a valid configuration.
- The app saves staff articles, feedback, inactive content records and authenticated farm snapshots in `.agrocalc-local/agrocalc.sqlite`. Save a farm snapshot, download it from Farm Manager, then use normal **Import Backup** in a separate browser profile to test recovery. Browser data is scoped to the exact origin. Use the app export and restore controls to transfer existing records from another port.
- To roll back locally, stop the server, retain `.env.local`, and back up the closed SQLite database and app data. Rebuild and restart the previous known-good source in its own checkout. Keep the current SQLite backup available for this local version. The localhost server is for owner review and is bound to loopback.
- Hosted deployment is paused. The earlier preview and production procedures apply only after fresh owner authorization. Keep hosted staff and farm synchronization disabled until a separate identity and ownership backend passes staging tests. Record the currently active production deployment before any future release so it can be restored independently of the local SQLite database.

For local configuration, copy `.env.example` to `.env.local` and edit it on your computer. Fill in only the features you want to enable:

```dotenv
WEATHERAPI_KEY=
AGRO_LOCAL_ADMIN_PASSWORD=
AGRO_LOCAL_EDITOR_PASSWORD=
```

SQLite creates its file automatically on first startup. Use **My Farm → Export JSON** to back up device records, including debts and payments. Use **Import JSON/CSV** with the JSON backup to restore the full set. For a local database snapshot, sign in as staff first, then use **Save local snapshot** and **Download database backup**. For a full SQLite backup, stop the local server before copying the database and store the copy privately. Browser favorites, history and settings have a separate export in Settings.

The redesigned local build uses the same URL and browser origin. Its SQLite startup only adds the activity and feature tables, leaving existing tables and records intact. For local rollback, export browser records, close the server and save the database and ignored environment file privately before rebuilding the previous known-good Git checkout. Continue using the same localhost address to access existing browser data. The production rollback steps above require separate owner approval.

## Production deployment on 14 December 2026

- The approved preview at [f7f9cc08.agrocalcc.pages.dev](https://f7f9cc08.agrocalcc.pages.dev/) was uploaded directly to the `main` branch of the existing `agrocalcc` Cloudflare Pages project. Production is [agrocalcc.pages.dev](https://agrocalcc.pages.dev/), with deployment [67cea788](https://67cea788.agrocalcc.pages.dev/).
- Verified all 107 canonical public calculator pages and all 107 interactive routes. Mobile Tractor calculation, offline Vaddi, service-worker activation, production indexability, preview noindex, and production security headers passed. Weather and Mandi returned unconfigured responses. The hosted bullion benchmark returned disabled. The local IBJA retail feed did not ship with Pages Functions.
- The previous production deployment is [7c51ab9a](https://7c51ab9a.agrocalcc.pages.dev/). If rollback is required, open the project's Deployments list in Cloudflare, select that deployment, and choose **Rollback to this deployment**. Recheck the production homepage, a calculator and the service worker afterward. [Cloudflare Pages rollback instructions](https://developers.cloudflare.com/pages/configuration/rollbacks/)
