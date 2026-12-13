'use strict';

module.exports = function verifyRemaining(window, use, check) {
  const failures = [];
  const run = (id, renderer, inputs, button, output, expected) => {
    try {
      use(id, window['render' + renderer + 'Tool'], inputs, button, output, expected);
    } catch (error) {
      failures.push(id + ': ' + error.message);
    }
  };

  // 1.4 kW × 2 hours × 30 days = 84 kWh.
  const load = { 'ap-ac-qty': 1, 'ap-ac-hrs': 2, 'ap-fridge-qty': 0, 'ap-fan-qty': 0,
    'ap-light-qty': 0, 'ap-geyser-qty': 0, 'ap-pump-qty': 0, 'ap-tv-qty': 0, 'ap-tariff': 5 };
  run('appliances', 'Appliances', load, 'btn-run-ap', 'ap-total-cost', '₹420 / mo (@ ₹5/unit)');

  // ₹150 drilling per foot, no casing, pump or additional charges.
  const bore = { 'bw-d': 100, 'bw-r': 150, 'bw-cd': 0, 'bw-mob': 0, 'bw-flush': 0,
    'bw-geo': 0, 'bw-pump-cost': 0, 'bw-pipe-rate': 0 };
  run('borewell', 'Borewell', bore, 'btn-run-bw', 'bw-dc', '₹15,000');

  // Mifflin–St Jeor baseline: 700 + 1,125 − 150 + 5.
  run('calorie', 'Calorie', { 'cal-wt': 70, 'cal-ht': 180, 'cal-age': 30 }, 'btn-run-cal', 'cal-bmr', '1,680 kcal');

  const car = { 'cl-ex': 600000, 'cl-rto': 0, 'cl-ins': 0, 'cl-dp': 120000, 'cl-rate': 0, 'cl-tenure': 5 };
  run('car-loan', 'CarLoan', car, 'btn-run-cl', 'cl-emi', '₹8,000 / mo');

  // Gross milk revenue alone is 12.5 L × ₹40/L.
  run('cattle-feed', 'CattleFeed', { 'cf-liters': 12.5, 'cf-milk-price': 40 }, 'btn-run-cf', 'cf-gross-rev', '₹500');

  // 100 ft³ wet × 1.54 dry factor × 1/6 of the nominal 1:2:3 mix = 25⅔ ft³ cement.
  run('concrete', 'Concrete', { 'cc-cft': 100, 'cc-grade': 'custom', 'cc-cust-c': 1, 'cc-cust-s': 2, 'cc-cust-g': 3 },
    'btn-run-cc', 'cc-cement', '21 Bags');

  // Four bags of 50 kg with no moisture adjustment or tare yield two quintals.
  const cotton = { 'ct-mode': 'bags', 'ct-bags': 4, 'ct-gross': 200, 'ct-tare': 0, 'ct-moist': 0,
    'ct-rate': 5000, 'ct-hamali': 0, 'ct-trans': 0, 'ct-cess': 0 };
  run('cotton', 'Cotton', cotton, 'btn-run-ct', 'ct-net', '₹10,000');

  // Three elapsed calendar days across February 29.
  run('date-calc', 'DateCalc', { 'dd-sdate': '2024-02-28', 'dd-edate': '2024-03-02' },
    'btn-run-dd-diff', 'dd-total-days', '3 Days');

  // 1.5 acres at 1.2, 0.8 and 1.0 bags per acre rounds up in tenths to 1.8 + 1.2 + 1.5.
  const fertilizer = { 'ft-acres': 1, 'ft-guntas': 20, 'ft-crop': 'custom', 'ft-cust-u': 1.2, 'ft-cust-d': 0.8, 'ft-cust-p': 1 };
  run('fertilizer', 'Fertilizer', fertilizer, 'btn-run-ft', 'ft-hero-bags', '4.5 Bags');

  run('geom', 'Geom', { 'gm-shape': 'sphere', 'gm-r': 3 }, 'btn-run-gm', 'gm-res', 'Volume = 113.10 | Surface = 113.10');

  // ₹20,000 metal plus ₹2,000 making/vastage and ₹660 GST.
  const gold = { 'gd-r': 50000, 'gd-w': 4, 'gd-va': 10, 'gd-mk': 0, 'gd-old': 0 };
  run('gold', 'Gold', gold, 'btn-run-gd', 'gd-net', '₹22,660');
  run('gold-chit', 'GoldChit', { 'gc-inst': 1000, 'gc-months': 10, 'gc-gold-rate': 55000 }, 'btn-run-gold-chit', 'gc-total-val', '₹11,000');

  // After stone removal, 10 g at 75% purity and 10% loss leaves 6.75 g fine gold.
  const exchange = { 'gx-gross': 12, 'gx-stones': 2, 'gx-purity': '75.0', 'gx-melt': 10, 'gx-rate24': 6000 };
  run('gold-exchange', 'GoldExchange', exchange, 'btn-run-gx', 'gx-exchange-val', '₹40,500');

  // 10 g at 99.9% purity and ₹60,000 per 10 g gives ₹59,940. At 75% LTV this is ₹44,955.
  const loan = { 'gl-gross': 11, 'gl-deduct': 1, 'gl-pur': '0.9990', 'gl-rate': 60000, 'gl-ltv': 75, 'gl-int': 12 };
  run('gold-loan', 'GoldLoan', loan, 'btn-run-gl', 'gl-max-loan', '₹44,955');

  // 40 guntas divided between two heirs gives 2,420 square yards each.
  run('land-partition', 'LandPartition', { 'lp-acres': 1, 'lp-guntas': 0, 'lp-shares': 2 }, 'btn-run-lp', 'lp-share-gajam', '2,420.00 sq yd (21,780.00 sq ft)');

  // 4,840 sq yd × 75% / 200 sq yd allows 18 complete plots.
  const land = { 'ly-acres': 1, 'ly-guntas': 0, 'ly-plotsize': 200, 'ly-roads': 20, 'ly-parks': 5, 'ly-util': 0 };
  run('layout', 'Layout', land, 'btn-run-ly', 'ly-plot-count', '18 Plots (200 Sq. Yds each)');

  // 450 ft² × 0.5 ft = 225 ft³, rounded up to three 100-ft³ loads.
  run('leveling', 'Leveling', { 'lv-area': 450, 'lv-depth': 0.5, 'lv-trip-cost': 500 }, 'btn-run-level', 'lv-cost', '₹1,500');

  // 50 kg live at 50% dressing × ₹400/kg gives ₹10,000 plus ₹500 byproducts, less ₹8,000.
  const meat = { 'ls-wt': 50, 'ls-dress': 50, 'ls-cost': 8000, 'ls-retail': 400, 'ls-byprod': 500 };
  run('livestock', 'Livestock', meat, 'btn-run-ls', 'ls-profit', '+₹2,500');

  // Receive ₹9,500 after the cut, repay thirty amounts of ₹350, pay ₹1,000 in interest.
  run('meter-vaddi', 'MeterVaddi', { 'mv-p': 10000, 'mv-d': 350, 'mv-days': 30, 'mv-cut': 500 },
    'btn-run-mv', 'mv-interest', '₹1,000');

  // 100 kg less 2 kg of bags and 10% excess moisture = 88.2 kg.
  const chilli = { 'mc-bags': 2, 'mc-bag-wt': 50, 'mc-tare': 1, 'mc-moist': 22, 'mc-rate': 10000,
    'mc-hamali': 0, 'mc-cess': 0 };
  run('mirchi', 'Mirchi', chilli, 'btn-run-mc', 'mc-net-cash', '₹8,820');

  // 500 kg, no deductions, 5 quintals at ₹2,000 less ₹500 in expenses.
  const paddy = { 'pd-bags': 10, 'pd-weight': 50, 'pd-rate': 2000, 'pd-tare': 0, 'pd-moisture': 0, 'pd-expenses': 500 };
  run('paddy', 'Paddy', paddy, 'btn-run-paddy', 'pd-net', '₹9,500');

  // At a 10 ft ceiling height, the 3.5× estimating factor gives 350 ft².
  run('paint', 'Paint', { 'pt-area': 100, 'pt-height': 10 }, 'btn-run-pt', 'pt-surf-area', '350 Sq.Ft');

  // ₹50,000 land price + ₹2,500 registration estimate + ₹1,000 brokerage.
  run('plot', 'Plot', { 'pt-area': 100, 'pt-rate': 500, 'pt-reg': 5, 'pt-broker': 2 }, 'btn-run-plot', 'pt-total', '₹53,500');

  run('post-office', 'PostOfficeRD', { 'po-amt': 500 }, 'btn-run-pord', 'po-invested', '₹30,000');

  // 1 acre and 20 guntas at 2 tanks per acre gives 3 tanks × 15 L.
  const spray = { 'sp-acres': 1, 'sp-guntas': 20, 'sp-tank-size': 15, 'sp-chem-dose': 20, 'sp-tanks-per-ac': 2 };
  run('spray', 'Spray', spray, 'btn-run-spray', 'sp-tot-water', '45 Liters');

  run('ssy', 'Ssy', { 'ssy-amt': 12000, 'ssy-age': 1 }, 'btn-run-ssy', 'ssy-invested', '₹1,80,000');

  // 10 × 10 ft with 10% waste, 10 ft² per box, ₹20/ft².
  const tile = { 'tl-l': 10, 'tl-w': 10, 'tl-box-sqft': 10, 'tl-waste': 10, 'tl-rate': 20 };
  run('tiles', 'Tiles', tile, 'btn-run-tl', 'tl-cost', '₹2,200');

  run('time-diff', 'TimeDiff', { 'td-stime': '09:00', 'td-etime': '11:45', 'td-break': 15 },
    'btn-run-td-diff', 'td-total-mins', '150 mins');
  // The winner receives the ₹100,000 face value less a ₹20,000 bid.
  run('chit', 'Chit', { 'cf-v': 100000, 'cf-m': 20, 'cf-b': 20000, 'cf-bid-month': 5 },
    'btn-run-cf', '#cf-output .output-hero-val', '₹80,000');

  run('converter', 'Converter', { 'uc-f': 'Acres', 'uc-t': 'Gunthas', 'uc-v': 1.5 }, null, 'uc-res', '60 Gunthas');
  run('currency', 'Currency', { 'cr-from': 'USD', 'cr-to': 'INR', 'cr-v': 2.5 },
    'btn-run-cr', 'cr-res', '—');
  run('currency', 'Currency', { 'cr-from': 'USD', 'cr-to': 'USD', 'cr-v': 2.5 },
    'btn-run-cr', 'cr-res', '$ 2.50');
  run('currency', 'Currency', { 'cr-from': 'USD', 'cr-to': 'INR', 'cr-v': 2.5, 'cr-custom': 80 },
    'btn-run-cr', 'cr-res', '₹ 200.00');

  // 1.5 acres at ₹20,000/acre, without accessories.
  run('drip', 'Drip', { 'drip-system': 'custom', 'drip-cust-cost': 20000, 'drip-acres': 1,
    'drip-guntas': 20, 'drip-venturi': 'no' }, 'btn-run-drip', 'drip-total-cost', '₹30,000');

  run('grocery', 'Grocery', { 'gr-rate-kg': 80, 'gr-buy-g': 375 }, null, '#gr-output .res-hero-main', '₹ 30');
  run('house-tax', 'HouseTax', { 'ht-body': 'panchayat', 'ht-type': 'rcc', 'ht-unit': 'gajalu',
    'ht-area': 100, 'ht-age': 0 }, 'btn-run-ht', 'ht-basic-tax', '₹1,125');

  window.AgroAgriTools.initAgriTools();
  const agri = (slug) => (container) => window.renderToolContent('tool-' + slug, container, window.document.createElement('span'));
  try {
    use('irrigation', agri('irrigation'), { 'ir-acres': 1, 'ir-crop': '4.5', 'ir-stage': '0.75', 'ir-method': '0.75' },
      'btn-run-ir', '#ir-output .res-hero-main', '18,211 L/day');
    use('plant-population', agri('plant-population'), { 'pp-ac': 1, 'pp-row': 100, 'pp-plant': 100, 'pp-gap': 0 },
      'btn-run-pp', '#pp-output .res-hero-main', '4,047 Plants');
  } catch (error) {
    failures.push(error.message);
  }

  // ₹150,000 cost less 20% own contribution. Twelve equal payments at 0%.
  run('mudra', 'MudraLoan', { 'md-cost': 150000, 'md-margin': 20, 'md-rate': 0, 'md-tenure': 12 },
    'btn-run-md', 'md-emi', '₹10,000 / mo');
  run('multi-buy', 'MultiBuy', { 'mb-type': 'bogo', 'mb-f1': 2, 'mb-f2': 1, 'mb-f3': 60 },
    'btn-run-mb', 'mb-eff-price', '₹40.00 / unit');
  // A 3 HP motor at 2.238 kW runs for 5 hours/day for 20 days.
  run('power', 'Power', { 'eb-mode': 'agri', 'eb-agri-hp': 3, 'eb-agri-hrs': 5, 'eb-agri-days': 20 },
    'btn-run-eb', 'eb-energy', '224 kWh (Units)');
  // 2 kW times 4.3 kWh/kW/day times 30 days.
  run('solar', 'Solar', { 'sl-cap': 2, 'sl-tariff': 7 }, 'btn-run-sl', 'sl-gen', '~258 Units / mo');
  run('survey', 'Survey', { 'sv-mode': 'triangle', 'sv-t-a': 30, 'sv-t-b': 40, 'sv-t-c': 50 },
    'btn-run-sv', 'sv-sqft', '600 Sq Ft');
  run('tractor', 'Tractor', { 'tr-mode': 'direct', 'tr-rate': 600, 'tr-h': 1, 'tr-m': 30, 'tr-diesel-cost': 0, 'tr-batta': 0 },
    null, '#tr-output .res-hero-main', '₹ 900');
  run('words', 'Words', { 'wrd-in': '100001' }, null, '#wrd-result-area .res-hero-main', 'One Lakh One Rupees Only');
  const products = [{ name: 'Small', qty: 500, unit: 'g', price: 50 }, { name: 'Large', qty: 1, unit: 'kg', price: 90 }];
  const compare = (...items) => window.AgroPriceCompare.compareProducts(items);
  check('price-compare', '500 g at ₹50 vs 1 kg at ₹90', 90, compare(...products).bestValue.unitPrice);
  check('price-compare', '₹100/kg compared with ₹90/kg', 10, compare(...products).savingsPct);
  check('price-compare', 'second package has zero weight', false, compare(products[0], { ...products[1], qty: 0 }).ok);
  run('paddy', 'Paddy', { ...paddy, 'pd-rate': 0 }, 'btn-run-paddy', 'pd-net', '₹0');
  run('paddy', 'Paddy', { ...paddy, 'pd-moisture': 100 }, 'btn-run-paddy', 'pd-net', '₹0');
  run('paddy', 'Paddy', { ...paddy, 'pd-moisture': 101 }, 'btn-run-paddy', 'pd-output', 'Hidden');
  run('paddy', 'Paddy', { ...paddy, 'pd-bags': 1e100 }, 'btn-run-paddy', 'pd-output', 'Hidden');
  run('tiles', 'Tiles', { ...tile, 'tl-waste': 0 }, 'btn-run-tl', 'tl-cost', '₹2,000');
  run('tiles', 'Tiles', { ...tile, 'tl-waste': 10.01 }, 'btn-run-tl', 'tl-cost', '₹2,400');
  run('tiles', 'Tiles', { ...tile, 'tl-box-sqft': 0 }, 'btn-run-tl', 'tl-output', 'Hidden');
  run('layout', 'Layout', { ...land, 'ly-roads': 95 }, 'btn-run-ly', 'ly-plot-count', '0 Plots (200 Sq. Yds each)');
  run('layout', 'Layout', { ...land, 'ly-roads': 96 }, 'btn-run-ly', 'ly-output', 'Hidden');
  run('date-calc', 'DateCalc', { 'dd-sdate': '2024-02-29', 'dd-edate': '2024-02-29' },
    'btn-run-dd-diff', 'dd-total-days', '0 Days');
  run('mudra', 'MudraLoan', { 'md-cost': 150000, 'md-margin': 20, 'md-rate': 0, 'md-tenure': 0 },
    'btn-run-md', 'md-output', 'Hidden');
  run('drip', 'Drip', { 'drip-system': 'sprinkler', 'drip-acres': 3, 'drip-guntas': 0, 'drip-venturi': 'no',
    'drip-category': 'sc_st' }, 'btn-run-drip', 'drip-subsidy-val', '65% (₹45,500)');
  check('solar', '2.5 kWp: ₹60,000 plus half of ₹18,000', 69000, window.calculateResidentialSolarSubsidy(2.5));
  check('solar', 'At 12 kWp the central general-state benchmark is capped', 78000, window.calculateResidentialSolarSubsidy(12));
  check('solar', 'Zero capacity has zero subsidy', 0, window.calculateResidentialSolarSubsidy(0));
  run('appliances', 'Appliances', { ...load, 'ap-ac-qty': 0 }, 'btn-run-ap', 'ap-total-cost', '₹0 / mo (@ ₹5/unit)');
  run('borewell', 'Borewell', { ...bore, 'bw-d': 0 }, 'btn-run-bw', 'bw-dc', '₹0');
  run('car-loan', 'CarLoan', { ...car, 'cl-dp': 600000 }, 'btn-run-cl', 'cl-emi', '₹0 / mo');
  run('cattle-feed', 'CattleFeed', { 'cf-liters': 0, 'cf-milk-price': 40 }, 'btn-run-cf', 'cf-gross-rev', '₹0');
  run('cotton', 'Cotton', { ...cotton, 'ct-gross': 0 }, 'btn-run-ct', 'ct-net', '₹0');
  run('converter', 'Converter', { 'uc-f': 'Acres', 'uc-t': 'Gunthas', 'uc-v': 0 }, null, 'uc-res', '0 Gunthas');
  run('currency', 'Currency', { 'cr-from': 'USD', 'cr-to': 'INR', 'cr-v': 0, 'cr-custom': 80 },
    'btn-run-cr', 'cr-res', '₹ 0.00');
  run('fertilizer', 'Fertilizer', { ...fertilizer, 'ft-acres': 1, 'ft-guntas': 0 }, 'btn-run-ft', 'ft-hero-bags', '3.0 Bags');
  run('gold', 'Gold', { ...gold, 'gd-old': 22660 }, 'btn-run-gd', 'gd-net', '₹0');
  run('gold-exchange', 'GoldExchange', { ...exchange, 'gx-stones': 12 }, 'btn-run-gx', 'gx-exchange-val', '₹0');
  run('gold-loan', 'GoldLoan', { ...loan, 'gl-deduct': 11 }, 'btn-run-gl', 'gl-max-loan', '₹0');
  run('leveling', 'Leveling', { 'lv-area': 200, 'lv-depth': 0.5, 'lv-trip-cost': 500 }, 'btn-run-level', 'lv-cost', '₹500');
  run('livestock', 'Livestock', { ...meat, 'ls-cost': 12000 }, 'btn-run-ls', 'ls-profit', '−₹1,500');
  run('meter-vaddi', 'MeterVaddi', { 'mv-p': 10000, 'mv-d': 500, 'mv-days': 20, 'mv-cut': 0 },
    'btn-run-mv', 'mv-interest', '₹0');
  run('mirchi', 'Mirchi', { ...chilli, 'mc-moist': 12 }, 'btn-run-mc', 'mc-net-cash', '₹9,800');
  run('multi-buy', 'MultiBuy', { 'mb-type': 'bogo', 'mb-f1': 2, 'mb-f2': 0, 'mb-f3': 60 },
    'btn-run-mb', 'mb-eff-price', '₹60.00 / unit');
  run('plot', 'Plot', { 'pt-area': 100, 'pt-rate': 500, 'pt-reg': 0, 'pt-broker': 0 }, 'btn-run-plot', 'pt-total', '₹50,000');
  run('time-diff', 'TimeDiff', { 'td-stime': '09:00', 'td-etime': '09:00', 'td-break': 0 },
    'btn-run-td-diff', 'td-total-mins', '0 mins');
  run('words', 'Words', { 'wrd-in': 'invalid' }, null, '#wrd-result-area .res-hero-main', '--');
  run('calorie', 'Calorie', { 'cal-wt': 64.5, 'cal-ht': 164, 'cal-age': 40 }, 'btn-run-cal', 'cal-bmr', '1,475 kcal');
  run('chit', 'Chit', { 'cf-v': 100000, 'cf-m': 20, 'cf-b': 0, 'cf-bid-month': 5 },
    'btn-run-cf', '#cf-output .output-hero-val', '₹1,00,000');
  run('concrete', 'Concrete', { 'cc-cft': 1, 'cc-grade': 'custom', 'cc-cust-c': 1, 'cc-cust-s': 2, 'cc-cust-g': 3 },
    'btn-run-cc', 'cc-cement', '1 Bags');
  run('gold-chit', 'GoldChit', { 'gc-inst': 1250, 'gc-months': 12, 'gc-gold-rate': 65000 },
    'btn-run-gold-chit', 'gc-weight', '2.50 Grams (~0.21 Tolas)');
  run('land-partition', 'LandPartition', { 'lp-acres': 0, 'lp-guntas': 1, 'lp-shares': 2 }, 'btn-run-lp',
    'lp-share-gajam', '60.50 sq yd (544.50 sq ft)');
  run('grocery', 'Grocery', { 'gr-rate-kg': 80, 'gr-buy-g': 0 }, null, '#gr-output .res-hero-main', '₹ 0');
  run('post-office', 'PostOfficeRD', { 'po-amt': 100 }, 'btn-run-pord', 'po-invested', '₹6,000');
  run('ssy', 'Ssy', { 'ssy-amt': 150000, 'ssy-age': 1 }, 'btn-run-ssy', 'ssy-invested', '₹22,50,000');
  run('spray', 'Spray', { ...spray, 'sp-acres': 0, 'sp-guntas': 1 }, 'btn-run-spray', 'sp-tot-water', '15 Liters');
  run('solar', 'Solar', { 'sl-cap': 5, 'sl-tariff': 7 }, 'btn-run-sl', 'sl-subsidy', '₹78,000');
  run('geom', 'Geom', { 'gm-shape': 'sphere', 'gm-r': 1 }, 'btn-run-gm', 'gm-res', 'Volume = 4.19 | Surface = 12.57');
  run('house-tax', 'HouseTax', { 'ht-body': 'panchayat', 'ht-type': 'rcc', 'ht-unit': 'gajalu',
    'ht-area': 100, 'ht-age': 20 }, 'btn-run-ht', 'ht-basic-tax', '₹900');
  run('paint', 'Paint', { 'pt-area': 100, 'pt-height': 12 }, 'btn-run-pt', 'pt-surf-area', '420 Sq.Ft');
  run('power', 'Power', { 'eb-mode': 'agri', 'eb-agri-hp': 3, 'eb-agri-hrs': 1, 'eb-agri-days': 1 },
    'btn-run-eb', 'eb-energy', '2 kWh (Units)');
  run('survey', 'Survey', { 'sv-mode': 'triangle', 'sv-t-a': 3, 'sv-t-b': 4, 'sv-t-c': 5 },
    'btn-run-sv', 'sv-sqft', '6 Sq Ft');
  run('tractor', 'Tractor', { 'tr-mode': 'direct', 'tr-rate': 600, 'tr-h': 0, 'tr-m': 15, 'tr-diesel-cost': 0, 'tr-batta': 0 },
    null, '#tr-output .res-hero-main', '₹ 150');
  use('irrigation', agri('irrigation'), { 'ir-acres': 0.5, 'ir-crop': '4.5', 'ir-stage': '0.75', 'ir-method': '0.75' },
    'btn-run-ir', '#ir-output .res-hero-main', '9,105 L/day');
  use('plant-population', agri('plant-population'), { 'pp-ac': 1, 'pp-row': 100, 'pp-plant': 100, 'pp-gap': 10 },
    'btn-run-pp', '#pp-output .res-hero-main', '4,452 Plants');
  if (failures.length) throw new Error(failures.join('\n'));
};
