# AgroCalc 3.0 — Accessibility & Telugu Localization Report (`ACCESSIBILITY_REPORT.md`)

**Target Standard:** WCAG 2.2 Level AA  
**Verification Date:** 2026-12-15  

---

## 1. Accessibility Controls Implemented & Verified

| Criterion | Implementation (`public/`) | Verification Status |
|---|---|---|
| **2.4.1 Bypass Blocks** | Added `<a href="#main-workspace" class="skip-link">Skip to main content</a>` targeting `#main-workspace[tabindex="-1"]` | Verified `hasSkipLink: true` in Chrome CDP & `.skip-link:focus` styling in `public/style.css` |
| **2.4.7 Focus Visible** | Global `button:focus-visible, a:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }` | Verified in `public/style.css:53-60` |
| **2.5.8 Target Size (Min)** | Touch controls on `<768px` (`.bottom-nav .nav-item`, `.region-pill`, `.quick-chip`, `.preset-pill`, `.btn-export-pill`) enforce `min-height: 44px` + safe-area inset clearance | Verified in `public/style.css` |
| **2.3.3 Motion & Animations** | Added `@media (prefers-reduced-motion: reduce)` disabling transitions, animations, and smooth scrolling | Verified in `public/style.css` |
| **1.3.1 Info & Relationships** | Fixed checkbox `<label for>` bindings in Scheme Eligibility Checker (`disease-schemes.js`); declarative calculators generate `<label for="ex-...">` (`extra-tools.js`); landmark roles `<aside aria-label>`, `<nav aria-label>`, `<main>`, `<footer/>` | Verified across `index.html`, `disease-schemes.js`, and 9 SEO pages |
| **1.4.4 Resize Text & Sunlight Mode** | Persistent Settings slider scales `--font-scale`; `[data-theme="sunlight"]` switches to pure `#FFFFFF` surface, `#000000` ink, `#064E3B` accent, and crisp high-contrast borders | Verified font scale & theme switching in `regression-71.js` + Chrome CDP |
| **3.3.1 Error Identification** | Invalid numeric inputs trigger `aria-invalid` validation (`regression-71.js`), negative date warnings in Vaddi, and clear `role="status" aria-live="polite"` regions on `#offline-status-banner` & `#ask-assistant-reply` | Verified in `regression-71.js` & Chrome CDP |

---

## 2. Bilingual Telugu (`te`) & English (`en`) Coverage

- **Translation Key Parity:** `164` keys in `I18N.en` and `164` keys in `I18N.te` (`0` missing keys across `153` DOM `data-i18n` elements).
- **Telugu Script Readability:** `html[lang="te"] body, p, li, label, button { line-height: 1.55; }` paired with `Noto Sans Telugu` (fallback `Nirmala UI` / `system-ui`).
- **Calculator & Scheme Translations:** All `110` calculators render complete English and Telugu cards, titles, breakdown headers, and export buttons (`regression-71.js` `[en]` & `[te]` both verified `110/110`); `disease-schemes.js` eligibility cards translate dynamically into Telugu.
- **Voice Input & Fallback:** `#voice-search-btn` invokes `SpeechRecognition` / `webkitSpeechRecognition` when supported by the browser; when unsupported (e.g., Firefox/headless/restricted privacy browsers), search input (`/` shortcut) and Ask AgroCalc EN/Telugu/Tanglish text form provide full zero-blocker keyboard parity.

---

## 3. Known Accessibility Limitations

- **Full Screen-Reader / Contrast Contrast-Ratio Automated Audit (axe-core / NVDA):** Not executed in headless CI; structural semantics, focus styles, reduced-motion, `skip-link`, `<label for>`, and high-contrast themes were verified programmatically and via CSS token design.
- **Secondary Palette Accent Combinations:** Primary `#064E3B` on `#FFFFFF`/`#F7F8F2` and `#FFFFFF` on `#064E3B` provide strong contrast (`>9:1`), whereas custom user-selected themes (`gold`, `neon`) rely on lighter accent hues for decorative borders — users in bright sunlight are recommended to toggle **Sunlight High-Contrast** mode.
