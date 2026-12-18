# AgroCalc Layout & Calculator Redesign Report

**Target App:** `https://agrocalcc.pages.dev/` (Local Cloudflare Pages preview verified on branch `feat/agrocalc-4.0`)  
**Verified Scope:** All **110 unique calculators** across **8 logical categories** (`24 + 7 + 32 + 5 + 14 + 20 + 2 + 6 = 110`), Desktop & Mobile viewports (`320x568`, `360x640`, `360x800`, `390x844`, `412x915`, `768x1024`, `1366x768`, `1440x900`, `1920x1080`), Light & Dark modes, English & Telugu.

---

## 1. Major Architectural & UX Problems Fixed

1. **Separated Home & All Calculators Directory Views:**
   - Before: Home (`11,234 px` scroll height on desktop) displayed the main calculator alongside stacked directory sections, duplicate chips, and pushed `#category-tools-view` below the homepage bento.
   - After: `#view-dashboard` renders ONLY the clean Home workspace (`2,333 px` at `1366x768` — Row 1 55/45 Calculator + Summaries, Row 2 Popular Calculators, Row 3 Browse by 8 Categories, Row 4 Recently Used & Favorites, Row 5 Ask AgroCalc). Clicking **All Calculators** or any Category hides `#view-dashboard` and opens `#view-all-tools` at `y = 0`. Opening a calculator hides both Home and Directory and restores previous category/search/scroll on Back.
2. **Eliminated Duplicate Gold Display & Unsupported Verification Wording:**
   - Removed the duplicate Gold 24K tile inside `#live-rates-bar` (`Village Weather | Mandi Prices | USD to INR`) so Gold & Silver (`Gold 24K`, `Gold 22K`, `Silver 999`, `View all rates`) displays cleanly once on Home.
   - Removed `"Official IBJA"`, `"IBJA Verified Live"`, `"Officially Verified"`, and `"IBJA Verified"` claims across `public/js/bullion.js`, `public/app.js`, `public/gold-silver-rates.html`, and `scripts/seo-registry.js`, distinguishing published benchmark, cached reference, and manual local quote.
3. **Redesigned All Calculators Directory & Compact Horizontal Cards:**
   - Re-assigned all **110 unique calculators** into 8 non-overlapping categories (`Farm & Crops: 24`, `Land & Property: 7`, `Money & Loans: 32`, `Gold & Silver: 5`, `Home & Construction: 14`, `Everyday & Conversions: 20`, `Health: 2`, `Math & Science: 6`; sum = **110**).
   - Replaced tall square cards and arrows with compact horizontal cards (`14-16px` padding, left category-colored SVG icon badge, bold title, concise 1-2 line description, right `44px` favorite star `☆`/`★`), responsive `1/2/3/4` grid columns + persistent `Grid | List` toggle, live search, `[All | Favorites | Recently Used]` scope tabs, Category `<select>` + scrollable chips, Sort A-Z, and empty state Reset.
4. **Fixed Main Calculator, Individual Calculator Toolbar & Loan EMI Presets:**
   - Main calculator fits comfortably on `360x800` above the bottom navigation (`keypad bottom = 593px` vs `bottom nav top = 740px`, `0` overlap, `max-width: 600px` desktop).
   - Fixed `setPreset()` and `renderLoanTool` (`#ln-a`, `#ln-r`, `#ln-y`, `#ln-extra`, `#ln-type` live listeners + synchronous `.btn-calc-large` wiring in `calc-shell.js`): Loan EMI opens immediately with `₹21,696 / mo`, updates to `₹24,618 / mo` on clicking `15 Yrs`, and consolidates action buttons into one `[Save] [Share] [Download ▼] [More]` toolbar (hiding redundant per-tool title headers and `.output-actions-row` / `.tool-action-trio`).

---

## 2. Viewport, Search, Telugu & Dark Mode Verification Summary

