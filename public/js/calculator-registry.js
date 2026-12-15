/**
 * AgroCalc 3.0 — Centralized Formula & Metadata Registry
 * Separates verified agricultural, financial & unit math from UI rendering.
 */
(function (global) {
  'use strict';

  const FORMULA_SPECS = {
    'tool-vaddi': {
      name: 'Village Monthly Interest (Vaddi)',
      formula: 'I = P × (r / 100) × (months + days / 30); Total = P + I; Annual Compound = P × (1 + 12r/100)^y × (1 + r×remMonths/100)',
      inputUnits: 'Principal (₹), Rate (₹ per ₹100/month), Duration (months/days or dates)',
      outputUnits: 'Interest (₹), Total Payable (₹), APR (% p.a.)',
      source: 'Traditional Telangana/AP village simple & annual-rest compounding convention',
      asOf: '2026-12-15',
      validRange: 'P >= 0, r >= 0, settlementDate >= loanDate',
      rounding: 'Per-month/day helper values rounded to ₹1; totals display rounded ₹',
      assumptions: '30 days = 1 standardized month in direct mode; annual compound applies on full 12-month blocks'
    },
    'tool-loan': {
      name: 'Loan EMI & Mortgage Calculator',
      formula: 'EMI = [P × i × (1 + i)^n] / [(1 + i)^n - 1], where i = annualRate / 1200, n = months',
      inputUnits: 'Principal (₹), Annual Interest Rate (% p.a.), Tenure (Years or Months)',
      outputUnits: 'Monthly EMI (₹), Total Interest (₹), Total Payment (₹)',
      source: 'RBI / Indian Scheduled Commercial Bank Reducing-Balance Amortization Standard',
      asOf: '2026-12-15',
      validRange: 'P > 0, r >= 0, n >= 1',
      rounding: 'Nearest integer Rupee (₹) for display; exact floating point in schedule accumulator',
      assumptions: 'If rate = 0%, EMI = P / n; prepayments reduce principal directly'
    },
    'tool-dharani': {
      name: 'Telangana Bhu Bharati (Dharani) Land Unit Converter',
      formula: '1 Acre = 40 Guntas = 4,840 Gajalu (Sq. Yards) = 43,560 Sq. Ft = 100 Cents = 0.404686 Hectares; 1 Gunta = 121 Gajalu = 1,089 Sq. Ft',
      inputUnits: 'Acres, Guntas, Gajalu (Sq. Yards), Sq. Feet, Cents, Hectares',
      outputUnits: 'All land area equivalents + valuation (₹)',
      source: 'Telangana Bhu Bharati / CCLA Survey & Settlement Revenue Standards',
      asOf: '2026-12-15',
      validRange: 'Area >= 0, Rate >= 0',
      rounding: '2 to 4 decimals by unit magnitude',
      assumptions: 'Follows official Telangana revenue gunta (121 sq yards), distinct from regional Maharashtra/Gujarat ankanam/bigha'
    },
    'tool-paddy': {
      name: 'Telangana Paddy & Rice Mill Yield',
      formula: 'GrossKg = Bags × BagKg; TareKg = Bags × (TareGm/1000); MoistureCutKg = (Moisture% > 17 ? (GrossKg - TareKg) × (Moisture% - 17)/100 : 0); NetQtl = NetKg / 100',
      inputUnits: 'Bags count, kg/bag, gunny tare (g), moisture (%), MSP rate (₹/Qtl)',
      outputUnits: 'Net Quintals, Gross/Net Payout (₹), Milled Rice Outturn (67% standard)',
      source: 'FCI / Telangana Civil Supplies Paddy Procurement FAQ & MSP 2025-26/2026-27 reference',
      asOf: '2026-12-15',
      validRange: 'Bags >= 0, BagKg >= 0, Moisture >= 0',
      rounding: 'Net Quintals to 2 decimals; currency to nearest ₹',
      assumptions: 'FAQ moisture limit is 17%; mill rice outturn ratio defaulted at 67% raw rice equivalent'
    },
    'tool-gst': {
      name: 'GST & Sales Tax Calculator',
      formula: 'Add GST: Total = Base × (1 + r/100); Remove GST: Base = Total / (1 + r/100); CGST = SGST = GST / 2',
      inputUnits: 'Amount (₹), GST Slab (%)',
      outputUnits: 'Base Price (₹), Total GST, CGST, SGST, Gross Invoice (₹)',
      source: 'GST Council of India Intra-State Supply Split (50% CGST + 50% SGST)',
      asOf: '2026-12-15',
      validRange: 'Amount >= 0, Rate >= 0',
      rounding: 'Nearest integer Rupee via formatCurrency()',
      assumptions: 'Intra-state split shown; for inter-state IGST = full GST amount'
    },
    'tool-pmfby-insurance': {
      name: 'PMFBY Crop Insurance Premium & Claim Estimator',
      formula: 'FarmerRate = min(ActuarialRate%, StatutoryCap%: Kharif 2%, Rabi 1.5%, Commercial 5%); FarmerPremium = SumInsured × FarmerRate / 100',
      inputUnits: 'Acres, Scale of Finance / Sum Insured per Acre (₹), Season, Actuarial Premium (%), Expected Yield Shortfall (%)',
      outputUnits: 'Farmer Premium (₹), Govt Subsidy Share (₹), Estimated Shortfall Claim (₹)',
      source: 'Ministry of Agriculture & Farmers Welfare — Pradhan Mantri Fasal Bima Yojana (PMFBY) Operational Guidelines',
      asOf: '2026-12-15',
      validRange: 'Acres >= 0, SumInsured >= 0, Shortfall 0-100%',
      rounding: 'Nearest integer Rupee (₹)',
      assumptions: 'Indicative calculation; actual indemnity depends on CCE threshold yield vs actual village yield notified by State Agriculture Dept'
    },
    'tool-cgpa-marks': {
      name: 'CGPA / SGPA to Percentage & Marks',
      formula: 'JNTU/OU: (CGPA - 0.5) × 10; CBSE: CGPA × 9.5; General 10-pt: CGPA × 10; Marks%: (Obtained / Max) × 100',
      inputUnits: 'CGPA/SGPA (0-10) or Marks Obtained / Maximum Marks, University Scale',
      outputUnits: 'Equivalent Percentage (%), Equivalent Marks out of 1000, Division',
      source: 'JNTUH / Osmania University / CBSE Conversion Notifications',
      asOf: '2026-12-15',
      validRange: '0 <= CGPA <= 10, Obtained <= Max',
      rounding: 'Percentage to 2 decimals',
      assumptions: 'Verify official university/board transcript conversion formula before formal admissions'
    },
    'tool-ev-vs-petrol': {
      name: 'EV vs Petrol Vehicle Running Cost',
      formula: 'EV Cost/km = (Battery kWh × ₹/kWh) / RealRangeKm; Petrol Cost/km = (FuelPrice/L) / MileageKmL',
      inputUnits: 'Daily km, EV Battery (kWh), Range (km/charge), Power Tariff (₹/kWh), Petrol Price (₹/L), Mileage (km/L)',
      outputUnits: 'Cost per km, Monthly & Yearly Fuel Savings (₹)',
      source: 'Standard Energy Consumption & TGSPDCL Domestic Tariff Reference',
      asOf: '2026-12-15',
      validRange: 'Positive range/mileage > 0',
      rounding: '₹/km to 2 decimals; annual savings rounded to ₹',
      assumptions: 'Excludes battery replacement & periodic maintenance; home AC charging loss ~10% optional in user range estimate'
    }
  };

  function computeVaddi(principal, ratePer100, months, extraDays) {
    const P = Math.max(0, Number(principal) || 0);
    const r = Math.max(0, Number(ratePer100) || 0);
    const m = Math.max(0, Number(months) || 0);
    const d = Math.max(0, Number(extraDays) || 0);
    const monthly = P * (r / 100);
    const interest = monthly * m + (monthly / 30) * d;
    return { principal: P, rate: r, months: m, extraDays: d, monthlyInterest: monthly, interest, total: P + interest, apr: r * 12 };
  }

  function computeLoanEmi(principal, annualRatePct, tenureYears) {
    const P = Math.max(0, Number(principal) || 0);
    const r = Math.max(0, Number(annualRatePct) || 0);
    const years = Math.max(0.1, Number(tenureYears) || 1);
    const n = Math.max(1, Math.round(years * 12));
    const i = r / 1200;
    const emi = i === 0 ? P / n : (P * i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1);
    const totalPayment = emi * n;
    return { principal: P, annualRatePct: r, months: n, emi, totalInterest: Math.max(0, totalPayment - P), totalPayment };
  }

  function computeDharani(value, fromUnit) {
    const val = Math.max(0, Number(value) || 0);
    const factorsToSqYd = {
      acre: 4840,
      gunta: 121,
      gajam: 1,
      cent: 48.4,
      sqft: 1 / 9,
      hectare: 11959.9
    };
    const sqYd = val * (factorsToSqYd[fromUnit] || 121);
    return {
      sqYd,
      acres: sqYd / 4840,
      guntas: sqYd / 121,
      cents: sqYd / 48.4,
      sqft: sqYd * 9,
      hectares: sqYd / 11959.9
    };
  }

  function computePaddy(bags, bagKg, ratePerQtl) {
    const b = Math.max(0, Number(bags) || 0);
    const w = Math.max(0, Number(bagKg) || 40);
    const rate = Math.max(0, Number(ratePerQtl) || 2320);
    const grossKg = b * w;
    const quintals = grossKg / 100;
    return { bags: b, bagKg: w, grossKg, quintals, ratePerQtl: rate, grossRevenue: quintals * rate, milledRiceQtl: quintals * 0.67 };
  }

  function listAllSpecs() {
    const extras = global.AgroExtraTools?.CALCULATORS || [];
    const merged = { ...FORMULA_SPECS };
    for (const c of extras) {
      if (!merged[c.id]) {
        merged[c.id] = {
          name: c.title,
          formula: 'Dynamic declarative calculation (see calculator step-by-step formula box)',
          inputUnits: (c.inputs || []).map((i) => i.label).join(', '),
          outputUnits: 'Structured primary metric + breakdown',
          source: c.region === 'telangana' ? 'Telangana Regional / Agri Reference' : 'Standard Financial / Engineering Formula',
          asOf: '2026-12-15',
          validRange: 'Finite numbers; non-finite values safely normalized to 0',
          rounding: 'Standard Indian locale formatting (₹ integer / 2 decimals)'
        };
      }
    }
    return merged;
  }

  global.AGRO_CALCULATOR_REGISTRY = {
    FORMULA_SPECS,
    computeVaddi,
    computeLoanEmi,
    computeDharani,
    computePaddy,
    listAllSpecs
  };
})(typeof window !== 'undefined' ? window : globalThis);
