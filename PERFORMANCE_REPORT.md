# Performance report

No comparable field or lab performance baseline has been captured. Vite timings and gzip output are build measurements. They do not establish loading or interaction performance.

Source asset sizes were measured against `de4315b`, with LF line endings and Node gzip defaults.

| Asset | Baseline bytes | Current bytes | Baseline gzip bytes | Current gzip bytes |
| --- | ---: | ---: | ---: | ---: |
| public/index.html | 87,069 | 87,128 | 17,639 | 17,648 |
| public/app.js | 957,789 | 957,951 | 193,798 | 193,946 |
| public/js/calc-shell.js | 79,863 | 82,759 | 19,179 | 20,207 |

The Mandi widget and Cloudflare handler now use bounded request times. Measure LCP, INP and CLS on the same production and preview device profiles before setting release targets. Track transferred bytes for the entry pages and classic scripts separately.

### Workspace follow-up

One uncached local Vite HTTP sample returned 200 for both the home document and the Dharani landing page. The home document transferred 90,205 bytes in 9.67 ms. Dharani transferred 2,313 bytes in 3.37 ms. These figures measure loopback HTTP only, excluding CSS, JS, fonts, browser rendering and service-worker caching. Local Vite built the shared workspace stylesheet at approximately 2.07 kB gzip. No comparable cross-device Core Web Vitals run was recorded.

### Release-candidate browser sample

Chromium 159 reported **173 ms** to DOMContentLoaded, **259 ms** to load, and **90,895 bytes** transferred for the home document. This is one localhost navigation of the production build in the browser verification frame, with API fixtures and a return browser context. The transfer size is for the document only. No production LCP, INP or CLS comparison was measured.

The final Signature RC2 run reported **272 ms** to DOMContentLoaded, **353 ms** to load, and **93,676 bytes** for the home document. It used the same local browser harness and API failure fixtures. The figures are single-run measurements and cannot establish a performance regression or improvement. Core Web Vitals and real-device network performance remain unmeasured.