| Viewport | Mobile / Desktop | Horizontal Overflow | Home Scroll Height | Calc Keys vs Bottom Nav (`360x800+`) |
|---|---|---|---|---|
| 320x568 | Mobile/Tablet | 0px Overflow (Pass) | 4806px | Scrollable (593px / nav 507px) |
| 360x640 | Mobile/Tablet | 0px Overflow (Pass) | 4458px | Scrollable (593px / nav 580px) |
| 360x800 | Mobile/Tablet | 0px Overflow (Pass) | 4458px | Fits cleanly (593px < 740px) |
| 390x844 | Mobile/Tablet | 0px Overflow (Pass) | 4278px | Fits cleanly (593px < 784px) |
| 412x915 | Mobile/Tablet | 0px Overflow (Pass) | 4288px | Fits cleanly (603px < 855px) |
| 768x1024 | Mobile/Tablet | 0px Overflow (Pass) | 3348px | Desktop (No bottom nav) |
| 1366x768 | Desktop | 0px Overflow (Pass) | 2333px | Desktop (No bottom nav) |
| 1440x900 | Desktop | 0px Overflow (Pass) | 2343px | Desktop (No bottom nav) |
| 1920x1080 | Desktop | 0px Overflow (Pass) | 2274px | Desktop (No bottom nav) |

- **Directory Check:** Home hidden=true, Directory active=true, Total unique tools=110, Sum of 8 categories=110.
- **Search / Favorites / Back Restoration:** Vaddi search matched 3 tools, Favorite star toggle=true, Back button restored directory & active `farm` filter=true.
- **Loan EMI & Toolbar Consolidation:** Initial EMI=₹21,696 / mo, 15 Yrs Preset=₹24,618 / mo, Single Action Bar=1, Old duplicate actions hidden=true.
- **Telugu + Dark Mode:** `lang="te"`, `data-theme="dark"`, quick tile `"గ్రామ వడ్డీ లెక్కింపు (Vaddi)"`, overflow=false.
- **Automated Test Suites (`npm run build && npm test`):** Passed all 9 suites (`test_new_tools.js`, `formulas.test.js`, `regression-71.js`, `functions.test.js`, `bullion.test.js`, `edge-cases.test.js`, `security.test.js`, `seo-and-farm.test.js`, `v4-qa.test.js`).

---

## 3. Complete 110-Calculator Audit Matrix

