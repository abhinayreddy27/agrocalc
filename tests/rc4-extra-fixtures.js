'use strict';

module.exports = function checkReleaseFormulas(test) {
  // Rates below are inputs to illustrative arithmetic cases. Entitlement and live rates are separate.
  const subsidy = { hp: '5', subPct: 60, dieselHrs: 600 };
  test('kusum-pump', subsidy, '₹1,18,000');
  test('kusum-pump', { ...subsidy, subPct: 0 }, '₹2,95,000');
  test('kusum-pump', { ...subsidy, subPct: 95 }, '₹14,750');
  test('kusum-pump', { ...subsidy, subPct: 96 }, '—');
  test('kusum-pump', { ...subsidy, dieselHrs: -1 }, '—');
  test('kusum-pump', { ...subsidy, dieselHrs: 1e300 }, '—');

  // Leap-day sowing plus 130 calendar days is July 8. June contributes 30 days.
  test('crop-calendar', { crop: 'paddy', sowDate: '2024-02-29' }, '08 Jul 2024');
  test('crop-calendar', { crop: 'maize', sowDate: '2023-12-31' }, '19 Apr 2024');
  test('crop-calendar', { crop: 'paddy', sowDate: '2023-02-29' }, '—');
  test('crop-calendar', { crop: 'paddy', sowDate: '' }, '—');
  test('crop-calendar', { crop: 'unknown', sowDate: '2024-02-29' }, '—');

  // Twelve payments of ₹1,000 and twelve of ₹1,100.
  const sip = { sip: 1000, stepPct: 10, rate: 0, years: 2 };
  test('stepup-sip', sip, '₹25,200');
  test('stepup-sip', { ...sip, sip: 0 }, '₹0');
  test('stepup-sip', { ...sip, years: 1.5 }, '—');
  test('stepup-sip', { ...sip, years: 1e100 }, '—');
  test('stepup-sip', { ...sip, stepPct: -10 }, '—');

  const withdrawal = { corpus: 10000, withdraw: 500, rate: 0, years: 1 };
  test('swp', withdrawal, '₹4,000');
  test('swp', { ...withdrawal, withdraw: 1000 }, '₹0');
  test('swp', { ...withdrawal, withdraw: 1000 }, '₹10,000', 'Total Withdrawn');
  test('swp', { ...withdrawal, years: 0 }, '—');
  test('swp', { ...withdrawal, years: 1e100 }, '—');

  // ₹500 × 180 deposits, with no projected market return.
  const comparison = { monthly: 500, years: 15, npsRate: 0 };
  test('ppf-nps', comparison, '₹90,000', 'NPS Total Corpus');
  test('ppf-nps', comparison, '₹54,000', 'Projected NPS Lump Sum (60%)');
  test('ppf-nps', { ...comparison, monthly: 12501 }, '—');
  test('ppf-nps', { ...comparison, years: 14 }, '—');
  test('ppf-nps', { ...comparison, npsRate: -1 }, '—');

  // An illustrative 2.5 acres over 2 seasons plus 10 quintals of eligible grain.
  const support = { acres: 2, guntas: 20, season: 'both', ratePerAcre: 6000, fineQtl: 10, bonusPerQtl: 500 };
  test('rythu-bharosa', support, '₹35,000');
  test('rythu-bharosa', { ...support, season: 'yasangi', fineQtl: 0 }, '₹15,000');
  test('rythu-bharosa', { ...support, acres: 0, guntas: 0, fineQtl: 0 }, '₹0');

  // Ten 50 kg bags weigh 5 quintals. Rent ₹1,200, handling ₹125, interest ₹600.
  const warehouse = { bags: 10, wtPerBag: 50, rateQtlMo: 40, months: 6, hamaliPerBag: 12.5, pledgeLoan: 10000, loanPct: 12 };
  test('cold-storage', warehouse, '₹11,925');
  test('cold-storage', warehouse, '5.00 Qtl', 'Total Weight');
  test('cold-storage', { ...warehouse, pledgeLoan: 0 }, '₹1,325');

  // At 12 V, 100 Ah delivers 960 Wh under the 80% assumption.
  const inverter = { fans: 0, leds: 4, tvWifi: 72, ah: 100, volt: '12' };
  test('inverter', inverter, '8.0 Hours');
  test('inverter', { ...inverter, volt: '24' }, '16.0 Hours');
  test('inverter', { ...inverter, leds: 0, tvWifi: 0 }, '0.0 Hours');

  // At 120 sq ft, 0.95 kW × 70% × 4 hours/day × 30 days × ₹5 = ₹399.
  const cooling = { len: 12, wid: 10, topFloor: 'no', hoursDay: 4, unitRate: 5 };
  test('ac-ton', cooling, '1.0 Ton');
  test('ac-ton', cooling, '₹399', 'Est. Monthly Bill');
  test('ac-ton', { ...cooling, topFloor: 'yes' }, '1.5 Ton');

  // 40 cubic feet = approximately 1.133 m³. At 600 kg/m³ that is 680 kg.
  const compost = { l: 5, w: 4, d: 2, type: 'silage' };
  test('compost-pit', compost, '0.68 Tons (680 kg)');
  test('compost-pit', { ...compost, type: 'fym' }, '0.74 Tons (736 kg)');

  // Twelve ₹1,000 contributions at 0%, 40% annuitized, at ₹0.05 per rupee per year.
  const pension = { monthly: 1000, years: 1, retPct: 0, annuityPct: 40, annuityRate: 5 };
  test('nps', pension, '₹20/mo');
  test('nps', pension, '₹7,200', 'Projected Lump Sum');
  test('nps', { ...pension, annuityPct: 100 }, '₹50/mo');

  // 200 sq ft less 50 sq ft of openings, 12 mm plaster, dry bulkage factor 1.33.
  const plaster = { length: 20, height: 10, walls: 1, deduct: 50, thick: '12', ratio: '5' };
  test('plaster', plaster, '2 Bags');
  test('plaster', plaster, '150 sq ft', 'Net Area');
  test('plaster', { ...plaster, deduct: 200 }, '0 Bags');

  // A 12 mm bar has nominal mass 8/9 kg/m. 10 ft × 3 = 9.144 m.
  const steel = { dia: '12', lenFt: 10, count: 3, rateKg: 50 };
  test('rebar', steel, '8.1 kg');
  test('rebar', steel, '₹406', 'Est. Cost');

  // ₹12,10,000 taxable salary exceeds the rebate threshold by ₹10,000.
  // Marginal relief caps pre-cess tax at ₹10,000, so the result is ₹10,400.
  const tax = { gross: 1285000, stdDed: 75000, sec80c: 0, sec80d: 0, hraEx: 0 };
  test('income-tax', tax, '₹10,400', 'New Regime Tax');
  test('income-tax', { ...tax, gross: 1275000 }, '₹0', 'New Regime Tax');
  test('income-tax', { ...tax, gross: 1675000 }, '₹1,24,800', 'New Regime Tax');
  test('income-tax', { ...tax, gross: 0 }, '₹0');
  test('income-tax', { ...tax, gross: -1 }, '—');
  test('income-tax', { ...tax, gross: 5000001 }, '—');

  // 15 annual deposits of ₹500 with no growth; the statutory rate is not implied.
  test('ppf', { yearly: 500, years: 15, rate: 0 }, '₹7,500');

  // This verifies the simplified contribution estimate only.
  test('epf', { basic: 10000, years: 1, hike: 0, rate: 0 }, '₹18,804');

  const hra = { basic: 600000, hraRec: 240000, rent: 180000, metro: 'metro' };
  test('hra', hra, '₹1,20,000');
  test('hra', { ...hra, rent: 60000 }, '₹0');
  test('hra', { ...hra, rent: 500000, hraRec: 400000, metro: 'nonmetro' }, '₹2,40,000');

  // 15 days' wages (₹26,000 / 26) for each of seven counted years.
  test('gratuity', { salary: 26000, years: 7 }, '₹1,05,000');
  test('gratuity', { salary: 26000, years: 4 }, '₹0');

  // ₹10,000 principal plus ₹250 for each year of an eight-year holding.
  test('sgb-gold', { amount: 10000, years: 8, goldCagr: 0, makingPct: 0 }, '₹12,000');
};
