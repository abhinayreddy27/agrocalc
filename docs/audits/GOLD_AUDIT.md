# AgroCalc Gold & Silver Audit (`GOLD_AUDIT.md`)

**Target Page:** `/gold-silver-rates` (`public/gold-silver-rates.html`, `public/js/bullion.js`)  
**Homepage Integration:** `#homepage-bullion-section` (`public/index.html`)  
**In-App Tools:** `tool-gold`, `tool-gold-loan`, `tool-gold-exchange` (`public/app.js`)

## 1. Confirmed Findings & Resolved Bugs

| Issue | Previous Behaviour | Fix Implemented | Status |
|---|---|---|---|
| **Confirmed Manual Rate Provenance Bug** | Typing a manual rate in `#jc-rate` updated `#jc-output` to `Manual Quote` while leaving `#jc-rate-source-badge` above the form showing `Published PM Benchmark`. Same gap in `#gd-r` (`tool-gold`) and `#gl-rate` (`tool-gold-loan`). | Implemented centralized `getProvenanceInfo()` (`published`, `manual`, `cached`, `indicative`, `unavailable`) in `public/js/bullion.js` and provenance sync in `public/app.js`. Typing into `#jc-rate`, `#gd-r`, or `#gl-rate` immediately switches form badge, result summary, PDF/Excel exports, WhatsApp text, and saved history to `Manual Rate`. | **Fixed & Tested** |
| **Unsupported Trade-Body Endorsement & Verification Language** | UI, backend, and tests used `Official IBJA`, `Verified IBJA`, `Officially Verified`, and `IBJA Official Benchmark`. | Removed unsupported branding across `public/`, `functions/api/bullion/`, `netlify/functions/`, and `scripts/`. Renamed page `<title>` & `<h1>` to `Gold & Silver Rates Today \| AgroCalc`, sidebar link to `Gold & Silver`, and added independent-platform disclaimers. | **Fixed & Verified** |
| **916 Gold Mislabeling as KDM** | Purities in `bullion.js`, `app.js`, and SEO scripts labeled 916 gold as `916 KDM`. | Replaced all 916 labels with `Gold 916 (22K BIS)` / `22K BIS Hallmark`. Zero matches remain in `public/`. | **Fixed & Verified** |
| **Default Making / Wastage Assumptions** | `#jc-making` defaulted to `350`, and `#gd-va`/`#gd-mk` defaulted to `10%` and `₹250/g`. | Defaulted optional making charges, wastage `%`, stones/hallmarking charges, and old-gold exchange credits to `0`. | **Fixed & Verified** |
| **Bloated Header & Unit Restrictions** | Heavy gradient hero banner above rates, fixed `10g` / `1kg` only without unit toggle or compact 6-row table. | Redesigned into compact header, unit switcher (`1g`, `8g`, `10g`, `100g`, `1kg`) with exact decimal scaling & 2-decimal `en-IN` formatting, 3 primary cards (`Gold 999`, `Gold 916`, `Silver 999`), and 6-row AM/PM table (`Purity \| AM Rate \| PM Rate \| Rate per gram \| Absolute change \| Percentage change`). Missing PM sessions display `Not Published`. | **Fixed & Verified** |
| **Desktop Jewellery Layout & Tax Split** | Single stacked calculator without explicit CGST/SGST split or optional stones/exchange fields in `/gold-silver-rates`. | Built responsive 2-column `.jewellery-2col` layout, CGST (half GST%) + SGST (half GST%) breakdown, `#064E3B` dark green result box, `[Save] [PDF] [Excel] [WhatsApp]`, and non-duplicate Gold utilities (`Purity Converter`, `Weight Converter`, `Making Charge Compare`, `Purchase History`). | **Fixed & Verified** |
| **Design Token Alignment** | Design tokens lacked dedicated gold/silver palette variables and used `#F6F8F5` ground. | Updated `public/css/tokens.css` (`--bg: #F7F9F7`, `--green: #087F5B`, `--green-deep: #064E3B`, `--gold-accent: #B88719`, `--gold-light: #FFF7DF`, `--silver-accent: #64748B`, `--ink: #172B23`). | **Fixed & Verified** |

## 2. Verification Summary

- `node tests/bullion.test.js`: Passed (exit 0), testing 0-making default, 350/g making, % making + wastage + stones + exchange, manual provenance badge override, `1g`/`8g`/`10g`/`100g`/`1kg` conversions, missing PM session, chart point tap tooltip, unavailable feed state, Telugu localization, and licensed provider config.
- Headless Chromium (`320x568`, `360x800`, `768x1024`, `1440x900`): Passed with 0 overflows, 0 runtime exceptions, dark mode toggle verified, PDF/Excel blob generation verified.
- Remaining operational requirement: Live rate display in production remains `Unavailable Rate` (with working manual entry) until the site owner configures licensed commercial credentials (`BULLION_PROVIDER_URL` + `BULLION_API_KEY`).
