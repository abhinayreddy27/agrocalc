# 🌾 AgroCalc - Kisan & Universal Super Calculator

<div align="center">
  <img src="public/icons/logo.png" width="130" height="130" alt="AgroCalc Logo" style="border-radius:26px; box-shadow:0 10px 30px rgba(22, 101, 52, 0.25);" />
  <h2>AgroCalc: All-in-One Kisan, Agriculture, Loans, Gold, Land Survey & Universal Finance Calculator</h2>
  <p><strong>Telangana Local • All-India National • Global International</strong></p>
  <p><em>English and Telugu calculators with installable PWA support. External data feeds require connectivity.</em></p>
</div>

## Development

Run `npm ci`, `npm test`, and `npm run build`. See the [deployment guide](DEPLOYMENT_GUIDE.md) for Cloudflare Pages and the [test report](TEST_REPORT.md) for verified coverage.

After updating the [public calculator catalog](scripts/calculator-catalog.json), run `node scripts/generate-public-pages.js` and include the regenerated `public/` pages and sitemap. The build verifies that they match. Basic calculators, static pages and farm debt records have no new service dependencies.

---

## 🌟 Highlights & New Features

- **🏆 Daily Track Hyderabad Gold & Silver Rates (Groww Bullion Benchmark)**:
  - Daily calibrated rates aligned with the Hyderabad bullion market (`https://groww.in/gold-rates/gold-rate-today-in-hyderabad`):
    - **24K Pure Gold**: ₹1,37,620 per 10g (₹13,762/g)
    - **22K Standard Jewellery Gold**: ₹1,26,150 per 10g (₹12,615/g)
    - **18K Hallmarked Gold**: ₹1,03,220 per 10g (₹10,322/g)
    - **Silver 1 KG**: ₹1,10,000 per kg (₹110/g)
  - **Auto-Sync on Every Refresh & Tab Focus**: Automatically updates price on page load, browser tab focus (`visibilitychange`), and every 3 minutes.
  - **In-Tool Hyderabad Bullion Tracker Banner**: Quick 1-tap "Apply 24K", "Apply 22K", "Apply 18K" buttons, inline "🔄 Update Price" button, and direct link to live Groww Hyderabad rates.

- **💰 Complete Chit Funds Calculator (Dual Mode: Members & Funder)**:
  - Compliant with the statutory rules of the **Chit Funds Act, 1982**:
    - **Chit Member Mode**: Calculates net monthly installment, monthly dividend pool, bid prize money (up to the 40% auction discount ceiling), statutory 5% foreman commission deduction, effective borrowing APR %, and saver return % for non-prized members.
    - **Chit Funder / Organizer Mode**: Calculates total scheme turnover, statutory 5% foreman monthly commission, cumulative organizer earnings across scheme tenure, Month 1 interest-free chit allowance, and net organizer profit margin.

- **📈 Profit Margin, Markup & Discount Suite**:
  - **Mode 1 (Cost & Sell Price)**: Gross Profit (₹), Profit Margin %, Markup %, and ROI %.
  - **Mode 2 (Target Margin Pricing)**: Cost Price + Desired Margin % ➔ Target Selling Price required to achieve exact profit.
  - **Mode 3 (Retail Discount & MRP Savings)**: Original MRP + Discount % ➔ Final Payable Price and exact rupee savings.

- **🚀 Speed & Velocity Suite (Unit Converter + Trip & Pace Engine)**:
  - **Mode 1 (Multi-Unit Speed Converter)**: Instant two-way conversion across KM/H, M/S, MPH, Knots, FT/S, Mach, Running Pace (min/km), and Running Pace (min/mile), plus 100m sprint duration with presets (Walk, Cycle, City, Drive, Express Train, Passenger Flight, Mach 1).
  - **Mode 2 (Trip Distance, Duration & Pace Engine)**:
    - Distance + Speed ➔ Travel Duration (Hours, Minutes, Seconds), Running Pace, and Fuel required (at vehicle mileage).
    - Distance + Target Duration ➔ Required Average Speed (KM/H & MPH).
    - Speed + Duration ➔ Distance Covered (KM & Miles).
    - Route presets: Hyderabad to Warangal (145km), Vijayawada (275km), Bangalore (570km), 5K, 10K, Half-Marathon (21.1km), Full Marathon (42.2km).

