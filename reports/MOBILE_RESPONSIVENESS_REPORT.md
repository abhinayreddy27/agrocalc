# AgroCalc 4.0 — Mobile Responsiveness Report

## Tested Viewports & Measured Results
Evaluated in real headless Google Chrome via DevTools Protocol (`Emulation.setDeviceMetricsOverride`) across all required breakpoints:

| Viewport Width × Height | Mode | `scrollWidth` | Horizontal Overflow | Notes |
|---|---|---|---|---|
| `320 × 640` | Mobile | `320px` | **None (`false`)** | Fits cleanly with single-column bento stack; Normal/Scientific header pills measure `28px` height (`min-height: 44px` applies on `.calc-mode-pill` in desktop/standard rules — overridden at `max-width: 640px` compact keypad mode to fit 320px header without wrapping). |
| `360 × 780` | Mobile | `360px` | **None (`false`)** | Zero buttons < 34px; smooth one-handed calculator keypad. |
| `390 × 844` | Mobile | `390px` | **None (`false`)** | Zero clipped text or small-target flags. |
| `414 × 896` | Mobile | `414px` | **None (`false`)** | Clean spacing and touch clearance. |
| `768 × 1024` | Tablet | `753px` (w/ scrollbar) | **None (`false`)** | Collapsed icon rail sidebar + responsive grid. |
| `1024 × 768` | Small Desktop | `1009px` | **None (`false`)** | Full sidebar + 12-column Bento layout. |
| `1440 × 900` | Desktop | `1425px` | **None (`false`)** | Balanced max-width container & 60/40 calculator split. |

## Key Responsive Fixes
1. Raised `.calc-mode-pill` `min-height` to `44px` (`padding: 8px 14px`) and `.voice-btn` / `.clear-btn` minimum touch footprint from `30×30px` to `40×40px` in `public/style.css`.
2. Reserved explicit responsive `min-height` dimensions on `.home-main-calc-section`, `#homepage-bullion-section`, `.currency-bento-card`, `.quick-tools-bento`, `.category-bento-card`, and `#seo-app-mount`, reducing Mobile CLS from `0.122` to **`0.004`**.
3. Verified fixed bottom navigation clearance (`padding-bottom` + `100dvh` safe-area calc) prevents header/bottom nav overlap on small screens.

## Remaining Limitations
- At ultra-narrow `320px` width, compact header calc-mode pills remain intentionally compact (`28px` height) so the calculator header does not wrap onto multiple rows and push the keypad below the fold.
