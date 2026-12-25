# AgroCalc 4.0 — Calculator Validation Report

## Scope
Validated all **110 unique calculators** across Telangana Regional, Indian Financial/Tax/Bullion, Construction, and International Utility categories in both **English (`en`)** and **Telugu (`te`)** locales.

## Verification Coverage
1. **Formula Accuracy (`tests/formulas.test.js`, `tests/test_new_tools.js`, `tests/v4-qa.test.js`):**
   - **Village Vaddi & Meter Vaddi:** ₹1,00,000 @ ₹2/100/mo for 6m 15d = ₹1,13,000; ₹50,000 @ ₹2 for 8m = ₹58,000.
   - **Loans & Banking:** Reducing EMI (`₹10L @ 12% 1yr = ₹88,849/mo`), Flat-to-Reducing APR (`10% flat 12m = 17.97%`), FD/RD quarterly compounding (`FD ₹1,08,243`, `RD ₹62,311`), SSY, Post Office RD, Mudra, Car Loan, KCC Crop Loan (`2 Ac Paddy -> ₹90,000 @ 4% = ₹3,600`).
   - **SIP, Lumpsum & SWP:** Annuity-due SIP (`₹10,000/mo 10y @ 12% = ₹23,23,391`) + fixed `0%` rate linear case (`0/0` NaN eliminated).
   - **Gold Billing & GST:** `916` Gold 10g @ `₹1,46,173` + 0 making + 3% GST (`1.5% CGST + 1.5% SGST`) = `₹1,50,558.19`; GST add/remove (`₹10,000 <-> ₹11,800 @ 18%`).
   - **Telangana Land & Agri:** `1 Acre = 40 Guntas = 4,840 Gajalu` (`1 Gunta = 121 Gajam`), Grain Kata moisture cut (`4000 kg -> 37.50 Qtl` net above 17%), Paddy Yield (`100 bags × 40 kg` w/ `580g` tare = `39.42 Qtl` -> `₹88,954`), Cotton CCI Kaata, Mirchi Kaata, NPK Fertilizer, Spray Pump, Seed Rate, Irrigation, Plant Population, Crop Profit, PMFBY (`₹2,000` farmer share), Rythu Bharosa (`₹12,000/ac/yr`), and Geometry box volume (`r * r * h`).
2. **Edge-Case Fuzzing (`tests/edge-cases.test.js`, `tests/v4-validation.test.js`):**
   - Verified all 33 declarative `extra-tools.js` calculators + core calculators on zero, empty, negative, decimal, large (`1 Cr`), and `0%` inputs — zero `NaN`, `Infinity`, or `undefined` outputs across all 110 tools.
3. **Disclaimers, Worked Examples & Explanations:**
   - Expanded `INDICATIVE_DISCLAIMER_TOOLS`, `HEALTH_DISCLAIMER_TOOLS`, and `AGRI_DISCLAIMER_TOOLS` in `public/js/core.js` so health (`BMI`, `Calorie`), finance/tax, and agriculture calculators display domain-specific EN & TE disclaimers.
   - Verified formula explanation collapsibles (`<details class="formula-explain-box">`), Copy, WhatsApp Share, PDF/Excel receipt exports, Save to History, and Save to My Farm across tool views.
4. **Telugu Localization:**
   - Translated 12 previously English-only `<label>` forms (`tool-survey`, `tool-dairy`, `tool-salary`, `tool-house`, `tool-fencing`, `tool-power`, `tool-water-bill`, `tool-percentage`, `tool-converter`, `tool-restaurant`, `tool-work`, `tool-geom`), `tool-vaddi` result breakdowns, `agri-tools.js` tables, and `extra-tools.js` hero/metric/receipt strings (`EXTRA_TE_MAP` + `trExtraLabel`).

## Limitations & Recommendations
- Some third-order formula step prose strings in `extra-tools.js` (`res.formula`) remain concise alphanumeric equations alongside the Telugu label `'లెక్కింపు విధానం:'` (`Step-by-Step Breakdown:`); expanding full sentence-level Telugu formula prose per calculator in `extra-tools.js` can further enhance elderly farmer readability.