- **🔄 Digital Storage (Data) Converter & Download Time Suite**:
  - **Mode 1 (Storage Unit Converter)**: Decimal (SI 1000) vs Binary (IEC 1024) toggle across Bits, Bytes, KB, MB, GB, TB, PB, KiB, MiB, GiB, TiB, PiB with simultaneous all-unit breakdown.
  - **Mode 2 (Internet Download & Upload Time Estimator)**: File size (MB, GB, TB) + Bandwidth (Mbps, Gbps, KB/s, MB/s) with 10% realistic TCP/IP overhead toggle and ISP presets (4G, 5G, Fiber 100M, Fiber 300M, 1 Gbps Gigabit).
  - **Mode 3 (Daily Telecom Data Pack Tracker)**: Daily plan allowance (1.5GB/day, 2GB/day, 3GB/day), consumed data today, countdown to midnight 12:00 AM reset, safe burn rate (MB/hour), and remaining streaming video minutes (YouTube 480p, 720p, 1080p, Reels).

- **🌡️ Temperature Converter & Clinical Gauge**:
  - Instant conversion between Celsius (°C), Fahrenheit (°F), Kelvin (K), and Rankine (°R).
  - Visual thermometer gauge with dynamic mercury level and temperature color transitions.
  - Human clinical fever benchmarks (Normal 37°C / 98.6°F, Low-grade fever 38°C / 100.4°F, High fever 39.5°C / 103.1°F, Hyperpyrexia medical emergency ≥40°C / ≥104°F, Hypothermia alert <35°C / <95°F).
  - Presets: Absolute Zero, Water Freezing, Room Temperature, Human Body, High Fever, Hyderabad Summer Peak (43°C), Boiling Point.

- **💧 Liquid & Volume Converter & Tank Capacity Suite**:
  - **Mode 1 (Liquid & Volume Converter)**: Liters (L), Milliliters (mL), US Gallons, UK Gallons, US fl oz, UK fl oz, Oil Barrels (159L), Cubic Meters (m³), Cubic Feet (CFT), Brass (Indian 100 CFT), Tractor Water Tanker (5000L).
  - **Mode 2 (Water Tank Capacity & Motor Pump Estimator)**: Rectangular sump / overhead tank vs Cylindrical Sintex tank ➔ Liters, Gallons, Weight in Tonnes, and Pump filling time (0.5 HP, 1.0 HP, 1.5 HP, 2.0 HP, 3.0 HP).

- **💱 160+ World Currencies & All Countries Forex Engine**:
  - Complete ISO 4217 database covering 160+ world currencies with country flags, ISO codes, and full country names.
  - Instant live search input (`cr-search`) to search by country, currency, or ISO code (e.g. Singapore, Japan, Dubai, Euro, Kuwait, Nepal).
  - Live interbank mid-market exchange rates, inverse rate display (e.g. 1 SGD = ₹73.20 INR, 1 INR = 0.01366 SGD), and custom rate editing override (e.g. 63.80 INR remit rate) alongside live market benchmarks.
  - 1-Tap Currency Swap button (⇄) and quick country chips.

- **🎨 7 Curated Modern Themes & Theme Engine (Dark & Light Mode)**:
  - Dedicated **Theme Palette Switcher (`🎨`)** popover right in the top header.
  - 7 curated, high-contrast, modern themes:
    1. **Emerald Luxe** (Fintech Jade & Mint - Default)
    2. **Deep Sapphire** (Ocean Blue SaaS & Cloud)
    3. **Royal Amethyst** (Linear Purple Velvet & Magenta)
    4. **Cyber Neon** (Dark Synthwave / Cyan Glow)
    5. **Golden Luxury** (Bullion Amber & Warm Gold)
    6. **Crimson Ruby** (Coral & Vibrant Rose)
    7. **Titanium Clean** (Monochrome Minimalist)
  - Seamless support for both **☀️ Light Mode** and **🌙 Dark Mode** across every single palette.
  - Translucent category badges in dark mode with optimal contrast and no washed-out pastels.
  - Dynamic gradient hero banner, button glows, and live market tickers that harmonize automatically with the chosen theme.
  - Persistent settings stored in `localStorage('omni_theme')` and `localStorage('omni_color_theme')`.

