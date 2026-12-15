# Calculation validation

The [formula tests](tests/formulas.test.js) cover representative math in parallel with [DOM regression checks](tests/regression-71.js). Expected results for every calculator and authoritative sources for policy-dependent values remain release criteria.

| Calculator | Formula and units | Worked check | Boundaries to finish |
| --- | --- | --- | --- |
| Vaddi | Simple interest in rupees = principal × monthly rate / 100 × months. The existing fractional-month test uses a 30-day convention. | ₹100,000 × 2% × 6.5 = ₹13,000 interest | Calendar-mode dates, repayments, zero and oversized terms |
| EMI | For principal P, monthly nominal rate r, term n months, payment = P × r / (1 − (1 + r)^−n). Zero-rate limit = P/n. | ₹1,000,000 at 12% annual over 12 months rounds to ₹88,849 monthly | Maximum term and rate, underflow, fees and prepayment consistency |
| Telangana area | 1 acre = 43,560 ft² = 4,840 yd². Existing regional mapping uses 40 guntas per acre. | 1 gunta = 1,089 ft² | Official regional references and variable bigha conventions |
| GST arithmetic | Add using amount × (1 + rate/100), reverse by dividing by the same factor. | ₹10,000 at an illustrative 18% gives ₹11,800 | Effective dates and applicability are separate from arithmetic |

Legacy constants for procurement, credit schemes and agronomic assumptions require independent official source verification. Coverage in a math test does not establish current policy validity.

For the KCC example, the Press Information Bureau describes a 7% concessional interest rate with an additional 3 percentage-point incentive on eligible prompt repayment. The 4% result is conditional. The calculator landing page links to that source, and keeps current limits and borrower eligibility for confirmation with the bank. [PIB scheme summary](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2246855&lang=2&reg=3)

Debt tracker balances are principal less recorded principal payments in integer paise. ₹1,000 less ₹200.25 gives ₹799.75. This feature does not accrue interest, add fees or generate an amortization schedule.

## Release-candidate additions

The reducing-balance payment expression now uses `log1p` and `expm1` in one shared function for Loan EMI, Car Loan, Mudra and the Loan Offer Comparator. Independent checks use the 0% limit, the exact one-payment formula, a near-zero rate and the long-term limit. The comparator displays the EMI of the offer with lower total cost. In the test, a six-month ₹12,000 offer at 0% with no fee costs ₹100 less than a 12-month offer with a ₹100 fee, but its ₹2,000 monthly payment is higher.

SIP and the monthly-contribution NPS mode share the annuity-due accumulation formula. ₹100 at the beginning of each of two monthly periods at 10% per period gives ₹121 + ₹110 = ₹231. The rate is an arithmetic fixture. For 0% growth, 120 contributions of ₹10,000 give ₹1,200,000. Full independent expected-result coverage is still open.

RC2 exercises the actual Temperature and Percentage & Discount worksheets. Inputs of −40°C, 0°C and 12.5°C produce −40°F, 32°F and 54.5°F using F = C × 9/5 + 32. A ₹999.50 price at 12.5% displays ₹874.56 after two-decimal INR rounding. Tests also cover zero price, zero and 100% discounts, blank input, and discounts outside the accepted range. No additional calculator implementations were merged in RC2.

## RC5 policy and regional verification

