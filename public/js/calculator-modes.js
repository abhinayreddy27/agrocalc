'use strict';

// Shared by the interactive shell and public page generator.
const groups = [
    ['dharani', 'plot', 'land-partition', 'survey', 'layout', 'leveling'],
    ['vaddi', 'meter-vaddi', 'compound'],
    ['loan', 'loan-compare', 'flat-loan', 'car-loan', 'agri-loan', 'mudra'],
    ['gold', 'gold-exchange', 'gold-chit', 'gold-loan', 'sgb-gold'],
    ['paddy', 'kata', 'mirchi', 'cotton', 'crop-profit', 'crop-calendar'],
    ['fertilizer', 'spray', 'seed-rate', 'irrigation', 'plant-population'],
    ['house', 'concrete', 'paint', 'plaster', 'rebar', 'tiles', 'fencing'],
    ['power', 'appliances', 'inverter', 'ac-ton'],
    ['break-even', 'margin', 'roi', 'discount', 'percentage'],
    ['sip', 'stepup-sip', 'swp', 'lumpsum', 'cagr', 'fd', 'bank-rd', 'post-office', 'ppf', 'epf', 'nps', 'ppf-nps', 'ssy'],
    ['converter', 'weight', 'volume', 'temp', 'storage'],
    ['date-calc', 'time-diff', 'work'],
    ['fuel', 'fuel-economy', 'speed'],
    ['solar', 'kusum-pump', 'drip']
  ];

if (typeof module !== 'undefined' && module.exports) module.exports = groups;
else window.AgroCalculatorGroups = groups;