- **⚡ React-Like Modern Design & Fluid Transitions**:
  - Card lift hover elevations (`transform: translateY(-4px)`, smooth box shadows).
  - Animated tab switching with sliding active indicators.
  - Pulsing online indicators for live market rates (`pulse-dot`).
  - Sleek modern input focus glow rings.
  - Pure zero-dependency vanilla architecture for blistering fast performance.

---

## 🛠️ Complete Tools Directory (70 Tools)

### 🌾 Telangana Agriculture & Rural
1. **Village Monthly Interest (Vaddi)**: ₹1.00 to ₹5.00 per ₹100/month rural interest calculation.
2. **Daily Meter Vaddi**: Daily finance interest, micro loans, and penalty calculations.
3. **Crop Fertilizer NPK Dosage**: Urea, DAP, MOP bags per acre/gunta.
4. **Pesticide & Spray Pump Dosage**: 16L/20L backpack tanks, chemical ml/grams, water liters.
5. **Paddy & Rice Mill Yield**: Bag sizes, tare deductions, MSP calculations.
6. **Chilli (Mirchi) Yard Kaata**: Tare, moisture deductions, Warangal yard standards.
7. **Cotton (Kapas) Kaata**: Tare, moisture, CCI MSP rates.
8. **Dharani Land Units**: Guntas, Acres, Square Yards, Square Feet, Anus.
9. **Borewell Drilling & Casing**: Drilling depth, casing pipe, submersible motor costs.
10. **TSMIP Drip Irrigation Subsidy**: Government subsidy calculations for drip irrigation.
11. **Livestock & Meat Yield**: Live weight to dressed meat yield, animal trading value.
12. **Agri Machinery Rental (Tractor/JCB)**: Hourly and acreage rates for farm equipment.
13. **Plot & Land Value**: Real estate valuation in square yards and acres.
14. **Real Estate Layout Plotting**: Plottable area, roads, open space deductions.
15. **Gram Panchayat House Tax**: Rural property tax assessments.
16. **Land Survey (Acre/Gunta)**: Cadastral land measurement conversions.
17. **Dairy Milk Billing**: Fat%, SNF%, milk rate per liter.
18. **Cattle Feed & Daily Milk Profit**: Feed costs vs milk revenue profit margin.
19. **Land Leveling & Tractor Hours**: Soil leveling cubic meters and machinery time.
20. **Joint Land Partition (Virasat)**: Inherited land division among heirs.
21. **Kisan Credit Card (KCC) Crop Loan**: Scale of finance crop loan limits.

### 🪙 Gold, Chit Funds & Banking
22. **Gold Jewellery Bill**: 24K, 22K, 18K purity, wastage (VA%), making charges, GST.
23. **Hyderabad Gold & Silver Bullion Tracker**: Groww daily benchmark synced rates.
24. **Old Gold Exchange & Melting Loss**: Touch%, melting loss, exchange value.
25. **Gold Savings Chit (11-Month Scheme)**: Monthly deposit, bonus, hallmarked jewellery yield.
26. **Gold Loan (75% RBI LTV)**: Net weight valuation, maximum permissible loan.
27. **Chit Funds Calculator (Members & Funder)**: Bid auction dividend, foreman commission, APR %.
28. **Post Office 5-Year RD**: 6.7% quarterly compounding national savings.
29. **Sukanya Samriddhi Yojana (SSY)**: 8.2% annual compound interest girl-child corpus.
30. **Bank Fixed Deposit (FD)**: Reinvestment compounding vs regular payout.
31. **Bank Recurring Deposit (RD)**: Monthly savings quarterly compound interest.
32. **Home Loan EMI & Prepayment**: Amortization schedule, prepayments, interest saved.
33. **Flat vs Reducing APR Loan**: Comparison between flat rate and true reducing balance APR.
34. **PM Mudra Loan (PMMY)**: Shishu, Kishor, Tarun loan calculations.
35. **Car & Vehicle Loan EMI**: Down payment, tenure, EMI, total interest.

