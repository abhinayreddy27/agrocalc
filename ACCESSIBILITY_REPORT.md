# Accessibility report

The deployed accessibility tree exposed named navigation, keypad controls, calculator tabs and a language switch. The Ask AgroCalc validation feedback now uses a status role. Existing CSS includes focus-visible styling.

Release-candidate Chromium confirmed that Settings opens from the desktop header and mobile More button. Focus moves to Close Settings, Escape restores focus to the opener, and the selected theme exposes `aria-pressed`. Backup labels and the native file input are keyboard reachable. Staff sign-in has associated form labels and an announced unavailable state. Before and after captures cover settings and staff sign-in. This verification is targeted and does not establish WCAG conformance.

RC2 verified a labelled homepage search box, Normal and Scientific controls, readable Telugu heading at the captured desktop width, a live calculation result, and keyboard focus restoration. Verified document-level overflow across the ten homepage widths. Individual tool control clipping, screen-reader behavior, contrast across all themes and WCAG conformance require further testing.

WCAG 2.2 AA remains unverified. Audit focus order and return, labels on generated form fields, 200% and 400% zoom, contrast in each theme, touch targets, reduced motion, screen reader announcements and Telugu reading order. Production still had English headings after switching languages.


## RC5 browser and accessibility checks

Free axe-core checks covered the homepage, directory, keypad, Paddy, Tiles and Layout in Chromium at 390 px. The initial pass found focusable history actions inside a closed drawer, an unsupported ARIA label on the keypad expression, and insufficient contrast on three homepage timestamps. The history drawer is now inert when closed and returns keyboard focus after Escape. The expression has a named group, status timestamps use the foreground token, and the Tiles form controls have a 44 px mobile minimum height. Adjacent calculator labels are associated with otherwise unlabeled controls on open and after calculator content changes.

Playwright checked keyboard focus, four theme states, persistence and mobile overflow. The five bottom navigation targets measured 48 px on each engine. At 200% document root text size the Chromium homepage had no horizontal overflow. These checks complement automated English and Telugu renders. Full screen-reader coverage, native Telugu editorial validation and formal WCAG 2.2 AA conformance remain open.

The final axe sample had no findings across the six views after the Tiles width input was brought into view. An unscrolled Tiles scan flagged the width input near the viewport edge. Direct measurement in view was 278 × 44 CSS pixels. Both browser logs document the difference. The final Chromium, Firefox and WebKit runs each passed 107 public routes, 107 interactive routes and the offline cache check.
