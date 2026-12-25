# AgroCalc 4.0 — PWA & Offline Functionality Report

## Fixes Implemented
1. **Web App Manifest (`public/manifest.json`):**
   - Fixed the PWA Builder / browser warning on `share_target` by adding `"enctype": "application/x-www-form-urlencoded"` alongside `"method": "GET"` and `title`/`text`/`url` params.
   - Validated `icon-192.png`, `icon-512.png`, maskable icon declarations, screenshots (`screenshot-wide.png`, `screenshot-narrow.png`), and standalone start URL.
2. **Service Worker (`public/sw.js` — `agrocalc-v68`):**
   - Updated `STATIC_ASSETS` precache list to include the new production minified core & tool chunks (`dist/app.min.css?v=68`, `dist/core-bundle.min.js?v=68`, `dist/app-core.min.js?v=68`, `dist/ui-bundle.min.js?v=68`, `dist/app-tools-a.min.js?v=68`, `dist/app-tools-b.min.js?v=68`, `dist/extra-tools.min.js?v=68`, `dist/agri-tools.min.js?v=68`, `dist/exports.min.js?v=68`) alongside core icons and key offline SEO calculator HTML pages.
   - Preserved network-first HTML navigation fallback (`caches.match('./index.html')`) and explicit JSON offline error responses on `/api/*` (`{ ok: false, offline: true, status: 'offline' }`), ensuring `/api/*` never falls back to HTML.
   - Automatic old cache cleanup (`keys.filter(key => key !== CACHE_NAME).map(caches.delete)`) on `activate`.
3. **Update Banner & Reload Guard (`public/js/platform.js`):**
   - Fixed cold-start `controllerchange` self-reload (`hadControllerAtBoot` guard) so users only reload cleanly when clicking **Update Now** on a real version upgrade rather than on initial SW install.
   - Verified iOS Safari installation guidance banner (`Share -> Add to Home Screen`) for non-standalone iOS users.
4. **Offline Calculators & Backup Persistence:**
   - Verified all 110 calculators compute offline with zero server dependency (`tests/regression-71.js`, `tests/v4-qa.test.js`), offline banner toggles cleanly, and AES-GCM encrypted/JSON backup & restore roundtrips preserve calculation history and farm records.

## Verification
- **Headless Chrome SW Check:** Registered `/sw.js` successfully (`active: true`).
- **Remaining Limitation:** iOS Safari push notifications & native Android Play TWA behavior require physical device testing after HTTPS deployment to `https://agrocalcc.pages.dev/`.