### 💼 Business, Construction & Daily Utilities
36. **GST & Sales Tax**: CGST, SGST, IGST inclusive and exclusive taxes.
37. **Salary In-Hand (CTC Breakup)**: Basic, HRA, PF, ESI, Professional Tax, Take-Home.
38. **Multi-Buy Offers & Deals**: Buy-X-Get-Y, combo discounts, true unit price.
39. **Kirana Grocery Bill**: Fast itemized tallying, discounts, round-off.
40. **House Construction Cost**: Cement, steel, sand, brick, labor civil estimator.
41. **Concrete Mix Estimator**: M10, M15, M20, M25 cement bags, sand, aggregate CFT.
42. **Boundary Wall & Fencing**: Chain-link, barbed wire, stone poles, running feet.
43. **Electricity Power Bill**: TGSPDCL/TSSPDCL residential and commercial slabs.
44. **Rooftop Solar & Subsidy**: PM Surya Ghar Muft Bijli Yojana rooftop solar ROI.
45. **Home Appliances Energy Audit**: Wattage consumption, monthly units, electricity cost.
46. **Municipal Water Bill**: Water connection tariff and sewer charges.
47. **Household Water Tank Capacity**: Circular tank liters and motor filling time.
48. **Number to Words (Rupees & Global)**: Indian numbering system (Lakhs/Crores) and Western.
49. **Floor Tiles & Skirting**: Tile count, boxes, adhesive, skirting running feet.
50. **Wall Paint & Putty Estimator**: Primer, paint buckets, wall putty bags.

### 🌐 Universal & International
51. **Universal Standard Calculator**: Memory functions, history tape, scientific operations.
52. **SIP Wealth Planner**: Mutual fund monthly compounding wealth generator.
53. **Profit Margin & Markup Suite**: Margin %, Markup %, Target Price, Retail Discount.
54. **Percentage Master**: Increase, decrease, proportion, fraction percentage calculations.
55. **Universal Unit Converter**: Length, weight, area, volume standard units.
56. **Trip Fuel Splitter**: Fuel costs, passenger cost sharing, trip expenses.
57. **Restaurant Dining & Split Bill**: Service charges, GST, tip, individual per-person split.
58. **Speed & Velocity Suite**: Multi-unit speed converter, trip travel time, running pace.
59. **Time Difference & Clock Hours**: Hours, minutes, overnight shifts, decimal hours.
60. **Date Duration & Age Calculator**: Exact years/months/days, age, working days, calendar math.
61. **Overtime & Daily Wages**: Hourly overtime, daily labor wages, half-day rates.
62. **Body Mass Index (BMI)**: WHO BMI categories, ideal weight target.
63. **Daily Calorie Needs & TDEE**: Maintenance calories, surplus, deficit diet targets.
64. **Statistical Calculations**: Mean, median, mode, range, standard deviation, variance.
65. **2D Area & 3D Volume Geometry**: Circles, triangles, cylinders, spheres, cones.
66. **Global Currency Forex (160+ Currencies)**: Live exchange rates across all world countries.
67. **Vehicle Mileage & Fuel Economy**: KM/L, US MPG, UK MPG, L/100km, running cost per km.
68. **Digital Storage (Data) Converter**: Decimal vs Binary units, download time, daily pack budget.
69. **Temperature Converter & Clinical Gauge**: Celsius, Fahrenheit, Kelvin, Rankine, fever benchmarks.
70. **Liquid & Volume Converter**: Liters, Gallons, Barrels, CFT, Brass, water tank capacity.