- Land and agricultural fixtures distinguish a Telangana example of 40 guntas per acre and 121 square yards per gunta from locally varying survey conventions. Procurement fixtures check weight deductions and the price entered. The worked examples use illustrative rates and do not establish the payable MSP, quality grade or local market charges. [Cabinet MSP table for Kharif marketing season 2026–27](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2260618&lang=2&reg=3)
- Drip and sprinkler use the current programme overview’s category percentages and acreage limits. Older government material shows different rates. Confirm the applicable order, actual unit cost and accessory coverage locally. The fixture at 3 acres applies the 65% sprinkler estimate to the capped 2.5 acres, giving ₹45,500 assistance at ₹28,000/acre. [Telangana programme overview](https://horticulture.tg.nic.in/TSMIP/TMIP.html) · [Earlier Telangana unit cost schedule](https://horticulture.tg.nic.in/tsmip/Downloads/Permissable%20Subsidy%20Details.pdf)
- Both rooftop solar estimates use the general-state residential schedule with ₹30,000/kWp for the first 2 kWp and ₹18,000/kWp for up to one additional kWp. A 2.5 kWp test gives ₹69,000. Special-category rates, existing installations and eligibility need separate assessment. [MNRE residential guidelines](https://mnre.gov.in/static/uploads/2025/07/5307df6a2e5fa7bdf8a5efa80a5ab29c.pdf#page=7)
- The MUDRA calculator validates the supported Shishu, Kishore and Tarun illustration. Tarun Plus is a separate category with prior repayment eligibility and remains outside the estimator. The gold-loan fixture uses a user-entered LTV, not a regulatory determination. [Department of Financial Services](https://www.financialservices.gov.in/node/3467) · [RBI gold and silver collateral directions](https://rbi.org.in/scripts/FS_Notification.aspx?Id=12859&Mode=0&fn=14)
- Post Office RD uses 60 monthly installments. Sukanya Samriddhi’s fixture checks 15 deposit years. The interest rates and account history need confirmation before financial use. Power and water tariff calculations remain estimates. [India Post savings schemes](https://www.indiapost.gov.in/banking-services/savings) · [TGERC tariff schedules](https://www.tgerc.telangana.gov.in/tariffschdule.php)

### Local acceptance updates

- Plot keeps the Telangana example of 40 guntas per acre. The bigha conversion states its illustrative 2,500 yd² basis. Registration estimates use a deed-specific rate and fixed charges supplied by the user. A ₹100,000 value at an entered 6.25% plus ₹250 gives ₹6,500. Tests check blank rates and a rate above 100%. The official portal remains the source for applicable deed charges and exemptions. [Bhu Bharati portal](https://www.bhubharati.telangana.gov.in/Citizen) · [Telangana rules](https://bhubharati.telangana.gov.in/assets/images/userManuals/G_O_Ms_no_39_Dated_14_04_2025.pdf#page=16)
- HRA describes the old tax regime and places Hyderabad in the 40% category. Delhi, Mumbai, Kolkata and Chennai are in the 50% category. Eligibility, salary components and supporting documentation still depend on the circumstances and relevant year. [Income Tax Department HRA guidance](https://www.incometaxindia.gov.in/w/what-is-the-taxability-of-house-rent-allowance-hra-)

## 107-calculator validation matrix

An independent pass here means one or more expected-value cases ran. It does not establish complete input or policy coverage. Existing tests are linked above. Cases are displayed in each calculator’s output units.

| Calculator ID | Evidence | Expected | Observed |
| --- | --- | --- | --- |
| `tool-ac-ton` | 3 RC4 cases | 1.0 Ton / ₹399 / 1.5 Ton | 1.0 Ton / ₹399 / 1.5 Ton |
| `tool-agri-loan` | Existing independent case | Two acres at ₹45,000/acre → ₹90,000 principal and ₹3,600 illustrative interest | Verified by existing assertions |
| `tool-appliances` | 2 RC5 cases | ₹420 / mo (@ ₹5/unit) / ₹0 / mo (@ ₹5/unit) | ₹420 / mo (@ ₹5/unit) / ₹0 / mo (@ ₹5/unit) |
| `tool-bank-rd` | Existing independent case | Quarterly recurrence vector → ₹62,311 | Verified by existing assertions |
| `tool-bmi` | 2 RC4 cases | 20.0 (Normal Healthy Weight) / 20.3 (Normal Healthy Weight) | 20.0 (Normal Healthy Weight) / 20.3 (Normal Healthy Weight) |
| `tool-borewell` | 2 RC5 cases | ₹15,000 / ₹0 | ₹15,000 / ₹0 |
| `tool-break-even` | 6 RC3 cases | 40 Units / 1 Units / 0 Units / — / — / — | 40 Units / 1 Units / 0 Units / — / — / — |
| `tool-cagr` | 5 RC3 cases | 20.00% p.a. / -100.00% p.a. / — / — / — | 20.00% p.a. / -100.00% p.a. / — / — / — |
| `tool-calc` | 7 RC3 cases | 56 / -10 / 24 / 0 / 2e+150 / Invalid expression / Div0 | 56 / -10 / 24 / 0 / 2e+150 / Invalid expression / Div0 |
| `tool-calorie` | 2 RC5 cases | 1,680 kcal / 1,475 kcal | 1,680 kcal / 1,475 kcal |
| `tool-car-loan` | 2 RC5 cases | ₹8,000 / mo / ₹0 / mo | ₹8,000 / mo / ₹0 / mo |
| `tool-cattle-feed` | 2 RC5 cases | ₹500 / ₹0 | ₹500 / ₹0 |
| `tool-chit` | 2 RC5 cases | ₹80,000 / ₹1,00,000 | ₹80,000 / ₹1,00,000 |
| `tool-cold-storage` | 3 RC4 cases | ₹11,925 / 5.00 Qtl / ₹1,325 | ₹11,925 / 5.00 Qtl / ₹1,325 |
| `tool-compost-pit` | 2 RC4 cases | 0.68 Tons (680 kg) / 0.74 Tons (736 kg) | 0.68 Tons (680 kg) / 0.74 Tons (736 kg) |
| `tool-compound` | 2 RC3 cases | ₹12,155 / ₹10,000 | ₹12,155 / ₹10,000 |
| `tool-concrete` | 2 RC5 cases | 21 Bags / 1 Bags | 21 Bags / 1 Bags |
| `tool-converter` | 6 RC5 cases | 60 Gunthas / 0 Gunthas / 100 °C / 7200 kJ / 1048576 bytes / — | 60 Gunthas / 0 Gunthas / 100 °C / 7200 kJ / 1048576 bytes / — |
| `tool-cotton` | 2 RC5 cases | ₹10,000 / ₹0 | ₹10,000 / ₹0 |
| `tool-crop-calendar` | 5 RC4 cases | 08 Jul 2024 / 19 Apr 2024 / — / — / — | 08 Jul 2024 / 19 Apr 2024 / — / — / — |
| `tool-crop-profit` | Existing independent case | 75 quintals × ₹2,320 less ₹78,000 costs → ₹96,000 | Verified by existing assertions |
| `tool-currency` | 4 RC5 cases | — / $ 2.50 / ₹ 200.00 / ₹ 0.00 | — / $ 2.50 / ₹ 200.00 / ₹ 0.00 |
| `tool-dairy` | 3 RC4 cases | ₹2,734 / 67.5 Liters (27 days) / ₹0 | ₹2,734 / 67.5 Liters (27 days) / ₹0 |
| `tool-date-calc` | 2 RC5 cases | 3 Days / 0 Days | 3 Days / 0 Days |
| `tool-dharani` | 7 Local cases | 40.000 Guntas / ₹6,500 / — / Hidden / 302.5 Gajalu / Hidden / Hidden | 40.000 Guntas / ₹6,500 / — / Hidden / 302.5 Gajalu / Hidden / Hidden |
| `tool-discount` | 6 RC3 cases | ₹787.11 / ₹25 / ₹0 / — / — / — | ₹787.11 / ₹25 / ₹0 / — / — / — |
| `tool-drip` | 2 RC5 cases | ₹30,000 / 65% (₹45,500) | ₹30,000 / 65% (₹45,500) |
| `tool-epf` | 1 RC4 cases | ₹18,804 | ₹18,804 |
| `tool-fd` | Existing independent case | ₹100,000 at 8% compounded quarterly for 1 year → ₹108,243 | Verified by existing assertions |
| `tool-fencing` | 2 RC4 cases | ₹3,640 / ₹0 | ₹3,640 / ₹0 |
| `tool-fertilizer` | 2 RC5 cases | 4.5 Bags / 3.0 Bags | 4.5 Bags / 3.0 Bags |
| `tool-flat-loan` | Existing independent case | 10% flat for 12 months → approximately 17.97% reducing APR | Verified by existing assertions |
| `tool-fraction-ratio` | 7 RC3 cases | X = 5 / 3 : 5 / -3 : 5 / No unique X / No solution / — / X = 6 | X = 5 / 3 : 5 / -3 : 5 / No unique X / No solution / — / X = 6 |
| `tool-fuel` | 1 RC4 cases | ₹175 / person | ₹175 / person |
| `tool-fuel-economy` | 2 RC4 cases | ₹5.00 / KM / 20.0 KM/L | ₹5.00 / KM / 20.0 KM/L |
| `tool-geom` | 2 RC5 cases | Volume = 113.10 \| Surface = 113.10 / Volume = 4.19 \| Surface = 12.57 | Volume = 113.10 \| Surface = 113.10 / Volume = 4.19 \| Surface = 12.57 |
| `tool-gold` | 2 RC5 cases | ₹22,660 / ₹0 | ₹22,660 / ₹0 |
| `tool-gold-chit` | 2 RC5 cases | ₹11,000 / 2.50 Grams (~0.21 Tolas) | ₹11,000 / 2.50 Grams (~0.21 Tolas) |
| `tool-gold-exchange` | 2 RC5 cases | ₹40,500 / ₹0 | ₹40,500 / ₹0 |
| `tool-gold-loan` | 2 RC5 cases | ₹44,955 / ₹0 | ₹44,955 / ₹0 |
| `tool-gratuity` | 2 RC4 cases | ₹1,05,000 / ₹0 | ₹1,05,000 / ₹0 |
| `tool-grocery` | 2 RC5 cases | ₹ 30 / ₹ 0 | ₹ 30 / ₹ 0 |
| `tool-group-split` | 5 RC3 cases | ₹3.33 / Owes ₹2.5 / ₹0 / — / — | ₹3.33 / Owes ₹2.5 / ₹0 / — / — |
| `tool-gst` | Existing independent case | ₹10,000 × 1.18 = ₹11,800. Reverse recovers ₹10,000 | Verified by existing assertions |
| `tool-house` | 4 RC4 cases | ₹24,01,000 / ₹0 / ₹0 / Hidden | ₹24,01,000 / ₹0 / ₹0 / Hidden |
| `tool-house-tax` | 2 RC5 cases | ₹1,125 / ₹900 | ₹1,125 / ₹900 |
| `tool-hra` | 3 RC4 cases | ₹1,20,000 / ₹0 / ₹2,40,000 | ₹1,20,000 / ₹0 / ₹2,40,000 |
| `tool-income-tax` | 6 RC4 cases | ₹10,400 / ₹0 / ₹1,24,800 / ₹0 / — / — | ₹10,400 / ₹0 / ₹1,24,800 / ₹0 / — / — |
| `tool-inverter` | 3 RC4 cases | 8.0 Hours / 16.0 Hours / 0.0 Hours | 8.0 Hours / 16.0 Hours / 0.0 Hours |
| `tool-irrigation` | 2 RC5 cases | 18,211 L/day / 9,105 L/day | 18,211 L/day / 9,105 L/day |
| `tool-kata` | Existing independent case | 4,000 kg gross with moisture/tare deductions → 37.50 quintals | Verified by existing assertions |
| `tool-kusum-pump` | 6 RC4 cases | ₹1,18,000 / ₹2,95,000 / ₹14,750 / — / — / — | ₹1,18,000 / ₹2,95,000 / ₹14,750 / — / — / — |
| `tool-land-partition` | 7 RC5 cases | 2,420.00 sq yd (21,780.00 sq ft) / 60.50 sq yd (544.50 sq ft) / 1,512.50 sq yd (13,612.50 sq ft) / ₹378.13 (or +189.06 sq yd to back share) / Hidden / Hidden / Hidden | 2,420.00 sq yd (21,780.00 sq ft) / 60.50 sq yd (544.50 sq ft) / 1,512.50 sq yd (13,612.50 sq ft) / ₹378.13 (or +189.06 sq yd to back share) / Hidden / Hidden / Hidden |
| `tool-layout` | 4 RC5 cases | 18 Plots (200 Sq. Yds each) / 0 Plots (200 Sq. Yds each) / Hidden / Hidden | 18 Plots (200 Sq. Yds each) / 0 Plots (200 Sq. Yds each) / Hidden / Hidden |
| `tool-leveling` | 2 RC5 cases | ₹1,500 / ₹500 | ₹1,500 / ₹500 |
| `tool-livestock` | 2 RC5 cases | +₹2,500 / −₹1,500 | +₹2,500 / −₹1,500 |
| `tool-loan` | Existing independent case | ₹1,000,000 at 12% for 12 months → ₹88,849 within ±₹2 | Verified by existing assertions |
| `tool-loan-compare` | Existing independent case | ₹12,000 at 0% for 6 months → ₹2,000/month for the lower-total-cost offer | Verified by existing assertions |
| `tool-lumpsum` | 2 RC3 cases | ₹12,100 / ₹10,000 | ₹12,100 / ₹10,000 |
| `tool-machinery-labour` | Existing independent case | 6 × ₹1,200 + ₹5,500 + 4 × ₹700 + 10 × ₹450 → ₹20,000 | Verified by existing assertions |
| `tool-margin` | 1 RC4 cases | Enter a positive cost and a target margin below 100%. | Enter a positive cost and a target margin below 100%. |
| `tool-meter-vaddi` | 2 RC5 cases | ₹1,000 / ₹0 | ₹1,000 / ₹0 |
| `tool-mirchi` | 2 RC5 cases | ₹8,820 / ₹9,800 | ₹8,820 / ₹9,800 |
| `tool-mudra` | 2 RC5 cases | ₹10,000 / mo / Hidden | ₹10,000 / mo / Hidden |
| `tool-multi-buy` | 2 RC5 cases | ₹40.00 / unit / ₹60.00 / unit | ₹40.00 / unit / ₹60.00 / unit |
| `tool-nps` | 3 RC4 cases | ₹20/mo / ₹7,200 / ₹50/mo | ₹20/mo / ₹7,200 / ₹50/mo |
| `tool-number-base` | 6 RC3 cases | 0b11111111 / MMMCMXCIX / N/A (1–3999) / — / — / — | 0b11111111 / MMMCMXCIX / N/A (1–3999) / — / — / — |
| `tool-paddy` | 6 RC5 cases | ₹9,500 / ₹0 / ₹0 / Hidden / Hidden / 1.16 Qnt (115.89 kg) | ₹9,500 / ₹0 / ₹0 / Hidden / Hidden / 1.16 Qnt (115.89 kg) |
| `tool-paint` | 2 RC5 cases | 350 Sq.Ft / 420 Sq.Ft | 350 Sq.Ft / 420 Sq.Ft |
| `tool-percentage` | Existing independent case | ₹999.50 at 12.5% → ₹874.56 displayed | Verified by existing assertions |
| `tool-plant-population` | 2 RC5 cases | 4,047 Plants / 4,452 Plants | 4,047 Plants / 4,452 Plants |
| `tool-plaster` | 3 RC4 cases | 2 Bags / 150 sq ft / 0 Bags | 2 Bags / 150 sq ft / 0 Bags |
| `tool-plot` | 2 RC5 cases | ₹53,500 / ₹50,000 | ₹53,500 / ₹50,000 |
| `tool-post-office` | 2 RC5 cases | ₹30,000 / ₹6,000 | ₹30,000 / ₹6,000 |
| `tool-power` | 2 RC5 cases | 224 kWh (Units) / 2 kWh (Units) | 224 kWh (Units) / 2 kWh (Units) |
| `tool-ppf` | 1 RC4 cases | ₹7,500 | ₹7,500 |
| `tool-ppf-nps` | 5 RC4 cases | ₹90,000 / ₹54,000 / — / — / — | ₹90,000 / ₹54,000 / — / — / — |
| `tool-price-compare` | 3 RC5 cases | 90 / 10 / false | 90 / 10 / false |
| `tool-rainwater` | 2 RC3 cases | 55,742 L / 0 L | 55,742 L / 0 L |
| `tool-rebar` | 2 RC4 cases | 8.1 kg / ₹406 | 8.1 kg / ₹406 |
| `tool-restaurant` | 8 RC4 cases | ₹349.83 / person / ₹0.00 / వ్యక్తికి / Hidden / Hidden / Hidden / Hidden / Hidden / Hidden | ₹349.83 / person / ₹0.00 / వ్యక్తికి / Hidden / Hidden / Hidden / Hidden / Hidden / Hidden |
| `tool-roi` | 5 RC3 cases | 10.00% p.a. / -100.00% p.a. / -10.00% p.a. / — / 10.00% p.a. | 10.00% p.a. / -100.00% p.a. / -10.00% p.a. / — / 10.00% p.a. |
| `tool-rythu-bharosa` | 3 RC4 cases | ₹35,000 / ₹15,000 / ₹0 | ₹35,000 / ₹15,000 / ₹0 |
| `tool-salary` | 2 RC4 cases | ₹38,000 / ₹40,000 | ₹38,000 / ₹40,000 |
| `tool-seed-rate` | Existing independent case | 2 acres × 25 kg/acre → 50.00 kg | Verified by existing assertions |
| `tool-sgb-gold` | 1 RC4 cases | ₹12,000 | ₹12,000 |
| `tool-sip` | Existing independent case | ₹10,000/month at 0% for 120 months → ₹1,200,000 | Verified by existing assertions |
| `tool-solar` | 5 RC5 cases | ~258 Units / mo / 69000 / 78000 / 0 / ₹78,000 | ~258 Units / mo / 69000 / 78000 / 0 / ₹78,000 |
| `tool-speed` | 2 RC4 cases | 3.6 km/h / 45 km/h | 3.6 km/h / 45 km/h |
| `tool-spray` | 2 RC5 cases | 45 Liters / 15 Liters | 45 Liters / 15 Liters |
| `tool-ssy` | 2 RC5 cases | ₹1,80,000 / ₹22,50,000 | ₹1,80,000 / ₹22,50,000 |
| `tool-stats` | 2 RC4 cases | Mean: 1.00 / Median: 1.25 \| Sum: 4 | Mean: 1.00 / Median: 1.25 \| Sum: 4 |
| `tool-stepup-sip` | 5 RC4 cases | ₹25,200 / ₹0 / — / — / — | ₹25,200 / ₹0 / — / — / — |
| `tool-storage` | 2 RC4 cases | 1.5 GB / 1.5 GiB | 1.5 GB / 1.5 GiB |
| `tool-survey` | 2 RC5 cases | 600 Sq Ft / 6 Sq Ft | 600 Sq Ft / 6 Sq Ft |
| `tool-swp` | 5 RC4 cases | ₹4,000 / ₹0 / ₹10,000 / — / — | ₹4,000 / ₹0 / ₹10,000 / — / — |
| `tool-temp` | Existing independent case | −40°C → −40°F. 0°C → 32°F. 12.5°C → 54.5°F | Verified by existing assertions |
| `tool-tiles` | 4 RC5 cases | ₹2,200 / ₹2,000 / ₹2,400 / Hidden | ₹2,200 / ₹2,000 / ₹2,400 / Hidden |
| `tool-time-diff` | 2 RC5 cases | 150 mins / 0 mins | 150 mins / 0 mins |
| `tool-tractor` | 2 RC5 cases | ₹ 900 / ₹ 150 | ₹ 900 / ₹ 150 |
| `tool-vaddi` | Existing independent case | ₹50,000 at ₹2 per ₹100 × 12 months → ₹62,000 total | Verified by existing assertions |
| `tool-volume` | 1 RC4 cases | 1.25 litre | 1.25 litre |
| `tool-water` | 2 RC4 cases | 89 Liters / 2 Mins | 89 Liters / 2 Mins |
| `tool-water-bill` | 3 RC4 cases | ₹150 / ₹158 / ₹350 | ₹150 / ₹158 / ₹350 |
| `tool-weight` | 1 RC4 cases | 1.25 kg | 1.25 kg |
| `tool-words` | 2 RC5 cases | One Lakh One Rupees Only / -- | One Lakh One Rupees Only / -- |
| `tool-work` | 2 RC4 cases | ₹880 / ₹160 | ₹880 / ₹160 |

## Independent fixture inputs

### tool-break-even

- `{"fixed":100,"price":12.5,"varCost":10}` → expected 40 Units, observed 40 Units
- `{"fixed":1,"price":12.5,"varCost":10}` → expected 1 Units, observed 1 Units
- `{"fixed":0,"price":5,"varCost":2}` → expected 0 Units, observed 0 Units
- `{"fixed":1,"price":5,"varCost":5}` → expected —, observed —
- `{"fixed":-1,"price":5,"varCost":2}` → expected —, observed —
- `{"fixed":1e+30,"price":5,"varCost":2}` → expected —, observed —

### tool-roi

- `{"invested":100,"returned":121,"years":2}` → expected 10.00% p.a., observed 10.00% p.a.
- `{"invested":100,"returned":0,"years":2}` → expected -100.00% p.a., observed -100.00% p.a.
- `{"invested":100,"returned":81,"years":2}` → expected -10.00% p.a., observed -10.00% p.a.
- `{"invested":0,"returned":121,"years":2}` → expected —, observed —
- `{"invested":1e+300,"returned":1.21e+300,"years":2}` → expected 10.00% p.a., observed 10.00% p.a.

### tool-cagr

- `{"startVal":100,"endVal":144,"years":2}` → expected 20.00% p.a., observed 20.00% p.a.
- `{"startVal":100,"endVal":0,"years":2}` → expected -100.00% p.a., observed -100.00% p.a.
- `{"startVal":100,"endVal":-1,"years":2}` → expected —, observed —
- `{"startVal":100,"endVal":200,"years":0}` → expected —, observed —
- `{"startVal":1,"endVal":1e+308,"years":0.5}` → expected —, observed —

### tool-fraction-ratio

- `{"a":1.5,"b":2.5,"c":3}` → expected X = 5, observed X = 5
- `{"a":1.5,"b":2.5,"c":3}` → expected 3 : 5, observed 3 : 5
- `{"a":1.5,"b":-2.5,"c":3}` → expected -3 : 5, observed -3 : 5
- `{"a":0,"b":3,"c":0}` → expected No unique X, observed No unique X
- `{"a":0,"b":3,"c":1}` → expected No solution, observed No solution
- `{"a":1.5,"b":0,"c":3}` → expected —, observed —
- `{"a":1e+200,"b":2e+200,"c":3}` → expected X = 6, observed X = 6

### tool-number-base

- `{"dec":255}` → expected 0b11111111, observed 0b11111111
- `{"dec":3999}` → expected MMMCMXCIX, observed MMMCMXCIX
- `{"dec":0}` → expected N/A (1–3999), observed N/A (1–3999)
- `{"dec":12.5}` → expected —, observed —
- `{"dec":-1}` → expected —, observed —
- `{"dec":9007199254740992}` → expected —, observed —

### tool-group-split

- `{"people":3,"exp1":10,"exp2":0,"exp3":0}` → expected ₹3.33, observed ₹3.33
- `{"people":2,"exp1":10,"exp2":5,"exp3":0}` → expected Owes ₹2.5, observed Owes ₹2.5
- `{"people":2,"exp1":0,"exp2":0,"exp3":0}` → expected ₹0, observed ₹0
- `{"people":2.5,"exp1":10,"exp2":5,"exp3":0}` → expected —, observed —
- `{"people":2,"exp1":1.7976931348623157e+308,"exp2":1.7976931348623157e+308,"exp3":0}` → expected —, observed —

### tool-discount

- `{"mrp":999.5,"disc1":12.5,"disc2":10}` → expected ₹787.11, observed ₹787.11
- `{"mrp":100,"disc1":50,"disc2":50}` → expected ₹25, observed ₹25
- `{"mrp":100,"disc1":100,"disc2":0}` → expected ₹0, observed ₹0
- `{"mrp":-1,"disc1":25,"disc2":0}` → expected —, observed —
- `{"mrp":100,"disc1":101,"disc2":0}` → expected —, observed —
- `{"mrp":100,"disc1":-1,"disc2":0}` → expected —, observed —

### tool-compound

- `{"p":10000,"r":20,"t":1,"n":"4"}` → expected ₹12,155, observed ₹12,155
- `{"p":10000,"r":0,"t":10,"n":"12"}` → expected ₹10,000, observed ₹10,000

### tool-lumpsum

- `{"amount":10000,"rate":10,"years":2}` → expected ₹12,100, observed ₹12,100
- `{"amount":10000,"rate":0,"years":10}` → expected ₹10,000, observed ₹10,000

### tool-rainwater

- `{"sqft":1000,"rainMm":1000,"coeff":"0.6"}` → expected 55,742 L, observed 55,742 L
- `{"sqft":1000,"rainMm":0,"coeff":"0.85"}` → expected 0 L, observed 0 L

### tool-calc

- `7*8` → expected 56, observed 56
- `-2.5*4` → expected -10, observed -10
- `(5+7)*2` → expected 24, observed 24
- `0/10` → expected 0, observed 0
- `1e150*2` → expected 2e+150, observed 2e+150
- `one` → expected Invalid expression, observed Invalid expression
- `1/0` → expected Div0, observed Div0

### tool-kusum-pump

- `{"hp":"5","subPct":60,"dieselHrs":600}` → expected ₹1,18,000, observed ₹1,18,000
- `{"hp":"5","subPct":0,"dieselHrs":600}` → expected ₹2,95,000, observed ₹2,95,000
- `{"hp":"5","subPct":95,"dieselHrs":600}` → expected ₹14,750, observed ₹14,750
- `{"hp":"5","subPct":96,"dieselHrs":600}` → expected —, observed —
- `{"hp":"5","subPct":60,"dieselHrs":-1}` → expected —, observed —
- `{"hp":"5","subPct":60,"dieselHrs":1e+300}` → expected —, observed —

### tool-crop-calendar

- `{"crop":"paddy","sowDate":"2024-02-29"}` → expected 08 Jul 2024, observed 08 Jul 2024
- `{"crop":"maize","sowDate":"2023-12-31"}` → expected 19 Apr 2024, observed 19 Apr 2024
- `{"crop":"paddy","sowDate":"2023-02-29"}` → expected —, observed —
- `{"crop":"paddy","sowDate":""}` → expected —, observed —
- `{"crop":"unknown","sowDate":"2024-02-29"}` → expected —, observed —

### tool-stepup-sip

- `{"sip":1000,"stepPct":10,"rate":0,"years":2}` → expected ₹25,200, observed ₹25,200
- `{"sip":0,"stepPct":10,"rate":0,"years":2}` → expected ₹0, observed ₹0
- `{"sip":1000,"stepPct":10,"rate":0,"years":1.5}` → expected —, observed —
- `{"sip":1000,"stepPct":10,"rate":0,"years":1e+100}` → expected —, observed —
- `{"sip":1000,"stepPct":-10,"rate":0,"years":2}` → expected —, observed —

### tool-swp

- `{"corpus":10000,"withdraw":500,"rate":0,"years":1}` → expected ₹4,000, observed ₹4,000
- `{"corpus":10000,"withdraw":1000,"rate":0,"years":1}` → expected ₹0, observed ₹0
- `{"corpus":10000,"withdraw":1000,"rate":0,"years":1}` → expected ₹10,000, observed ₹10,000
- `{"corpus":10000,"withdraw":500,"rate":0,"years":0}` → expected —, observed —
- `{"corpus":10000,"withdraw":500,"rate":0,"years":1e+100}` → expected —, observed —

### tool-ppf-nps

- `{"monthly":500,"years":15,"npsRate":0}` → expected ₹90,000, observed ₹90,000
- `{"monthly":500,"years":15,"npsRate":0}` → expected ₹54,000, observed ₹54,000
- `{"monthly":12501,"years":15,"npsRate":0}` → expected —, observed —
- `{"monthly":500,"years":14,"npsRate":0}` → expected —, observed —
- `{"monthly":500,"years":15,"npsRate":-1}` → expected —, observed —

### tool-rythu-bharosa

- `{"acres":2,"guntas":20,"season":"both","ratePerAcre":6000,"fineQtl":10,"bonusPerQtl":500}` → expected ₹35,000, observed ₹35,000
- `{"acres":2,"guntas":20,"season":"yasangi","ratePerAcre":6000,"fineQtl":0,"bonusPerQtl":500}` → expected ₹15,000, observed ₹15,000
- `{"acres":0,"guntas":0,"season":"both","ratePerAcre":6000,"fineQtl":0,"bonusPerQtl":500}` → expected ₹0, observed ₹0

### tool-cold-storage

- `{"bags":10,"wtPerBag":50,"rateQtlMo":40,"months":6,"hamaliPerBag":12.5,"pledgeLoan":10000,"loanPct":12}` → expected ₹11,925, observed ₹11,925
- `{"bags":10,"wtPerBag":50,"rateQtlMo":40,"months":6,"hamaliPerBag":12.5,"pledgeLoan":10000,"loanPct":12}` → expected 5.00 Qtl, observed 5.00 Qtl
- `{"bags":10,"wtPerBag":50,"rateQtlMo":40,"months":6,"hamaliPerBag":12.5,"pledgeLoan":0,"loanPct":12}` → expected ₹1,325, observed ₹1,325

### tool-inverter

- `{"fans":0,"leds":4,"tvWifi":72,"ah":100,"volt":"12"}` → expected 8.0 Hours, observed 8.0 Hours
- `{"fans":0,"leds":4,"tvWifi":72,"ah":100,"volt":"24"}` → expected 16.0 Hours, observed 16.0 Hours
- `{"fans":0,"leds":0,"tvWifi":0,"ah":100,"volt":"12"}` → expected 0.0 Hours, observed 0.0 Hours

### tool-ac-ton

- `{"len":12,"wid":10,"topFloor":"no","hoursDay":4,"unitRate":5}` → expected 1.0 Ton, observed 1.0 Ton
- `{"len":12,"wid":10,"topFloor":"no","hoursDay":4,"unitRate":5}` → expected ₹399, observed ₹399
- `{"len":12,"wid":10,"topFloor":"yes","hoursDay":4,"unitRate":5}` → expected 1.5 Ton, observed 1.5 Ton

### tool-compost-pit

- `{"l":5,"w":4,"d":2,"type":"silage"}` → expected 0.68 Tons (680 kg), observed 0.68 Tons (680 kg)
- `{"l":5,"w":4,"d":2,"type":"fym"}` → expected 0.74 Tons (736 kg), observed 0.74 Tons (736 kg)

### tool-nps

- `{"monthly":1000,"years":1,"retPct":0,"annuityPct":40,"annuityRate":5}` → expected ₹20/mo, observed ₹20/mo
- `{"monthly":1000,"years":1,"retPct":0,"annuityPct":40,"annuityRate":5}` → expected ₹7,200, observed ₹7,200
- `{"monthly":1000,"years":1,"retPct":0,"annuityPct":100,"annuityRate":5}` → expected ₹50/mo, observed ₹50/mo

### tool-plaster

- `{"length":20,"height":10,"walls":1,"deduct":50,"thick":"12","ratio":"5"}` → expected 2 Bags, observed 2 Bags
- `{"length":20,"height":10,"walls":1,"deduct":50,"thick":"12","ratio":"5"}` → expected 150 sq ft, observed 150 sq ft
- `{"length":20,"height":10,"walls":1,"deduct":200,"thick":"12","ratio":"5"}` → expected 0 Bags, observed 0 Bags

### tool-rebar

- `{"dia":"12","lenFt":10,"count":3,"rateKg":50}` → expected 8.1 kg, observed 8.1 kg
- `{"dia":"12","lenFt":10,"count":3,"rateKg":50}` → expected ₹406, observed ₹406

### tool-income-tax

- `{"gross":1285000,"stdDed":75000,"sec80c":0,"sec80d":0,"hraEx":0}` → expected ₹10,400, observed ₹10,400
- `{"gross":1275000,"stdDed":75000,"sec80c":0,"sec80d":0,"hraEx":0}` → expected ₹0, observed ₹0
- `{"gross":1675000,"stdDed":75000,"sec80c":0,"sec80d":0,"hraEx":0}` → expected ₹1,24,800, observed ₹1,24,800
- `{"gross":0,"stdDed":75000,"sec80c":0,"sec80d":0,"hraEx":0}` → expected ₹0, observed ₹0
- `{"gross":-1,"stdDed":75000,"sec80c":0,"sec80d":0,"hraEx":0}` → expected —, observed —
- `{"gross":5000001,"stdDed":75000,"sec80c":0,"sec80d":0,"hraEx":0}` → expected —, observed —

### tool-ppf

- `{"yearly":500,"years":15,"rate":0}` → expected ₹7,500, observed ₹7,500

### tool-epf

- `{"basic":10000,"years":1,"hike":0,"rate":0}` → expected ₹18,804, observed ₹18,804

### tool-hra

- `{"basic":600000,"hraRec":240000,"rent":180000,"metro":"metro"}` → expected ₹1,20,000, observed ₹1,20,000
- `{"basic":600000,"hraRec":240000,"rent":60000,"metro":"metro"}` → expected ₹0, observed ₹0
- `{"basic":600000,"hraRec":400000,"rent":500000,"metro":"nonmetro"}` → expected ₹2,40,000, observed ₹2,40,000

### tool-gratuity

- `{"salary":26000,"years":7}` → expected ₹1,05,000, observed ₹1,05,000
- `{"salary":26000,"years":4}` → expected ₹0, observed ₹0

### tool-sgb-gold

- `{"amount":10000,"years":8,"goldCagr":0,"makingPct":0}` → expected ₹12,000, observed ₹12,000

### tool-restaurant

- `{"inputs":{"rst-b":999.5,"rst-t":5,"rst-p":3},"run":"btn-run-rst","output":"rst-res","language":"en"}` → expected ₹349.83 / person, observed ₹349.83 / person
- `{"inputs":{"rst-b":0,"rst-t":0,"rst-p":1},"run":"btn-run-rst","output":"rst-res","language":"te"}` → expected ₹0.00 / వ్యక్తికి, observed ₹0.00 / వ్యక్తికి
- `{"inputs":{"rst-p":0},"run":"btn-run-rst","output":"rst-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"rst-p":-1},"run":"btn-run-rst","output":"rst-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"rst-p":1.5},"run":"btn-run-rst","output":"rst-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"rst-p":""},"run":"btn-run-rst","output":"rst-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"rst-p":1e+100},"run":"btn-run-rst","output":"rst-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"rst-b":1e+200},"run":"btn-run-rst","output":"rst-output","language":"en"}` → expected Hidden, observed Hidden

### tool-work

- `{"inputs":{"wk-r":80,"wk-h":8,"wk-ot":2},"run":"btn-run-wk","output":"wk-tot","language":"en"}` → expected ₹880, observed ₹880
- `{"inputs":{"wk-r":80,"wk-h":1.25,"wk-ot":0.5},"run":"btn-run-wk","output":"wk-tot","language":"en"}` → expected ₹160, observed ₹160

### tool-dairy

- `{"inputs":{"dr-m":1.5,"dr-e":1,"dr-r":40.5,"dr-d":29,"dr-a":2},"run":"btn-run-dr","output":"dr-bill","language":"en"}` → expected ₹2,734, observed ₹2,734
- `{"inputs":{"dr-m":1.5,"dr-e":1,"dr-r":40.5,"dr-d":29,"dr-a":2},"run":"btn-run-dr","output":"dr-lit","language":"en"}` → expected 67.5 Liters (27 days), observed 67.5 Liters (27 days)
- `{"inputs":{"dr-m":1.5,"dr-e":1,"dr-r":40.5,"dr-d":29,"dr-a":29},"run":"btn-run-dr","output":"dr-bill","language":"en"}` → expected ₹0, observed ₹0

### tool-house

- `{"inputs":{"hs-a":1200.5,"hs-r":2000},"run":"btn-run-hs","output":"hs-tot","language":"en"}` → expected ₹24,01,000, observed ₹24,01,000
- `{"inputs":{"hs-a":0,"hs-r":2000},"run":"btn-run-hs","output":"hs-tot","language":"en"}` → expected ₹0, observed ₹0
- `{"inputs":{"hs-a":1200,"hs-r":0},"run":"btn-run-hs","output":"hs-tot","language":"en"}` → expected ₹0, observed ₹0
- `{"inputs":{"hs-a":1200,"hs-r":-1},"run":"btn-run-hs","output":"hs-output","language":"en"}` → expected Hidden, observed Hidden

### tool-fencing

- `{"inputs":{"fc-p":45.5,"fc-r":80},"run":"btn-run-fc","output":"fc-tot","language":"en"}` → expected ₹3,640, observed ₹3,640
- `{"inputs":{"fc-p":0,"fc-r":80},"run":"btn-run-fc","output":"fc-tot","language":"en"}` → expected ₹0, observed ₹0

### tool-water-bill

- `{"inputs":{"wb-t":"meter","wb-u":9},"run":"btn-run-wb","output":"wb-tot","language":"en"}` → expected ₹150, observed ₹150
- `{"inputs":{"wb-t":"meter","wb-u":10.5},"run":"btn-run-wb","output":"wb-tot","language":"en"}` → expected ₹158, observed ₹158
- `{"inputs":{"wb-t":"flat","wb-u":0},"run":"btn-run-wb","output":"wb-tot","language":"en"}` → expected ₹350, observed ₹350

### tool-salary

- `{"inputs":{"sl-c":480000,"sl-p":1800,"sl-t":200},"run":"btn-run-sl","output":"sl-in","language":"en"}` → expected ₹38,000, observed ₹38,000
- `{"inputs":{"sl-c":480000,"sl-p":0,"sl-t":0},"run":"btn-run-sl","output":"sl-in","language":"en"}` → expected ₹40,000, observed ₹40,000

### tool-bmi

- `{"inputs":{"bm-w":80,"bm-h":200},"run":"btn-run-bm","output":"bm-score","language":"en"}` → expected 20.0 (Normal Healthy Weight), observed 20.0 (Normal Healthy Weight)
- `{"inputs":{"bm-w":81,"bm-h":200},"run":"btn-run-bm","output":"bm-score","language":"en"}` → expected 20.3 (Normal Healthy Weight), observed 20.3 (Normal Healthy Weight)

### tool-margin

- `{"inputs":{"pm-cost":100,"pm-target-margin":100},"run":"btn-run-pm","output":"pm-output","language":"en"}` → expected Enter a positive cost and a target margin below 100%., observed Enter a positive cost and a target margin below 100%.

### tool-speed

- `{"inputs":{"sp-val":1,"sp-unit":"ms"},"run":"btn-sp-conv","output":"sp-conv-hero-val","language":"en"}` → expected 3.6 km/h, observed 3.6 km/h
- `{"inputs":{"sp-val":12.5,"sp-unit":"ms"},"run":"btn-sp-conv","output":"sp-conv-hero-val","language":"en"}` → expected 45 km/h, observed 45 km/h

### tool-storage

- `{"inputs":{"st-val":1500,"st-unit":"MB"},"run":null,"output":"st-hero-val","language":"en"}` → expected 1.5 GB, observed 1.5 GB
- `{"inputs":{"st-val":1536,"st-unit":"MB"},"run":"btn-st-bin","output":"st-hero-val","language":"en"}` → expected 1.5 GiB, observed 1.5 GiB

### tool-weight

- `{"inputs":{"wt-val":1250},"run":null,"output":"#wt-output .res-hero-main","language":"en"}` → expected 1.25 kg, observed 1.25 kg

### tool-volume

- `{"inputs":{"vl-val":1250},"run":null,"output":"#vl-output .res-hero-main","language":"en"}` → expected 1.25 litre, observed 1.25 litre

### tool-water

- `{"inputs":{"wt-d":2,"wt-h":1,"wt-hp":1},"run":"btn-run-wt","output":"wt-lit","language":"en"}` → expected 89 Liters, observed 89 Liters
- `{"inputs":{"wt-d":2,"wt-h":1,"wt-hp":1},"run":"btn-run-wt","output":"wt-tm","language":"en"}` → expected 2 Mins, observed 2 Mins

### tool-fuel

- `{"inputs":{"fl-d":120,"fl-m":20,"fl-p":100,"fl-pp":4,"fl-t":100},"run":"btn-run-fl","output":"fl-share","language":"en"}` → expected ₹175 / person, observed ₹175 / person

### tool-fuel-economy

- `{"inputs":{"fe-val":20,"fe-mode":"kml_l100k","fe-price":100},"run":"btn-run-fe","output":"fe-cost-km","language":"en"}` → expected ₹5.00 / KM, observed ₹5.00 / KM
- `{"inputs":{"fe-val":5,"fe-mode":"l100k_kml","fe-price":100},"run":"btn-run-fe","output":"fe-eq-kml","language":"en"}` → expected 20.0 KM/L, observed 20.0 KM/L

### tool-stats

- `{"inputs":{"st-in":"-3.5, 0, 2.5, 5"},"run":null,"output":"#st-output .res-hero-main","language":"en"}` → expected Mean: 1.00, observed Mean: 1.00
- `{"inputs":{"st-in":"-3.5, 0, 2.5, 5"},"run":null,"output":"#st-output .res-hero-sub","language":"en"}` → expected Median: 1.25 | Sum: 4, observed Median: 1.25 | Sum: 4

### tool-appliances

- `{"inputs":{"ap-ac-qty":1,"ap-ac-hrs":2,"ap-fridge-qty":0,"ap-fan-qty":0,"ap-light-qty":0,"ap-geyser-qty":0,"ap-pump-qty":0,"ap-tv-qty":0,"ap-tariff":5},"run":"btn-run-ap","output":"ap-total-cost","language":"en"}` → expected ₹420 / mo (@ ₹5/unit), observed ₹420 / mo (@ ₹5/unit)
- `{"inputs":{"ap-ac-qty":0,"ap-ac-hrs":2,"ap-fridge-qty":0,"ap-fan-qty":0,"ap-light-qty":0,"ap-geyser-qty":0,"ap-pump-qty":0,"ap-tv-qty":0,"ap-tariff":5},"run":"btn-run-ap","output":"ap-total-cost","language":"en"}` → expected ₹0 / mo (@ ₹5/unit), observed ₹0 / mo (@ ₹5/unit)

### tool-borewell

- `{"inputs":{"bw-d":100,"bw-r":150,"bw-cd":0,"bw-mob":0,"bw-flush":0,"bw-geo":0,"bw-pump-cost":0,"bw-pipe-rate":0},"run":"btn-run-bw","output":"bw-dc","language":"en"}` → expected ₹15,000, observed ₹15,000
- `{"inputs":{"bw-d":0,"bw-r":150,"bw-cd":0,"bw-mob":0,"bw-flush":0,"bw-geo":0,"bw-pump-cost":0,"bw-pipe-rate":0},"run":"btn-run-bw","output":"bw-dc","language":"en"}` → expected ₹0, observed ₹0

### tool-calorie

- `{"inputs":{"cal-wt":70,"cal-ht":180,"cal-age":30},"run":"btn-run-cal","output":"cal-bmr","language":"en"}` → expected 1,680 kcal, observed 1,680 kcal
- `{"inputs":{"cal-wt":64.5,"cal-ht":164,"cal-age":40},"run":"btn-run-cal","output":"cal-bmr","language":"en"}` → expected 1,475 kcal, observed 1,475 kcal

### tool-car-loan

- `{"inputs":{"cl-ex":600000,"cl-rto":0,"cl-ins":0,"cl-dp":120000,"cl-rate":0,"cl-tenure":5},"run":"btn-run-cl","output":"cl-emi","language":"en"}` → expected ₹8,000 / mo, observed ₹8,000 / mo
- `{"inputs":{"cl-ex":600000,"cl-rto":0,"cl-ins":0,"cl-dp":600000,"cl-rate":0,"cl-tenure":5},"run":"btn-run-cl","output":"cl-emi","language":"en"}` → expected ₹0 / mo, observed ₹0 / mo

### tool-cattle-feed

- `{"inputs":{"cf-liters":12.5,"cf-milk-price":40},"run":"btn-run-cf","output":"cf-gross-rev","language":"en"}` → expected ₹500, observed ₹500
- `{"inputs":{"cf-liters":0,"cf-milk-price":40},"run":"btn-run-cf","output":"cf-gross-rev","language":"en"}` → expected ₹0, observed ₹0

### tool-concrete

- `{"inputs":{"cc-cft":100,"cc-grade":"custom","cc-cust-c":1,"cc-cust-s":2,"cc-cust-g":3},"run":"btn-run-cc","output":"cc-cement","language":"en"}` → expected 21 Bags, observed 21 Bags
- `{"inputs":{"cc-cft":1,"cc-grade":"custom","cc-cust-c":1,"cc-cust-s":2,"cc-cust-g":3},"run":"btn-run-cc","output":"cc-cement","language":"en"}` → expected 1 Bags, observed 1 Bags

### tool-cotton

- `{"inputs":{"ct-mode":"bags","ct-bags":4,"ct-gross":200,"ct-tare":0,"ct-moist":0,"ct-rate":5000,"ct-hamali":0,"ct-trans":0,"ct-cess":0},"run":"btn-run-ct","output":"ct-net","language":"en"}` → expected ₹10,000, observed ₹10,000
- `{"inputs":{"ct-mode":"bags","ct-bags":4,"ct-gross":0,"ct-tare":0,"ct-moist":0,"ct-rate":5000,"ct-hamali":0,"ct-trans":0,"ct-cess":0},"run":"btn-run-ct","output":"ct-net","language":"en"}` → expected ₹0, observed ₹0

### tool-date-calc

- `{"inputs":{"dd-sdate":"2024-02-28","dd-edate":"2024-03-02"},"run":"btn-run-dd-diff","output":"dd-total-days","language":"en"}` → expected 3 Days, observed 3 Days
- `{"inputs":{"dd-sdate":"2024-02-29","dd-edate":"2024-02-29"},"run":"btn-run-dd-diff","output":"dd-total-days","language":"en"}` → expected 0 Days, observed 0 Days

### tool-fertilizer

- `{"inputs":{"ft-acres":1,"ft-guntas":20,"ft-crop":"custom","ft-cust-u":1.2,"ft-cust-d":0.8,"ft-cust-p":1},"run":"btn-run-ft","output":"ft-hero-bags","language":"en"}` → expected 4.5 Bags, observed 4.5 Bags
- `{"inputs":{"ft-acres":1,"ft-guntas":0,"ft-crop":"custom","ft-cust-u":1.2,"ft-cust-d":0.8,"ft-cust-p":1},"run":"btn-run-ft","output":"ft-hero-bags","language":"en"}` → expected 3.0 Bags, observed 3.0 Bags

### tool-geom

- `{"inputs":{"gm-shape":"sphere","gm-r":3},"run":"btn-run-gm","output":"gm-res","language":"en"}` → expected Volume = 113.10 | Surface = 113.10, observed Volume = 113.10 | Surface = 113.10
- `{"inputs":{"gm-shape":"sphere","gm-r":1},"run":"btn-run-gm","output":"gm-res","language":"en"}` → expected Volume = 4.19 | Surface = 12.57, observed Volume = 4.19 | Surface = 12.57

### tool-gold

- `{"inputs":{"gd-r":50000,"gd-w":4,"gd-va":10,"gd-mk":0,"gd-old":0},"run":"btn-run-gd","output":"gd-net","language":"en"}` → expected ₹22,660, observed ₹22,660
- `{"inputs":{"gd-r":50000,"gd-w":4,"gd-va":10,"gd-mk":0,"gd-old":22660},"run":"btn-run-gd","output":"gd-net","language":"en"}` → expected ₹0, observed ₹0

### tool-gold-chit

- `{"inputs":{"gc-inst":1000,"gc-months":10,"gc-gold-rate":55000},"run":"btn-run-gold-chit","output":"gc-total-val","language":"en"}` → expected ₹11,000, observed ₹11,000
- `{"inputs":{"gc-inst":1250,"gc-months":12,"gc-gold-rate":65000},"run":"btn-run-gold-chit","output":"gc-weight","language":"en"}` → expected 2.50 Grams (~0.21 Tolas), observed 2.50 Grams (~0.21 Tolas)

### tool-gold-exchange

- `{"inputs":{"gx-gross":12,"gx-stones":2,"gx-purity":"75.0","gx-melt":10,"gx-rate24":6000},"run":"btn-run-gx","output":"gx-exchange-val","language":"en"}` → expected ₹40,500, observed ₹40,500
- `{"inputs":{"gx-gross":12,"gx-stones":12,"gx-purity":"75.0","gx-melt":10,"gx-rate24":6000},"run":"btn-run-gx","output":"gx-exchange-val","language":"en"}` → expected ₹0, observed ₹0

### tool-gold-loan

- `{"inputs":{"gl-gross":11,"gl-deduct":1,"gl-pur":"0.9990","gl-rate":60000,"gl-ltv":75,"gl-int":12},"run":"btn-run-gl","output":"gl-max-loan","language":"en"}` → expected ₹44,955, observed ₹44,955
- `{"inputs":{"gl-gross":11,"gl-deduct":11,"gl-pur":"0.9990","gl-rate":60000,"gl-ltv":75,"gl-int":12},"run":"btn-run-gl","output":"gl-max-loan","language":"en"}` → expected ₹0, observed ₹0

### tool-land-partition

- `{"inputs":{"lp-acres":1,"lp-guntas":0,"lp-shares":2},"run":"btn-run-lp","output":"lp-share-gajam","language":"en"}` → expected 2,420.00 sq yd (21,780.00 sq ft), observed 2,420.00 sq yd (21,780.00 sq ft)
- `{"inputs":{"lp-acres":0,"lp-guntas":1,"lp-shares":2},"run":"btn-run-lp","output":"lp-share-gajam","language":"en"}` → expected 60.50 sq yd (544.50 sq ft), observed 60.50 sq yd (544.50 sq ft)
- `{"inputs":{"lp-acres":"1","lp-guntas":"10","lp-shares":"4","lp-road":"0","lp-fr-rate":"0","lp-bk-rate":"0"},"run":"btn-run-lp","output":"lp-share-gajam","language":"en"}` → expected 1,512.50 sq yd (13,612.50 sq ft), observed 1,512.50 sq yd (13,612.50 sq ft)
- `{"inputs":{"lp-acres":"1","lp-guntas":"10","lp-shares":"4","lp-road":"0","lp-fr-rate":"2.5","lp-bk-rate":"2"},"run":"btn-run-lp","output":"lp-comp-cash","language":"en"}` → expected ₹378.13 (or +189.06 sq yd to back share), observed ₹378.13 (or +189.06 sq yd to back share)
- `{"inputs":{"lp-acres":"1","lp-guntas":"10","lp-shares":"0","lp-road":"0","lp-fr-rate":"0","lp-bk-rate":"0"},"run":"btn-run-lp","output":"lp-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"lp-acres":"1","lp-guntas":"10","lp-shares":"2.5","lp-road":"0","lp-fr-rate":"0","lp-bk-rate":"0"},"run":"btn-run-lp","output":"lp-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"lp-acres":"1e308","lp-guntas":"10","lp-shares":"4","lp-road":"0","lp-fr-rate":"0","lp-bk-rate":"0"},"run":"btn-run-lp","output":"lp-output","language":"en"}` → expected Hidden, observed Hidden

### tool-layout

- `{"inputs":{"ly-acres":1,"ly-guntas":0,"ly-plotsize":200,"ly-roads":20,"ly-parks":5,"ly-util":0},"run":"btn-run-ly","output":"ly-plot-count","language":"en"}` → expected 18 Plots (200 Sq. Yds each), observed 18 Plots (200 Sq. Yds each)
- `{"inputs":{"ly-acres":1,"ly-guntas":0,"ly-plotsize":200,"ly-roads":95,"ly-parks":5,"ly-util":0},"run":"btn-run-ly","output":"ly-plot-count","language":"en"}` → expected 0 Plots (200 Sq. Yds each), observed 0 Plots (200 Sq. Yds each)
- `{"inputs":{"ly-acres":1,"ly-guntas":0,"ly-plotsize":200,"ly-roads":96,"ly-parks":5,"ly-util":0},"run":"btn-run-ly","output":"ly-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"ly-acres":"1e308","ly-guntas":"0"},"run":"btn-run-ly","output":"ly-output","language":"en"}` → expected Hidden, observed Hidden

### tool-leveling

- `{"inputs":{"lv-area":450,"lv-depth":0.5,"lv-trip-cost":500},"run":"btn-run-level","output":"lv-cost","language":"en"}` → expected ₹1,500, observed ₹1,500
- `{"inputs":{"lv-area":200,"lv-depth":0.5,"lv-trip-cost":500},"run":"btn-run-level","output":"lv-cost","language":"en"}` → expected ₹500, observed ₹500

### tool-livestock

- `{"inputs":{"ls-wt":50,"ls-dress":50,"ls-cost":8000,"ls-retail":400,"ls-byprod":500},"run":"btn-run-ls","output":"ls-profit","language":"en"}` → expected +₹2,500, observed +₹2,500
- `{"inputs":{"ls-wt":50,"ls-dress":50,"ls-cost":12000,"ls-retail":400,"ls-byprod":500},"run":"btn-run-ls","output":"ls-profit","language":"en"}` → expected −₹1,500, observed −₹1,500

### tool-meter-vaddi

- `{"inputs":{"mv-p":10000,"mv-d":350,"mv-days":30,"mv-cut":500},"run":"btn-run-mv","output":"mv-interest","language":"en"}` → expected ₹1,000, observed ₹1,000
- `{"inputs":{"mv-p":10000,"mv-d":500,"mv-days":20,"mv-cut":0},"run":"btn-run-mv","output":"mv-interest","language":"en"}` → expected ₹0, observed ₹0

### tool-mirchi

- `{"inputs":{"mc-bags":2,"mc-bag-wt":50,"mc-tare":1,"mc-moist":22,"mc-rate":10000,"mc-hamali":0,"mc-cess":0},"run":"btn-run-mc","output":"mc-net-cash","language":"en"}` → expected ₹8,820, observed ₹8,820
- `{"inputs":{"mc-bags":2,"mc-bag-wt":50,"mc-tare":1,"mc-moist":12,"mc-rate":10000,"mc-hamali":0,"mc-cess":0},"run":"btn-run-mc","output":"mc-net-cash","language":"en"}` → expected ₹9,800, observed ₹9,800

### tool-paddy

- `{"inputs":{"pd-bags":10,"pd-weight":50,"pd-rate":2000,"pd-tare":0,"pd-moisture":0,"pd-expenses":500},"run":"btn-run-paddy","output":"pd-net","language":"en"}` → expected ₹9,500, observed ₹9,500
- `{"inputs":{"pd-bags":10,"pd-weight":50,"pd-rate":0,"pd-tare":0,"pd-moisture":0,"pd-expenses":500},"run":"btn-run-paddy","output":"pd-net","language":"en"}` → expected ₹0, observed ₹0
- `{"inputs":{"pd-bags":10,"pd-weight":50,"pd-rate":2000,"pd-tare":0,"pd-moisture":100,"pd-expenses":500},"run":"btn-run-paddy","output":"pd-net","language":"en"}` → expected ₹0, observed ₹0
- `{"inputs":{"pd-bags":10,"pd-weight":50,"pd-rate":2000,"pd-tare":0,"pd-moisture":101,"pd-expenses":500},"run":"btn-run-paddy","output":"pd-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"pd-bags":1e+100,"pd-weight":50,"pd-rate":2000,"pd-tare":0,"pd-moisture":0,"pd-expenses":500},"run":"btn-run-paddy","output":"pd-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"pd-bags":"3","pd-weight":"40","pd-tare":"580","pd-moisture":"2","pd-rate":"2461","pd-expenses":"0"},"run":"btn-run-paddy","output":"pd-qnt","language":"en"}` → expected 1.16 Qnt (115.89 kg), observed 1.16 Qnt (115.89 kg)

### tool-paint

- `{"inputs":{"pt-area":100,"pt-height":10},"run":"btn-run-pt","output":"pt-surf-area","language":"en"}` → expected 350 Sq.Ft, observed 350 Sq.Ft
- `{"inputs":{"pt-area":100,"pt-height":12},"run":"btn-run-pt","output":"pt-surf-area","language":"en"}` → expected 420 Sq.Ft, observed 420 Sq.Ft

### tool-plot

- `{"inputs":{"pt-area":100,"pt-rate":500,"pt-reg":5,"pt-broker":2},"run":"btn-run-plot","output":"pt-total","language":"en"}` → expected ₹53,500, observed ₹53,500
- `{"inputs":{"pt-area":100,"pt-rate":500,"pt-reg":0,"pt-broker":0},"run":"btn-run-plot","output":"pt-total","language":"en"}` → expected ₹50,000, observed ₹50,000

### tool-post-office

- `{"inputs":{"po-amt":500},"run":"btn-run-pord","output":"po-invested","language":"en"}` → expected ₹30,000, observed ₹30,000
- `{"inputs":{"po-amt":100},"run":"btn-run-pord","output":"po-invested","language":"en"}` → expected ₹6,000, observed ₹6,000

### tool-spray

- `{"inputs":{"sp-acres":1,"sp-guntas":20,"sp-tank-size":15,"sp-chem-dose":20,"sp-tanks-per-ac":2},"run":"btn-run-spray","output":"sp-tot-water","language":"en"}` → expected 45 Liters, observed 45 Liters
- `{"inputs":{"sp-acres":0,"sp-guntas":1,"sp-tank-size":15,"sp-chem-dose":20,"sp-tanks-per-ac":2},"run":"btn-run-spray","output":"sp-tot-water","language":"en"}` → expected 15 Liters, observed 15 Liters

### tool-ssy

- `{"inputs":{"ssy-amt":12000,"ssy-age":1},"run":"btn-run-ssy","output":"ssy-invested","language":"en"}` → expected ₹1,80,000, observed ₹1,80,000
- `{"inputs":{"ssy-amt":150000,"ssy-age":1},"run":"btn-run-ssy","output":"ssy-invested","language":"en"}` → expected ₹22,50,000, observed ₹22,50,000

### tool-tiles

- `{"inputs":{"tl-l":10,"tl-w":10,"tl-box-sqft":10,"tl-waste":10,"tl-rate":20},"run":"btn-run-tl","output":"tl-cost","language":"en"}` → expected ₹2,200, observed ₹2,200
- `{"inputs":{"tl-l":10,"tl-w":10,"tl-box-sqft":10,"tl-waste":0,"tl-rate":20},"run":"btn-run-tl","output":"tl-cost","language":"en"}` → expected ₹2,000, observed ₹2,000
- `{"inputs":{"tl-l":10,"tl-w":10,"tl-box-sqft":10,"tl-waste":10.01,"tl-rate":20},"run":"btn-run-tl","output":"tl-cost","language":"en"}` → expected ₹2,400, observed ₹2,400
- `{"inputs":{"tl-l":10,"tl-w":10,"tl-box-sqft":0,"tl-waste":10,"tl-rate":20},"run":"btn-run-tl","output":"tl-output","language":"en"}` → expected Hidden, observed Hidden

### tool-time-diff

- `{"inputs":{"td-stime":"09:00","td-etime":"11:45","td-break":15},"run":"btn-run-td-diff","output":"td-total-mins","language":"en"}` → expected 150 mins, observed 150 mins
- `{"inputs":{"td-stime":"09:00","td-etime":"09:00","td-break":0},"run":"btn-run-td-diff","output":"td-total-mins","language":"en"}` → expected 0 mins, observed 0 mins

### tool-chit

- `{"inputs":{"cf-v":100000,"cf-m":20,"cf-b":20000,"cf-bid-month":5},"run":"btn-run-cf","output":"#cf-output .output-hero-val","language":"en"}` → expected ₹80,000, observed ₹80,000
- `{"inputs":{"cf-v":100000,"cf-m":20,"cf-b":0,"cf-bid-month":5},"run":"btn-run-cf","output":"#cf-output .output-hero-val","language":"en"}` → expected ₹1,00,000, observed ₹1,00,000

### tool-converter

- `{"inputs":{"uc-f":"Acres","uc-t":"Gunthas","uc-v":1.5},"run":null,"output":"uc-res","language":"en"}` → expected 60 Gunthas, observed 60 Gunthas
- `{"inputs":{"uc-f":"Acres","uc-t":"Gunthas","uc-v":0},"run":null,"output":"uc-res","language":"en"}` → expected 0 Gunthas, observed 0 Gunthas
- `{"inputs":{"uc-c":"temperature","uc-f":"°F","uc-t":"°C","uc-v":"212"},"run":null,"output":"uc-res","language":"en"}` → expected 100 °C, observed 100 °C
- `{"inputs":{"uc-c":"energy","uc-f":"kWh","uc-t":"kJ","uc-v":"2"},"run":null,"output":"uc-res","language":"en"}` → expected 7200 kJ, observed 7200 kJ
- `{"inputs":{"uc-c":"data","uc-f":"MiB","uc-t":"bytes","uc-v":"1"},"run":null,"output":"uc-res","language":"en"}` → expected 1048576 bytes, observed 1048576 bytes
- `{"inputs":{"uc-c":"temperature","uc-f":"K","uc-t":"°C","uc-v":"-1"},"run":null,"output":"uc-res","language":"en"}` → expected —, observed —

### tool-currency

- `{"inputs":{"cr-from":"USD","cr-to":"INR","cr-v":2.5},"run":"btn-run-cr","output":"cr-res","language":"en"}` → expected —, observed —
- `{"inputs":{"cr-from":"USD","cr-to":"USD","cr-v":2.5},"run":"btn-run-cr","output":"cr-res","language":"en"}` → expected $ 2.50, observed $ 2.50
- `{"inputs":{"cr-from":"USD","cr-to":"INR","cr-v":2.5,"cr-custom":80},"run":"btn-run-cr","output":"cr-res","language":"en"}` → expected ₹ 200.00, observed ₹ 200.00
- `{"inputs":{"cr-from":"USD","cr-to":"INR","cr-v":0,"cr-custom":80},"run":"btn-run-cr","output":"cr-res","language":"en"}` → expected ₹ 0.00, observed ₹ 0.00

### tool-drip

- `{"inputs":{"drip-system":"custom","drip-cust-cost":20000,"drip-acres":1,"drip-guntas":20,"drip-venturi":"no"},"run":"btn-run-drip","output":"drip-total-cost","language":"en"}` → expected ₹30,000, observed ₹30,000
- `{"inputs":{"drip-system":"sprinkler","drip-acres":3,"drip-guntas":0,"drip-venturi":"no","drip-category":"sc_st"},"run":"btn-run-drip","output":"drip-subsidy-val","language":"en"}` → expected 65% (₹45,500), observed 65% (₹45,500)

### tool-grocery

- `{"inputs":{"gr-rate-kg":80,"gr-buy-g":375},"run":null,"output":"#gr-output .res-hero-main","language":"en"}` → expected ₹ 30, observed ₹ 30
- `{"inputs":{"gr-rate-kg":80,"gr-buy-g":0},"run":null,"output":"#gr-output .res-hero-main","language":"en"}` → expected ₹ 0, observed ₹ 0

### tool-house-tax

- `{"inputs":{"ht-body":"panchayat","ht-type":"rcc","ht-unit":"gajalu","ht-area":100,"ht-age":0},"run":"btn-run-ht","output":"ht-basic-tax","language":"en"}` → expected ₹1,125, observed ₹1,125
- `{"inputs":{"ht-body":"panchayat","ht-type":"rcc","ht-unit":"gajalu","ht-area":100,"ht-age":20},"run":"btn-run-ht","output":"ht-basic-tax","language":"en"}` → expected ₹900, observed ₹900

### tool-irrigation

- `{"inputs":{"ir-acres":1,"ir-crop":"4.5","ir-stage":"0.75","ir-method":"0.75"},"run":"btn-run-ir","output":"#ir-output .res-hero-main","language":"en"}` → expected 18,211 L/day, observed 18,211 L/day
- `{"inputs":{"ir-acres":0.5,"ir-crop":"4.5","ir-stage":"0.75","ir-method":"0.75"},"run":"btn-run-ir","output":"#ir-output .res-hero-main","language":"en"}` → expected 9,105 L/day, observed 9,105 L/day

### tool-plant-population

- `{"inputs":{"pp-ac":1,"pp-row":100,"pp-plant":100,"pp-gap":0},"run":"btn-run-pp","output":"#pp-output .res-hero-main","language":"en"}` → expected 4,047 Plants, observed 4,047 Plants
- `{"inputs":{"pp-ac":1,"pp-row":100,"pp-plant":100,"pp-gap":10},"run":"btn-run-pp","output":"#pp-output .res-hero-main","language":"en"}` → expected 4,452 Plants, observed 4,452 Plants

### tool-mudra

- `{"inputs":{"md-cost":150000,"md-margin":20,"md-rate":0,"md-tenure":12},"run":"btn-run-md","output":"md-emi","language":"en"}` → expected ₹10,000 / mo, observed ₹10,000 / mo
- `{"inputs":{"md-cost":150000,"md-margin":20,"md-rate":0,"md-tenure":0},"run":"btn-run-md","output":"md-output","language":"en"}` → expected Hidden, observed Hidden

### tool-multi-buy

- `{"inputs":{"mb-type":"bogo","mb-f1":2,"mb-f2":1,"mb-f3":60},"run":"btn-run-mb","output":"mb-eff-price","language":"en"}` → expected ₹40.00 / unit, observed ₹40.00 / unit
- `{"inputs":{"mb-type":"bogo","mb-f1":2,"mb-f2":0,"mb-f3":60},"run":"btn-run-mb","output":"mb-eff-price","language":"en"}` → expected ₹60.00 / unit, observed ₹60.00 / unit

### tool-power

- `{"inputs":{"eb-mode":"agri","eb-agri-hp":3,"eb-agri-hrs":5,"eb-agri-days":20},"run":"btn-run-eb","output":"eb-energy","language":"en"}` → expected 224 kWh (Units), observed 224 kWh (Units)
- `{"inputs":{"eb-mode":"agri","eb-agri-hp":3,"eb-agri-hrs":1,"eb-agri-days":1},"run":"btn-run-eb","output":"eb-energy","language":"en"}` → expected 2 kWh (Units), observed 2 kWh (Units)

### tool-solar

- `{"inputs":{"sl-cap":2,"sl-tariff":7},"run":"btn-run-sl","output":"sl-gen","language":"en"}` → expected ~258 Units / mo, observed ~258 Units / mo
- `2.5 kWp: ₹60,000 plus half of ₹18,000` → expected 69000, observed 69000
- `At 12 kWp the central general-state benchmark is capped` → expected 78000, observed 78000
- `Zero capacity has zero subsidy` → expected 0, observed 0
- `{"inputs":{"sl-cap":5,"sl-tariff":7},"run":"btn-run-sl","output":"sl-subsidy","language":"en"}` → expected ₹78,000, observed ₹78,000

### tool-survey

- `{"inputs":{"sv-mode":"triangle","sv-t-a":30,"sv-t-b":40,"sv-t-c":50},"run":"btn-run-sv","output":"sv-sqft","language":"en"}` → expected 600 Sq Ft, observed 600 Sq Ft
- `{"inputs":{"sv-mode":"triangle","sv-t-a":3,"sv-t-b":4,"sv-t-c":5},"run":"btn-run-sv","output":"sv-sqft","language":"en"}` → expected 6 Sq Ft, observed 6 Sq Ft

### tool-tractor

- `{"inputs":{"tr-mode":"direct","tr-rate":600,"tr-h":1,"tr-m":30,"tr-diesel-cost":0,"tr-batta":0},"run":null,"output":"#tr-output .res-hero-main","language":"en"}` → expected ₹ 900, observed ₹ 900
- `{"inputs":{"tr-mode":"direct","tr-rate":600,"tr-h":0,"tr-m":15,"tr-diesel-cost":0,"tr-batta":0},"run":null,"output":"#tr-output .res-hero-main","language":"en"}` → expected ₹ 150, observed ₹ 150

### tool-words

- `{"inputs":{"wrd-in":"100001"},"run":null,"output":"#wrd-result-area .res-hero-main","language":"en"}` → expected One Lakh One Rupees Only, observed One Lakh One Rupees Only
- `{"inputs":{"wrd-in":"invalid"},"run":null,"output":"#wrd-result-area .res-hero-main","language":"en"}` → expected --, observed --

### tool-price-compare

- `500 g at ₹50 vs 1 kg at ₹90` → expected 90, observed 90
- `₹100/kg compared with ₹90/kg` → expected 10, observed 10
- `second package has zero weight` → expected false, observed false

### tool-dharani

- `{"inputs":{"dh-val":"1","dh-unit":"acre","dh-rate":"100000","dh-fee-rate":"6.25","dh-extra-fee":"250"},"run":"btn-run-dh","output":"dh-res-guntas","language":"en"}` → expected 40.000 Guntas, observed 40.000 Guntas
- `{"inputs":{"dh-val":"1","dh-unit":"acre","dh-rate":"100000","dh-fee-rate":"6.25","dh-extra-fee":"250"},"run":"btn-run-dh","output":"dh-res-stamp","language":"en"}` → expected ₹6,500, observed ₹6,500
- `{"inputs":{"dh-val":"1","dh-unit":"acre","dh-rate":"100000","dh-fee-rate":"","dh-extra-fee":""},"run":"btn-run-dh","output":"dh-res-stamp","language":"en"}` → expected —, observed —
- `{"inputs":{"dh-val":"1","dh-unit":"acre","dh-rate":"100000","dh-fee-rate":"101","dh-extra-fee":"250"},"run":"btn-run-dh","output":"dh-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"dh-val":"2.5","dh-unit":"gunta","dh-rate":"100000","dh-fee-rate":"6.25","dh-extra-fee":"250"},"run":"btn-run-dh","output":"dh-res-gajam","language":"en"}` → expected 302.5 Gajalu, observed 302.5 Gajalu
- `{"inputs":{"dh-val":"0","dh-unit":"acre","dh-rate":"100000","dh-fee-rate":"6.25","dh-extra-fee":"250"},"run":"btn-run-dh","output":"dh-output","language":"en"}` → expected Hidden, observed Hidden
- `{"inputs":{"dh-val":"-1","dh-unit":"acre","dh-rate":"100000","dh-fee-rate":"6.25","dh-extra-fee":"250"},"run":"btn-run-dh","output":"dh-output","language":"en"}` → expected Hidden, observed Hidden

