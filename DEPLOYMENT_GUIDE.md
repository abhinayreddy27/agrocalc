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