---

## 📱 Technology & Architecture
- **Vanilla Modern Web**: HTML5, Modern CSS3 with CSS Variables, ES6+ JavaScript.
- **Offline PWA**: Service Worker caching (`agrocalc-v18`) with full offline execution capability.
- **Zero External Dependencies**: Fast load time under 150ms with zero npm or CDN bloat.
- **Bilingual i18n Engine**: Instant 1-tap toggling between English and Telugu without page reload.
- **Full Physical Keyboard & NumPad Support**: Seamless typing for all digits (0-9), operators, Enter (=), Backspace, and Escape with active button animations.

---

## 🚀 How to Publish & Launch Live (Free in Under 5 Minutes)

### Option 1: Publish to Netlify (Recommended - 60 Seconds)
1. Go to [Netlify.com](https://www.netlify.com/) and create a free account.
2. Go to **Sites** ➔ **Add new site** ➔ **Deploy manually**.
3. Drag and drop the `omni-calculator` folder into the Netlify drop zone.
4. Your site will instantly go live with a free custom URL (e.g. `https://agrocalc.netlify.app`) with automatic HTTPS/SSL and global CDN!

### Option 2: Publish to Vercel
1. Install Vercel CLI: `npm i -g vercel` (or sign in to [Vercel.com](https://vercel.com/)).
2. In the project directory, run `vercel` and press enter to accept defaults.
3. Your app is live at `https://your-project.vercel.app`!

### Option 3: Publish to GitHub Pages
1. Create a GitHub repository (e.g. `agrocalc`).
2. Push the files to the `main` branch.
3. In repository **Settings** ➔ **Pages** ➔ set source to `Deploy from a branch` (main / root).
4. Your site is accessible at `https://<username>.github.io/agrocalc/`!

### Option 4: Publish to Google Play Store (Android APK / AAB)
1. Visit **[PWABuilder.com](https://www.pwabuilder.com/)** (Microsoft's official open-source tool).
2. Enter your live Netlify or Vercel URL (e.g. `https://agrocalc.netlify.app`).
3. Click **Package for Store** ➔ Select **Google Play (Android)**.
4. PWABuilder packages your PWA into a signed Android App Bundle (`.aab`) with Trusted Web Activity (TWA).
5. Upload the `.aab` to your **Google Play Console** account to release directly on the Play Store!

---

## 📈 User Acquisition & Growth Playbook (0 to 100,000+ Users)

1. **Targeted WhatsApp Rural Community Distribution**:
   - Share one-page calculation slips with the direct app link across Telangana Rythu Bandhu, Kisan Seva, Agriculture Officers, and Panchayat groups.
   - Example hook: *"హైదరాబాద్ లైవ్ గోల్డ్ రేట్, గ్రామీణ వడ్డీ లెక్క, మరియు వరి-మిర్చి కాటా ఉచిత కాలిక్యులేటర్ ➔ [link]"*.

2. **YouTube Shorts & Instagram Reels (High Virality)**:
   - Create 30-40 second screen-record videos solving real daily money problems:
     - *"How Jewellers calculate 22K Gold + Making Charges + 3% GST in Hyderabad (Live Groww Rates)"*.
     - *"₹2/- వడ్డీ లెక్క 5 సెకన్లలో ఎలా వేయాలి?"*.
     - *"Chit Fund Bidding vs Fixed Deposit: Which gives higher returns?"*.

3. **Hyper-Local SEO Strategy**:
   - Target high-volume search queries:
     - *"Hyderabad gold rate today live Groww"*
     - *"Village vaddi calculator telangana"*
     - *"Chit fund bidding dividend calculator"*
     - *"Dharani land gunta to square yards calculator"*

4. **Kisan Seva Kendra & Fertilizer Store Partnerships**:
   - Print small tent cards or counter stickers with a QR code: *"Scan to calculate exact fertilizer NPK dosage, borewell cost, and paddy moisture loss free"*.
