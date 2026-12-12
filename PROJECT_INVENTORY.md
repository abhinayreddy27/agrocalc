# Project inventory

The checked-out source baseline is `de4315b`. The received ZIP is retained and `backup/agrocalc-pre-3` points at the clone's baseline. Work is in `development/agrocalc-3`.

| Area | Location |
| --- | --- |
| Calculator catalog and web routes | [public/index.html](public/index.html), [public/gold-silver-rates.html](public/gold-silver-rates.html) |
| Calculation dispatch, inline templates, translations | [public/app.js](public/app.js), including `I18N` and inline locale branches |
| Search, categories, calculator wrapper, settings | [public/js/calc-shell.js](public/js/calc-shell.js), [public/js/core.js](public/js/core.js) |
| Extended calculations and export | [public/js/agri-tools.js](public/js/agri-tools.js), [public/js/extra-tools.js](public/js/extra-tools.js), [public/js/price-compare.js](public/js/price-compare.js), [public/js/exports.js](public/js/exports.js) |
| Farm, weather, market, scheme, disease, news and staff screens | [public/js](public/js) and legacy sections in `app.js` |
| CSS and icons | [public/style.css](public/style.css), [public/css/tokens.css](public/css/tokens.css), [public/js/icons.js](public/js/icons.js) |
| PWA and persistence | [public/sw.js](public/sw.js), [public/manifest.json](public/manifest.json), [public/js/db.js](public/js/db.js), localStorage, Cache Storage and browser IndexedDB |
| API, storage, staff permissions | [Cloudflare and Netlify endpoint inventory](API_DOCUMENTATION.md), [Netlify SQL migrations](netlify/database/migrations) |
| Package dependencies | Netlify database and functions. Development tooling uses esbuild, jsdom and Vite. See [package.json](package.json). |
| Quality and deployment | [tests](tests), [scripts/verify-build.js](scripts/verify-build.js), [netlify.toml](netlify.toml), [vite.config.mjs](vite.config.mjs), [public/_headers](public/_headers) |

## Calculator cards

107 unique IDs from the initialized dashboard.

Each existing `tool-<slug>` has a public `/calculators/<slug>/` page that opens the same tool at `/#/<slug>`. [The generator catalog](scripts/calculator-catalog.json) contains the English and Telugu titles and descriptions. The regression suite compares its keys against the live tool catalog in both locales.

### Related modes

| Group | Existing tool IDs, with the `tool-` prefix omitted |
| --- | --- |
| Land | dharani, plot, land-partition, survey, layout, leveling |
| Interest | vaddi, meter-vaddi, compound |
| Loans | loan, loan-compare, flat-loan, car-loan, agri-loan, mudra |
| Gold | gold, gold-exchange, gold-chit, gold-loan, sgb-gold |
| Crops | paddy, kata, mirchi, cotton, crop-profit, crop-calendar |
| Farm inputs | fertilizer, spray, seed-rate, irrigation, plant-population |
| Construction | house, concrete, paint, plaster, rebar, tiles, fencing |
| Electricity | power, appliances, inverter, ac-ton |
| Business | break-even, margin, roi, discount, percentage |
| Investments | sip, stepup-sip, swp, lumpsum, cagr, fd, bank-rd, post-office, ppf, epf, nps, ppf-nps, ssy |
| Units | converter, weight, volume, temp, storage |
| Date and time | date-calc, time-diff, work |
| Vehicles | fuel, fuel-economy, speed |
| Solar and pumps | solar, kusum-pump, drip |

This is a navigation consolidation. For example, CAGR and lump-sum tools overlap, but the broader lump-sum/CAGR tool and dedicated mutual-fund tool still keep their existing calculation flows. Exact formula parity and safe duplicate retirement remain open.

### Catalog

