# AgroCalc 3.0 — Calculation Accuracy & Validation Report

**Validation Date:** 2026-12-15  
**Central Registry:** `public/js/calculator-registry.js` (`window.AGRO_CALCULATOR_REGISTRY`) + `public/js/rates.config.js` (`window.AGRO_RATES_CONFIG`)  
**Total Verified Calculators:** `110` interactive SPA tools + IBJA Jewellery Calculator (`/gold-silver-rates`) + Debt/Passbook (`public/js/farm-manager.js`) + `9` standalone SEO calculators (`public/*.html`)

---

## 1. Centralized Formula Registry Documentation (`public/js/calculator-registry.js`)

Calculation helpers (`computeVaddi`, `computeLoanEmi`, `computeDharani`, `computePaddy`) and formula metadata (`FORMULA_SPECS` + `listAllSpecs()`) are separated from DOM rendering and shared between core calculators, `Ask AgroCalc`, and automated tests:

| ID & Calculator | Mathematical Formula | Input -> Output Units | Reference / Source (`asOf: 2026-12-15`) | Valid Range & Error Handling | Rounding & Assumptions | Worked Example (`Verified`) |
|---|---|---|---|---|---|---|
| **`tool-vaddi`** (Village Vaddi) | `I = P×(r/100)×(m+d/30); APR = 12r` | ₹, ₹/₹100/mo, months/days or dates -> Interest ₹, Total ₹, APR % | Telangana/AP village simple & annual-rest convention | `P >= 0, r >= 0`; `settlementDate >= loanDate` warning banner | Month/day helper rounded ₹1; 30 days = 1 month | `1,00,000 @ ₹2/mo, 6m 15d -> ₹1,13,000` (`50,000 @ ₹2, 8m -> ₹58,000`) |
| **`tool-loan`** (Loan EMI) | `EMI = P×i×(1+i)^n / ((1+i)^n - 1)`, `i=r/1200` | Principal ₹, Rate % p.a., Yrs/Mos -> EMI ₹, Total Interest ₹ | RBI / Scheduled Commercial Bank reducing-balance amortization | `P > 0, r >= 0, n >= 1`; zero-rate fallback `P/n` | Nearest ₹; optional extra monthly prepayment | `₹10L @ 12%, 1yr -> ₹88,849/mo`; `₹2L @ 12%, 3yr -> ₹6,643/mo` |
| **`tool-flat-loan`** (Flat vs Reducing APR) | Bisection / Newton IRR root vs flat installment | Loan ₹, Flat % p.a., tenure -> Reducing APR % | RBI transparency guidelines | `P > 0, months >= 1` | APR to 2 decimals | `10% flat, 12m -> 17.97% APR` |
| **`tool-sip`** (SIP Wealth) | `FV = P×[((1+i)^n - 1)/i]×(1+i)` (annuity-due) | Monthly ₹, % p.a., Yrs -> Invested, Gain, Maturity ₹ | AMFI SIP compounding convention | `P >= 0, n >= 1` | Nearest ₹; assumes constant monthly NAV growth | `₹10k/mo @ 12%, 10y -> ₹23,23,391` |
| **`tool-fd` / `tool-bank-rd`** | Quarterly compounding `n = 4` (`(1 + r/400)^(4t)`) | Principal/Monthly ₹, % p.a., tenure -> Maturity ₹ | Scheduled Indian Bank quarterly FD/RD convention | `P >= 0, r >= 0` | Nearest ₹; excludes TDS deduction | Verified FD `₹1,08,243`, RD `₹62,311` |
| **`tool-gst`** (GST Invoice) | Add: `Base×(1+r/100)`; Remove: `Total/(1+r/100)`; `CGST=SGST=GST/2` | Amount ₹, Slab % -> Base, GST, CGST, SGST, Total ₹ | GST Council of India | `Amount >= 0, Rate >= 0` | `Math.round()` via `formatCurrency()` | `10,000 <-> 11,800 @ 18%`; `12,345.67 + 18% -> ₹14,568` |
| **`tool-dharani`** (Bhu Bharati Land) | `1 Ac = 40 Gn = 4,840 SqYd = 43,560 SqFt = 100 Cents = 0.404686 Ha; 1 Gn = 121 Gajalu` | Acre, Gunta, Gajam, Cent, SqFt, Ha -> Equivalents + Value ₹ | Telangana Bhu Bharati / CCLA Survey standards | `Area >= 0, Rate >= 0` | 2–4 decimals by unit scale | `1 Acre -> 40 Guntas = 4,840 Gajalu`; `0.25 Ac -> 1,210 Gajalu` |
| **`tool-paddy` / `tool-kata`** | `GrossKg=Bags×BagKg; Tare=Bags×TareKg; MoistureCut=max(0,M-17)%×NetPreCut` | Bags, kg/bag, tare, moisture%, MSP ₹/Qtl -> Net Qtl, ₹, 67% rice | FCI / Telangana Civil Supplies FAQ procurement norms | Non-negative quantities; explicit 17% FAQ limit | Net Quintals 2 decimals; currency integer ₹ | `4,000 kg -> 37.50 Qtl net`; `25×40kg @ 2320 -> 10.00 Qtl` |
| **`tool-agri-loan`** (KCC 4%) | `EffRate = 7% - 3% prompt subvention` (up to ₹3L cap) | Acres, Crop scale of finance -> Limit ₹, 4% interest ₹ | RBI / NABARD KCC Interest Subvention | `Acres >= 0` | Nearest ₹ | `2 Acres Paddy -> ₹90,000 @ 4% = ₹3,600/yr` |
| **`tool-fertilizer` / `tool-spray`** | NPK bags = `Acres × RecDose/Ac`; Tanks = `TotalSprayLiters / TankL` | Acres, Guntas, crop/custom dose, tank size -> Bags/Pumps + Warnings | PJTSAU / Soil Health Card / CIBRC Label reference | Triggers `High Dosage Alert` (>5 bags/ac Urea) & `High Concentration Check` | PPE & label-check advisories mandatory | Tested custom high dose (`6/4/1` urea -> alert; `200ml/tank` -> check) |
| **`tool-pmfby-insurance`** *(New)* | `FarmerRate = min(Actuarial%, Cap%)` (`2%` Kharif, `1.5%` Rabi, `5%` Comm.) | Acres, Sum Insured/Ac, Season, Actuarial %, Shortfall % -> Premium & Claim ₹ | MoA&FW PMFBY Operational Guidelines | `Acres >= 0, Shortfall 0–100%` | Nearest ₹; claim indicative pending CCE | `2 Ac × 50,000 @ 2% cap -> ₹2,000 Farmer Premium` |
| **`tool-cgpa-marks`** *(New)* | `JNTU/OU: (CGPA-0.5)×10`; `CBSE: CGPA×9.5`; `Direct: CGPA×10` | CGPA (0–10) or Marks/Max -> %, Division | JNTUH / OU / CBSE conversion rules | Clamped `0 <= CGPA <= 10`, `Max >= 1` | Percentage to 2 decimals | `JNTU 8.5 CGPA -> 80.00% (Distinction)` |
| **`tool-ev-vs-petrol`** *(New)* | `EV/km = (kWh×Tariff)/Range`; `Petrol/km = FuelPrice/Mileage` | Daily km, kWh, Range, ₹/kWh, ₹/L, km/L -> ₹/km & Annual Savings ₹ | TGSPDCL Domestic Tariff / Energy Ratio | Range & Mileage clamped `>= 1` | ₹/km 2 decimals; annual savings ₹ integer | Verified zero, negative, 1 Cr & `NaN` safety |
| **33 Declarative Tools (`extra-tools.js`)** | Plus Velocity, Storage, Temp, Volume (`test_new_tools.js`) | Wrapped with finite input coercion (`NaN`/`Infinity` -> `0`) | Financial/Engineering standard formulas | Tested on `0`, `-500`, `1,00,00,000` (1 Cr), `NaN` | `Number.isFinite()` formatted | All 33 pass `edge-cases.test.js` without `NaN` |

---

## 2. Debt & Passbook Validation (`public/js/farm-manager.js`)

Verified in `tests/seo-and-farm.test.js`:
- **Debt & Vaddi Ledger:** Monthly village vaddi `r` computes `r × 12% APR` (`₹2/mo -> 24.0% APR`), accrues daily interest (`P × (r/100) × (days/30)` or `days/365` for bank loans), subtracts repayments (`50,000 + 1,000 accrued - 1,000 repaid = ₹50,000`).
- **Land Passbook:** Aggregates `Acres + Guntas / 40` accurately (`2 Ac 20 Gn -> 2.50 Ac = 100.0 Gn = 12,100 Gajalu`).

---

## 3. Policy Rate & Live Rate Governance (`public/js/rates.config.js`, `bullion.js`)

- Static benchmarks carry `source`, `asOf`, and `isIllustrative` flags.
- IBJA Gold & Silver (`999`, `995`, `916`, `750`, `585` gold; `999` silver) enforce `Asia/Kolkata` date keys and **never interpolate missing holidays/weekends** (`tests/bullion.test.js`). When live API fails (`503`), the UI shows `Not Published` / `Unavailable` and offers explicit user-triggered `"Use Indicative Market Rate"` or manual quote entry.
