/**
 * AgroCalc Central Rates & Rules Configuration
 * Single source of truth for configurable statutory rates, subsidies, slabs, and conversion constants.
 * Confirm statutory changes periodically against official circulars (RBI, India Post, CACP/PIB, MNRE, TSMIP, Bhu Bharati).
 */
(function (root) {
  'use strict';

  const AGRO_RATES_CONFIG = {
    ssy: {
      interestPct: 8.2,
      minAnnualInr: 250,
      maxAnnualInr: 150000,
      depositYears: 15,
      maturityYears: 21,
      source: 'Ministry of Finance Small Savings Rate Circular',
      asOf: '2026-10-01'
    },
    postOfficeRd: {
      interestPct: 6.7,
      tenureMonths: 60,
      loanEligibleAfterMonths: 12,
      loanEligiblePct: 50,
      compounding: 'quarterly',
      source: 'India Post / Department of Posts Savings Schemes',
      asOf: '2026-10-01'
    },
    fdRdDefaults: {
      fdGeneralPct: 7.0,
      fdSeniorBonusPct: 0.5,
      rdGeneralPct: 7.0,
      rdSeniorBonusPct: 0.5,
      source: 'Indicative Major Indian Public Sector Bank Reference',
      asOf: '2026-11-01'
    },
    msp: {
      paddyCommon: 2441,
      paddyGradeA: 2461,
      tgPaddyFineBonus: 500,
      cottonMediumStaple: 8267,
      cottonLongStaple: 8667,
      turRedGram: 8450,
      maize: 2410,
      soybean: 5708,
      unit: 'INR/Quintal',
      source: 'CACP / PIB Kharif Marketing Season (KMS 2026-27) & Telangana Civil Supplies Reference',
      asOf: '2026-10-01'
    },
    rythuBharosa: {
      annualPerAcreInr: 12000,
      seasonalPerAcreInr: 6000,
      seasonsPerYear: 2,
      source: 'Telangana Agriculture Dept — Rythu Bharosa (rythubharosa.telangana.gov.in)',
      asOf: '2026-10-01'
    },
    pmSuryaGhar: {
      kw1Subsidy: 30000,
      kw2Subsidy: 60000,
      kw3PlusMaxSubsidy: 78000,
      costPerKwUpto3: 65000,
      costPerKwAbove3: 60000,
      avgDailyUnitsPerKw: 4.3,
      defaultTariffInr: 7.0,
      source: 'MNRE PM Surya Ghar: Muft Bijli Yojana Benchmarks',
      asOf: '2026-10-01'
    },
    tsmipDrip: {
      scStPct: 100,
      bcSmallPct: 90,
      generalPct: 80,
      closeSpacedCostPerAcre: 65000,
      wideSpacedCostPerAcre: 42000,
      sprinklerCostPerAcre: 28000,
      venturiInr: 3500,
      source: 'Telangana State Micro Irrigation Project (TSMIP) / Dept of Horticulture',
      asOf: '2026-10-01'
    },
    kcc: {
      baseInterestPct: 7.0,
      promptSubventionPct: 3.0,
      effectivePromptPct: 4.0,
      maxSubventionPrincipalInr: 300000,
      scaleOfFinance: {
        paddy: 45000,
        cotton: 50000,
        mirchi: 90000,
        maize: 38000,
        groundnut: 40000,
        sugarcane: 70000
      },
      source: 'RBI / NABARD Interest Subvention Scheme & Telangana DLTC Scale of Finance Reference',
      asOf: '2026-10-01'
    },
    telanganaRegistration: {
      stampDutyPlusRegPct: 7.5,
      agriRegPct: 6.0,
      mutationAgriInr: 300,
      source: 'Telangana Stamps & Registration / Bhu Bharati Portal (bhubharati.telangana.gov.in)',
      asOf: '2026-10-01'
    },
    goldLoan: {
      defaultLtvPct: 75,
      ltvOptionsPct: [70, 75, 80, 85],
      defaultBankInterestPct: 9.5,
      tieredRuleNote: 'RBI Prudential Gold Loan rules apply loan-amount/purpose LTV tiers — confirm current RBI circular tiers on rbi.org.in before borrowing.',
      source: 'RBI Prudential Gold Loan Directions (confirm current tiers on rbi.org.in)',
      asOf: '2026-11-01'
    },
    electricitySlabs: {
      domesticLowUnits: 50,
      commercialRateInr: 9.0,
      industrialRateInr: 7.75,
      agriSubsidyRefInrPerUnit: 6.0,
      singlePhaseFixedInr: 50,
      source: 'TGSPDCL / TGNPDCL Indicative LT Tariff Reference',
      asOf: '2026-10-01'
    },
    waterSlabs: {
      domesticFlatInr: 350,
      commercialFlatInr: 1200,
      meteredMinInr: 150,
      meteredRatePerKlInr: 15,
      source: 'Telangana Municipal / HMWSSB Indicative Tariff Reference',
      asOf: '2026-10-01'
    },
    gstSlabs: {
      slabsPct: [0, 3, 5, 12, 18, 28],
      defaultGoodsPct: 18,
      jewelleryPct: 3,
      source: 'CBIC / GST Council Tariff Schedule',
      asOf: '2026-10-01'
    },
    pfPtRules: {
      defaultMonthlyPfInr: 1800,
      epfEmployeePct: 12,
      telanganaPtMonthlyInr: 200,
      telanganaPtSalaryThresholdInr: 20000,
      source: 'EPFO & Telangana Tax on Professions Act Schedule',
      asOf: '2026-10-01'
    },
    unitConstants: {
      gunthaSqYd: 121,
      acreGuntas: 40,
      acreSqYd: 4840,
      acreSqFt: 43560,
      centSqYd: 48.4,
      ankanamSqYd: 8,
      bighaSqYd: 2500,
      tolaGrams: 11.6638038,
      marketTolaGrams: 12,
      sovereignPavanGrams: 8,
      brassCft: 100,
      source: 'Standard Indian Metric & Regional Customary Units (Ankanam/Bigha/Tola vary by district/market)',
      asOf: '2026-10-01',
      regionDependentUnits: ['bigha', 'ankanam', 'tola_market_12g', 'kacha_pucka_bigha']
    }
  };

  root.AGRO_RATES_CONFIG = AGRO_RATES_CONFIG;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AGRO_RATES_CONFIG;
  }
})(typeof window !== 'undefined' ? window : globalThis);