| # | Calculator Name | Calculator ID | Category | Desktop (`1366x768`) | Mobile (`360x800`) | Calculation Test | Issues Fixed | Remaining Issues |
|---|---|---|---|---|---|---|---|---|
| 1 | Village Monthly Interest (Vaddi) | `tool-vaddi` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 2 | Daily Loan / Meter Vaddi | `tool-meter-vaddi` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 3 | Crop Fertilizer NPK Dosage | `tool-fertilizer` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 4 | Pesticide & Spray Pump Dosage | `tool-spray` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 5 | Telangana Paddy & Rice Mill Yield | `tool-paddy` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 6 | Grain Kata, Moisture Cut & Hamali | `tool-kata` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 7 | Cotton & Mirchi Market Kaata Deduction | `tool-mirchi` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 8 | Cotton (Kapas) Yield & Revenue | `tool-cotton` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 9 | Dharani Land Unit Converter | `tool-dharani` | Land & Property | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 10 | Borewell Drilling & Casing Cost | `tool-borewell` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 11 | TSMIP Drip & Sprinkler Subsidy | `tool-drip` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 12 | Livestock Live Weight & Meat Yield | `tool-livestock` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 13 | Tractor, JCB & Harvester Rent | `tool-tractor` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 14 | Plot Area & Registration Breakdown | `tool-plot` | Land & Property | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 15 | Layout Plotting & Road Deduction | `tool-layout` | Land & Property | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 16 | Gram Panchayat & House Property Tax | `tool-house-tax` | Land & Property | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 17 | Irregular 4-Sided Land Survey | `tool-survey` | Land & Property | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 18 | Monthly Milk Dairy Bill | `tool-dairy` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 19 | Cattle & Buffalo Daily Feed & Profit | `tool-cattle-feed` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 20 | Land Leveling & Soil/Murrum Filling | `tool-leveling` | Land & Property | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 21 | Joint Land Partition & Family Shares | `tool-land-partition` | Land & Property | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 22 | KCC Farmer Crop Loan (4% Interest) | `tool-agri-loan` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 23 | Rythu Bharosa & Paddy Bonus Estimator | `tool-rythu-bharosa` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 24 | Cold Storage & Warehouse Pledge | `tool-cold-storage` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 25 | Rainwater Harvesting Potential | `tool-rainwater` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 26 | Crop Sowing-to-Harvest Calendar | `tool-crop-calendar` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 27 | Vermicompost & Silage Pit Volume | `tool-compost-pit` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 28 | PMFBY Crop Insurance & Claim Estimator | `tool-pmfby-insurance` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 29 | Seed Rate & Germination Calculator | `tool-seed-rate` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 30 | Irrigation & Crop Water Requirement | `tool-irrigation` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 31 | Crop Profit & Break-Even Estimator | `tool-crop-profit` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 32 | Plant Population & Spacing Calculator | `tool-plant-population` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 33 | Machinery & Farm Labour Expense | `tool-machinery-labour` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 34 | Daily-Life Price Comparison – Which Is Cheaper? | `tool-price-compare` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 35 | Gold & Silver Jewellery Billing | `tool-gold` | Gold & Silver | Pass | Pass | Pass | Removed unsupported IBJA Verified wording across cards/badges; unified summary & local manual quote attribution | None |
| 36 | Old Gold Exchange & Melting Loss | `tool-gold-exchange` | Gold & Silver | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 37 | Gold Chit Monthly Savings Scheme | `tool-gold-chit` | Gold & Silver | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 38 | Gold Loan / Girvi (75% RBI LTV) | `tool-gold-loan` | Gold & Silver | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 39 | Chit Funds Calculator (Members & Funder) | `tool-chit` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 40 | Post Office 5-Year RD | `tool-post-office` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 41 | Sukanya Samriddhi Yojana (SSY) | `tool-ssy` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 42 | GST & Sales Tax (Add / Remove) | `tool-gst` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 43 | Loan EMI & Mortgage Calculator | `tool-loan` | Money & Loans | Pass | Pass | Pass | Attached live input/change listeners + synchronous setPreset() recalculation; removed duplicate actions; consolidated toolbar | None |
| 44 | Flat vs Reducing APR & Personal Loan | `tool-flat-loan` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 45 | PM Mudra Small Business Loan (PMMY) | `tool-mudra` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 46 | Car & Bike Loan On-Road & EMI | `tool-car-loan` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 47 | Bank Fixed Deposit (FD) | `tool-fd` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 48 | Bank Recurring Deposit (RD) | `tool-bank-rd` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 49 | Indian Salary In-Hand (Take-Home) | `tool-salary` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 50 | Multi-Buy Deal Check (3 for ₹199) | `tool-multi-buy` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 51 | Grocery Market Bill | `tool-grocery` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 52 | House Construction Estimator | `tool-house` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 53 | Concrete Mix Material Estimator | `tool-concrete` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 54 | Boundary Wall & Wire Fencing | `tool-fencing` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 55 | Electricity (Power) Bill | `tool-power` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 56 | Rooftop Solar & PM Surya Ghar Subsidy | `tool-solar` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 57 | Home Appliance Wattage & Units Audit | `tool-appliances` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 58 | Water Bill (Domestic & Commercial) | `tool-water-bill` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 59 | Water Tank Capacity & Motor Time | `tool-water` | Home & Construction | Pass | Pass | Pass | Added output-card class & consolidated result action bar for tank volume & pump fill estimation | None |
| 60 | Indian Number to Words (Rupees) | `tool-words` | Everyday & Conversions | Pass | Pass | Pass | Added output-card class on result container for 2-column desktop split & consolidated action toolbar | None |
| 61 | Tiles Flooring & Skirting | `tool-tiles` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 62 | Wall Paint & Putty Estimator | `tool-paint` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 63 | Income Tax Comparator (New vs Old) | `tool-income-tax` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 64 | PPF Calculator (15-Yr + Extensions) | `tool-ppf` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 65 | EPF Retirement Corpus Calculator | `tool-epf` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 66 | NPS Pension & Corpus Calculator | `tool-nps` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 67 | Lumpsum Mutual Fund Calculator | `tool-lumpsum` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 68 | Step-Up SIP Calculator | `tool-stepup-sip` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 69 | SWP (Systematic Withdrawal Plan) | `tool-swp` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 70 | HRA Tax Exemption Calculator | `tool-hra` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 71 | Gratuity Calculator | `tool-gratuity` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 72 | SGB / Digital vs Physical Gold | `tool-sgb-gold` | Gold & Silver | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 73 | Business Break-Even Calculator | `tool-break-even` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 74 | Wall Plastering & Mortar Calculator | `tool-plaster` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 75 | Steel / Rebar Weight Calculator | `tool-rebar` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 76 | Inverter & Battery Backup Calculator | `tool-inverter` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 77 | AC Tonnage & Cooling Estimator | `tool-ac-ton` | Home & Construction | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 78 | Loan Offer Comparator (A vs B) | `tool-loan-compare` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 79 | Discount & Final Price Calculator | `tool-discount` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 80 | PM-KUSUM Solar Agri Pump Subsidy | `tool-kusum-pump` | Farm & Crops | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 81 | PPF (15-Yr) & NPS Pension Planner | `tool-ppf-nps` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 82 | CGPA / SGPA to Percentage & Marks | `tool-cgpa-marks` | Math & Science | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 83 | EV vs Petrol Vehicle Running Cost | `tool-ev-vs-petrol` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 84 | Standard & Scientific Calculator | `tool-calc` | Math & Science | Pass | Pass | Pass | Constrained max-width 600px, tightened mobile key heights for 360x800 fit, removed duplicate Sci panel buttons | None |
| 85 | SIP & Compound Wealth Planner | `tool-sip` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 86 | Profit, Margin & ROI | `tool-margin` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 87 | Percentage & Discount | `tool-percentage` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 88 | Universal Unit Converter | `tool-converter` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 89 | Fuel Trip Cost & Splitter | `tool-fuel` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 90 | Restaurant Bill & Tip Splitter | `tool-restaurant` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 91 | Speed, Distance, Time & Pace | `tool-speed` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 92 | Time Difference & Clock Hours | `tool-time-diff` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 93 | Date Duration & Age Calculator | `tool-date-calc` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 94 | Work Shift & Overtime Pay | `tool-work` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 95 | Body Mass Index (BMI) & Ideal Weight | `tool-bmi` | Health | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 96 | Daily Calorie Needs & TDEE Planner | `tool-calorie` | Health | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 97 | Statistics & Data Analysis | `tool-stats` | Math & Science | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 98 | 2D Area & 3D Volume Geometry | `tool-geom` | Math & Science | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 99 | Global Currency Converter | `tool-currency` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 100 | Vehicle Mileage & Fuel Economy | `tool-fuel-economy` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 101 | Digital Storage (Data) | `tool-storage` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 102 | Temperature Converter | `tool-temp` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 103 | Liquid & Volume Converter | `tool-volume` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 104 | Weight & Mass Converter | `tool-weight` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 105 | ROI & CAGR Calculator | `tool-roi` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 106 | Fraction, Ratio & Proportion | `tool-fraction-ratio` | Math & Science | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 107 | Number Base & Roman Converter | `tool-number-base` | Math & Science | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 108 | Group Expense Splitter | `tool-group-split` | Everyday & Conversions | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 109 | Compound Interest Calculator | `tool-compound` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |
| 110 | Lump Sum & CAGR Return Calculator | `tool-cagr` | Money & Loans | Pass | Pass | Pass | Unified 8-cat directory card, category SVG badge, single top bar, consolidated action toolbar & reactive calc lifecycle | None |

---

## 4. Remaining Notes & Deployment Status
- On very short portrait screens (`320x568` and `360x640`), the Normal calculator extends to `y=593px` so scrolling `~13px–86px` is available smoothly with zero horizontal overflow; standard `360x800+` viewports fit the complete keypad + Copy/Share row cleanly above the bottom navigation bar.
- Changes are verified locally on branch `feat/agrocalc-4.0` and have **not** been pushed or deployed to production pending your approval.