- AC Tonnage & Cooling Estimator (tool-ac-ton)
- KCC Farmer Crop Loan (4% Interest) (tool-agri-loan)
- Home Appliance Wattage & Units Audit (tool-appliances)
- Bank Recurring Deposit (RD) (tool-bank-rd)
- Body Mass Index (BMI) & Ideal Weight (tool-bmi)
- Borewell Drilling & Casing Cost (tool-borewell)
- Business Break-Even Calculator (tool-break-even)
- Lump Sum & CAGR Return Calculator (tool-cagr)
- Standard & Scientific Calculator (tool-calc)
- Daily Calorie Needs & TDEE Planner (tool-calorie)
- Car & Bike Loan On-Road & EMI (tool-car-loan)
- Cattle & Buffalo Daily Feed & Profit (tool-cattle-feed)
- Chit Funds Calculator (Members & Funder) (tool-chit)
- Cold Storage & Warehouse Pledge (tool-cold-storage)
- Vermicompost & Silage Pit Volume (tool-compost-pit)
- Compound Interest Calculator (tool-compound)
- Concrete Mix Material Estimator (tool-concrete)
- Universal Unit Converter (tool-converter)
- Cotton (Kapas) Yield & Revenue (tool-cotton)
- Crop Sowing-to-Harvest Calendar (tool-crop-calendar)
- Crop Profit & Break-Even Estimator (tool-crop-profit)
- Global Currency Converter (tool-currency)
- Monthly Milk Dairy Bill (tool-dairy)
- Date Duration & Age Calculator (tool-date-calc)
- Dharani Land Unit Converter (tool-dharani)
- Discount & Final Price Calculator (tool-discount)
- TSMIP Drip & Sprinkler Subsidy (tool-drip)
- EPF Retirement Corpus Calculator (tool-epf)
- Bank Fixed Deposit (FD) (tool-fd)
- Boundary Wall & Wire Fencing (tool-fencing)
- Crop Fertilizer NPK Dosage (tool-fertilizer)
- Flat vs Reducing APR & Personal Loan (tool-flat-loan)
- Fraction, Ratio & Proportion (tool-fraction-ratio)
- Fuel Trip Cost & Splitter (tool-fuel)
- Vehicle Mileage & Fuel Economy (tool-fuel-economy)
- 2D Area & 3D Volume Geometry (tool-geom)
- Gold & Silver Jewellery Billing (tool-gold)
- Gold Chit Monthly Savings Scheme (tool-gold-chit)
- Old Gold Exchange & Melting Loss (tool-gold-exchange)
- Gold Loan / Girvi (75% RBI LTV) (tool-gold-loan)
- Gratuity Calculator (tool-gratuity)
- Grocery Market Bill (tool-grocery)
- Group Expense Splitter (tool-group-split)
- GST & Sales Tax (Add / Remove) (tool-gst)
- House Construction Estimator (tool-house)
- Gram Panchayat & House Property Tax (tool-house-tax)
- HRA Tax Exemption Calculator (tool-hra)
- Income Tax Comparator (New vs Old) (tool-income-tax)
- Inverter & Battery Backup Calculator (tool-inverter)
- Irrigation & Crop Water Requirement (tool-irrigation)
- Grain Kata, Moisture Cut & Hamali (tool-kata)
- PM-KUSUM Solar Agri Pump Subsidy (tool-kusum-pump)
- Joint Land Partition & Family Shares (tool-land-partition)
- Layout Plotting & Road Deduction (tool-layout)
- Land Leveling & Soil/Murrum Filling (tool-leveling)
- Livestock Live Weight & Meat Yield (tool-livestock)
- Loan EMI & Mortgage Calculator (tool-loan)
- Loan Offer Comparator (A vs B) (tool-loan-compare)
- Lumpsum Mutual Fund Calculator (tool-lumpsum)
- Machinery & Farm Labour Expense (tool-machinery-labour)
- Profit, Margin & ROI (tool-margin)
- Daily Loan / Meter Vaddi (tool-meter-vaddi)
- Cotton & Mirchi Market Kaata Deduction (tool-mirchi)
- PM Mudra Small Business Loan (PMMY) (tool-mudra)
- Multi-Buy Deal Check (3 for ₹199) (tool-multi-buy)
- NPS Pension & Corpus Calculator (tool-nps)
- Number Base & Roman Converter (tool-number-base)
- Telangana Paddy & Rice Mill Yield (tool-paddy)
- Wall Paint & Putty Estimator (tool-paint)
- Percentage & Discount (tool-percentage)
- Plant Population & Spacing Calculator (tool-plant-population)
- Wall Plastering & Mortar Calculator (tool-plaster)
- Plot Area & Registration Breakdown (tool-plot)
- Post Office 5-Year RD (tool-post-office)
- Electricity (Power) Bill (tool-power)
- PPF Calculator (15-Yr + Extensions) (tool-ppf)
- PPF (15-Yr) & NPS Pension Planner (tool-ppf-nps)
- Daily-Life Price Comparison – Which Is Cheaper? (tool-price-compare)
- Rainwater Harvesting Potential (tool-rainwater)
- Steel / Rebar Weight Calculator (tool-rebar)
- Restaurant Bill & Tip Splitter (tool-restaurant)
- ROI & CAGR Calculator (tool-roi)
- Rythu Bharosa & Paddy Bonus Estimator (tool-rythu-bharosa)
- Indian Salary In-Hand (Take-Home) (tool-salary)
- Seed Rate & Germination Calculator (tool-seed-rate)
- SGB / Digital vs Physical Gold (tool-sgb-gold)
- SIP & Compound Wealth Planner (tool-sip)
- Rooftop Solar & PM Surya Ghar Subsidy (tool-solar)
- Speed, Distance, Time & Pace (tool-speed)
- Pesticide & Spray Pump Dosage (tool-spray)
- Sukanya Samriddhi Yojana (SSY) (tool-ssy)
- Statistics & Data Analysis (tool-stats)
- Step-Up SIP Calculator (tool-stepup-sip)
- Digital Storage (Data) (tool-storage)
- Irregular 4-Sided Land Survey (tool-survey)
- SWP (Systematic Withdrawal Plan) (tool-swp)
- Temperature Converter (tool-temp)
- Tiles Flooring & Skirting (tool-tiles)
- Time Difference & Clock Hours (tool-time-diff)
- Tractor, JCB & Harvester Rent (tool-tractor)
- Village Monthly Interest (Vaddi) (tool-vaddi)
- Liquid & Volume Converter (tool-volume)
- Water Tank Capacity & Motor Time (tool-water)
- Water Bill (Domestic & Commercial) (tool-water-bill)
- Weight & Mass Converter (tool-weight)
- Indian Number to Words (Rupees) (tool-words)
- Work Shift & Overtime Pay (tool-work)
