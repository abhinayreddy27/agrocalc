'use strict';

module.exports = function checkInteractiveFormulas(window, use) {
  const { renderRestaurantTool, renderWorkTool, renderDairyTool, renderHouseTool, renderFencingTool,
    renderWaterBillTool, renderSalaryTool, renderBmiTool, renderMarginTool } = window;

  // ₹999.50 including a 5% tip, split between three people.
  use('restaurant', renderRestaurantTool, { 'rst-b': 999.5, 'rst-t': 5, 'rst-p': 3 }, 'btn-run-rst', 'rst-res', '₹349.83 / person');
  use('restaurant', renderRestaurantTool, { 'rst-b': 0, 'rst-t': 0, 'rst-p': 1 }, 'btn-run-rst', 'rst-res', '₹0.00 / వ్యక్తికి', 'te');
  for (const people of [0, -1, 1.5, '', 1e100]) {
    use('restaurant', renderRestaurantTool, { 'rst-p': people }, 'btn-run-rst', 'rst-output', 'Hidden');
  }
  use('restaurant', renderRestaurantTool, { 'rst-b': 1e200 }, 'btn-run-rst', 'rst-output', 'Hidden');

  // 8 hours × ₹80 plus 2 hours × ₹120 overtime.
  use('work', renderWorkTool, { 'wk-r': 80, 'wk-h': 8, 'wk-ot': 2 }, 'btn-run-wk', 'wk-tot', '₹880');
  use('work', renderWorkTool, { 'wk-r': 80, 'wk-h': 1.25, 'wk-ot': 0.5 }, 'btn-run-wk', 'wk-tot', '₹160');

  // 2.5 liters/day × 27 days × ₹40.50 = ₹2,733.75.
  const milk = { 'dr-m': 1.5, 'dr-e': 1, 'dr-r': 40.5, 'dr-d': 29, 'dr-a': 2 };
  use('dairy', renderDairyTool, milk, 'btn-run-dr', 'dr-bill', '₹2,734');
  use('dairy', renderDairyTool, milk, 'btn-run-dr', 'dr-lit', '67.5 Liters (27 days)');
  use('dairy', renderDairyTool, { ...milk, 'dr-a': 29 }, 'btn-run-dr', 'dr-bill', '₹0');

  // Unit price (₹/sq ft) multiplied by area (sq ft).
  use('house', renderHouseTool, { 'hs-a': 1200.5, 'hs-r': 2000 }, 'btn-run-hs', 'hs-tot', '₹24,01,000');
  use('house', renderHouseTool, { 'hs-a': 0, 'hs-r': 2000 }, 'btn-run-hs', 'hs-tot', '₹0');
  use('house', renderHouseTool, { 'hs-a': 1200, 'hs-r': 0 }, 'btn-run-hs', 'hs-tot', '₹0');
  use('house', renderHouseTool, { 'hs-a': 1200, 'hs-r': -1 }, 'btn-run-hs', 'hs-output', 'Hidden');

  // Running feet × ₹/ft. Unit price is a user estimate.
  use('fencing', renderFencingTool, { 'fc-p': 45.5, 'fc-r': 80 }, 'btn-run-fc', 'fc-tot', '₹3,640');
  use('fencing', renderFencingTool, { 'fc-p': 0, 'fc-r': 80 }, 'btn-run-fc', 'fc-tot', '₹0');

  // Illustrative local tariff uses a ₹150 minimum and ₹15 per kL.
  use('water-bill', renderWaterBillTool, { 'wb-t': 'meter', 'wb-u': 9 }, 'btn-run-wb', 'wb-tot', '₹150');
  use('water-bill', renderWaterBillTool, { 'wb-t': 'meter', 'wb-u': 10.5 }, 'btn-run-wb', 'wb-tot', '₹158');
  use('water-bill', renderWaterBillTool, { 'wb-t': 'flat', 'wb-u': 0 }, 'btn-run-wb', 'wb-tot', '₹350');

  // Annual gross divided by 12, less the entered monthly deductions.
  use('salary', renderSalaryTool, { 'sl-c': 480000, 'sl-p': 1800, 'sl-t': 200 }, 'btn-run-sl', 'sl-in', '₹38,000');
  use('salary', renderSalaryTool, { 'sl-c': 480000, 'sl-p': 0, 'sl-t': 0 }, 'btn-run-sl', 'sl-in', '₹40,000');

  // kg / m², with the 200 cm height converted to 2 m.
  use('bmi', renderBmiTool, { 'bm-w': 80, 'bm-h': 200 }, 'btn-run-bm', 'bm-score', '20.0 (Normal Healthy Weight)');
  use('bmi', renderBmiTool, { 'bm-w': 81, 'bm-h': 200 }, 'btn-run-bm', 'bm-score', '20.3 (Normal Healthy Weight)');

  // Selecting target mode renders its own input fields.
  const targetMargin = (container, telugu) => {
    renderMarginTool(container, telugu);
    window.document.getElementById('tab-pm-target').click();
  };
  use('margin', targetMargin, { 'pm-cost': 100, 'pm-target-margin': 100 }, 'btn-run-pm', 'pm-output',
    'Enter a positive cost and a target margin below 100%.');

  // 1 m/s over one hour covers 3,600 m.
  use('speed', window.renderSpeedTool, { 'sp-val': 1, 'sp-unit': 'ms' }, 'btn-sp-conv', 'sp-conv-hero-val', '3.6 km/h');
  use('speed', window.renderSpeedTool, { 'sp-val': 12.5, 'sp-unit': 'ms' }, 'btn-sp-conv', 'sp-conv-hero-val', '45 km/h');

  // Decimal 1,500 MB is 1.5 GB; binary 1,536 MiB is 1.5 GiB.
  use('storage', window.renderStorageTool, { 'st-val': 1500, 'st-unit': 'MB' }, null, 'st-hero-val', '1.5 GB');
  use('storage', window.renderStorageTool, { 'st-val': 1536, 'st-unit': 'MB' }, 'btn-st-bin', 'st-hero-val', '1.5 GiB');

  use('weight', window.renderWeightTool, { 'wt-val': 1250 }, null, '#wt-output .res-hero-main', '1.25 kg');
  use('volume', window.renderVolumeTool, { 'vl-val': 1250 }, null, '#vl-output .res-hero-main', '1.25 litre');

  // Cylinder radius 1 ft, height 1 ft: pi ft³ is approximately 89 L.
  use('water', window.renderWaterTool, { 'wt-d': 2, 'wt-h': 1, 'wt-hp': 1 }, 'btn-run-wt', 'wt-lit', '89 Liters');
  use('water', window.renderWaterTool, { 'wt-d': 2, 'wt-h': 1, 'wt-hp': 1 }, 'btn-run-wt', 'wt-tm', '2 Mins');

  // 120 km / 20 km/L = 6 L. Fuel plus toll totals ₹700, shared by four.
  use('fuel', window.renderFuelTool, { 'fl-d': 120, 'fl-m': 20, 'fl-p': 100, 'fl-pp': 4, 'fl-t': 100 },
    'btn-run-fl', 'fl-share', '₹175 / person');

  use('fuel-economy', window.renderFuelEconomyTool, { 'fe-val': 20, 'fe-mode': 'kml_l100k', 'fe-price': 100 },
    'btn-run-fe', 'fe-cost-km', '₹5.00 / KM');
  use('fuel-economy', window.renderFuelEconomyTool, { 'fe-val': 5, 'fe-mode': 'l100k_kml', 'fe-price': 100 },
    'btn-run-fe', 'fe-eq-kml', '20.0 KM/L');

  use('stats', window.renderStatsTool, { 'st-in': '-3.5, 0, 2.5, 5' }, null, '#st-output .res-hero-main', 'Mean: 1.00');
  use('stats', window.renderStatsTool, { 'st-in': '-3.5, 0, 2.5, 5' }, null, '#st-output .res-hero-sub', 'Median: 1.25 | Sum: 4');
};

