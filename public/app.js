/**
 * OmniCalc Super App - Universal Multi-Calculator
 * Organized into: Telangana Local • All-India • International
 * Primary UI: English (Clean & Professional) | Toggleable to: Telugu (తెలుగు)
 */

// ===================================================================
// APPLICATION STATE
// ===================================================================
function safeLSGet(key, fallback) {
  try { return (typeof localStorage !== 'undefined' && localStorage.getItem(key)) || fallback; } catch { return fallback; }
}
var STATE = {
  lang: safeLSGet('omni_lang', 'en'), // 'en' default, 'te' on toggle
  theme: safeLSGet('omni_theme', 'light'),
  colorTheme: safeLSGet('omni_color_theme', 'emerald'),
  currentRegion: 'all', // 'all', 'telangana', 'india', 'intl'
  currentTool: null,
  calcExpr: '',
  calcResult: '0',
  history: (() => { try { return JSON.parse(safeLSGet('omni_history', '[]')); } catch { return []; } })(),
};
if (typeof window !== 'undefined') window.STATE = STATE;

const LIVE_RATES = {
  usd_inr: 84.65,
  sgd_inr: 73.1951,
  eur_inr: 91.20,
  gbp_inr: 109.80,
  aed_inr: 23.05,
  sar_inr: 22.56,
  kwd_inr: 275.50,
  qar_inr: 23.25,
  cad_inr: 60.50,
  aud_inr: 55.20,
  myr_inr: 19.20,
  jpy_inr: 0.55,
  omr_inr: 220.10,
  bhd_inr: 224.50,
  thb_inr: 2.45,
  cny_inr: 11.65,
  gold_24k_10g: 137620, // Offline fallback only
  gold_22k_10g: 126150, // Offline fallback only
  gold_18k_10g: 103220, // Offline fallback only
  silver_1kg: 110000,   // Offline fallback only
  gold_city: 'Hyderabad',
  gold_source: 'IBJA Verified / Local Quote',
  ibja_url: './gold-silver-rates.html',
  rates: {
    USD: 1,
    INR: 84.65,
    SGD: 1.156498,
    EUR: 0.928,
    GBP: 0.771,
    AED: 3.6725,
    SAR: 3.75,
    KWD: 0.307,
    QAR: 3.64,
    CAD: 1.399,
    AUD: 1.533,
    MYR: 4.41,
    JPY: 154.5,
    OMR: 0.385,
    BHD: 0.376,
    THB: 34.8,
    CNY: 7.23
  },
  lastUpdated: null,
  forexSource: null,
  bullionSource: null,
  forexStatus: 'loading',   // 'live' | 'cached' | 'offline' | 'error'
  bullionStatus: 'unconfigured', // 'live' | 'cached' | 'unconfigured' | 'offline'
  isOnline: typeof navigator !== 'undefined' && 'onLine' in navigator ? navigator.onLine : true,
  isLive: false
};

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const parsed = new URL(raw.trim(), window.location.origin);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return parsed.href;
  } catch (e) {}
  return '';
}

function csvCell(val) {
  let s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function safeEvaluateMath(expr) {
  const s = String(expr || '').replace(/\s+/g, '');
  if (!s || s.length > 200 || !/^[0-9eE+\-*/().%]+$/.test(s)) {
    throw new Error('Invalid expression');
  }
  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      const numStr = /^(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?/i.exec(s.slice(i))?.[0];
      if (!numStr) throw new Error('Invalid number');
      i += numStr.length;
      const n = Number(numStr);
      if (!Number.isFinite(n)) throw new Error('Invalid number');
      tokens.push({ type: 'num', value: n });
      continue;
    }
    if ('+-*/()'.includes(ch)) {
      const prev = tokens[tokens.length - 1];
      if ((ch === '+' || ch === '-') && (!prev || prev.type === 'op' || prev.type === 'lparen')) {
        tokens.push({ type: 'op', value: ch === '-' ? 'u-' : 'u+' });
      } else if (ch === '(') {
        if (prev && (prev.type === 'num' || prev.type === 'rparen')) {
          tokens.push({ type: 'op', value: '*' });
        }
        tokens.push({ type: 'lparen', value: '(' });
      } else if (ch === ')') {
        tokens.push({ type: 'rparen', value: ')' });
      } else {
        tokens.push({ type: 'op', value: ch });
      }
      i++;
      continue;
    }
    if (ch === '%') {
      tokens.push({ type: 'op', value: 'pct' });
      i++;
      continue;
    }
    throw new Error('Unexpected char');
  }

  const prec = { '+': 1, '-': 1, '*': 2, '/': 2, 'u-': 3, 'u+': 3, pct: 4 };
  const rightAssoc = new Set(['u-', 'u+']);
  const output = [];
  const ops = [];

  for (const tok of tokens) {
    if (tok.type === 'num') {
      output.push(tok);
    } else if (tok.type === 'op') {
      while (ops.length) {
        const top = ops[ops.length - 1];
        if (top.type !== 'op') break;
        const pTop = prec[top.value];
        const pTok = prec[tok.value];
        if ((rightAssoc.has(tok.value) && pTok < pTop) || (!rightAssoc.has(tok.value) && pTok <= pTop)) {
          output.push(ops.pop());
        } else break;
      }
      ops.push(tok);
    } else if (tok.type === 'lparen') {
      ops.push(tok);
    } else if (tok.type === 'rparen') {
      while (ops.length && ops[ops.length - 1].type !== 'lparen') {
        output.push(ops.pop());
      }
      if (!ops.length || ops[ops.length - 1].type !== 'lparen') throw new Error('Mismatched parens');
      ops.pop();
    }
  }
  while (ops.length) {
    const op = ops.pop();
    if (op.type === 'lparen' || op.type === 'rparen') throw new Error('Mismatched parens');
    output.push(op);
  }

  const stack = [];
  for (const tok of output) {
    if (tok.type === 'num') {
      stack.push(tok.value);
    } else if (tok.value === 'u-') {
      if (stack.length < 1) throw new Error('Syntax');
      stack.push(-stack.pop());
    } else if (tok.value === 'u+') {
      if (stack.length < 1) throw new Error('Syntax');
    } else if (tok.value === 'pct') {
      if (stack.length < 1) throw new Error('Syntax');
      stack.push(stack.pop() / 100);
    } else {
      if (stack.length < 2) throw new Error('Syntax');
      const b = stack.pop();
      const a = stack.pop();
      if (tok.value === '+') stack.push(a + b);
      else if (tok.value === '-') stack.push(a - b);
      else if (tok.value === '*') stack.push(a * b);
      else if (tok.value === '/') {
        if (b === 0) throw new Error('Div0');
        stack.push(a / b);
      }
    }
  }
  if (stack.length !== 1 || !Number.isFinite(stack[0])) throw new Error('Invalid result');
  return stack[0];
}
if (typeof window !== 'undefined') {
  window.escapeHtml = escapeHtml;
  window.safeUrl = safeUrl;
  window.csvCell = csvCell;
  window.safeEvaluateMath = safeEvaluateMath;
}

const DEFAULT_FAVORITES = ['tool-calc', 'tool-vaddi', 'tool-fertilizer', 'tool-gold'];
let AUDIO_CTX = null;
let SOUND_ENABLED = localStorage.getItem('omni_sound_enabled') !== 'false';

// Helper for quick preset buttons with active state & event dispatch
function setPreset(inputId, val, btnElem) {
  const el = document.getElementById(inputId);
  if (el) {
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (btnElem && btnElem.parentElement) {
    btnElem.parentElement.querySelectorAll('.preset-pill').forEach(p => p.classList.remove('active'));
    btnElem.classList.add('active');
  }
}
if (typeof window !== 'undefined') {
  window.setPreset = setPreset;
}

// ===================================================================
// BILINGUAL DICTIONARY (ENGLISH & TELUGU)
// ===================================================================
const I18N = {
  en: {
    appSub: 'Kisan & Universal Super Calculator',
    langBtn: 'తెలుగు',
    bannerTitle: 'Calculate Smarter. Grow Better.',
    bannerSub: 'Your everyday platform for farming, finance and calculations.',
    popularLabel: 'Popular:',
    backHome: 'Back to All Tools',
    tab_all: 'All Tools',
    tab_tg: 'Farmer & Telangana',
    tab_india: 'India',
    tab_intl: 'Universal',
    tab_news: 'Farmers News & Schemes',
    emptyHistory: 'No calculations recorded yet.',
    historyTitle: 'Calculation History',
    copiedText: 'Copied to clipboard!',

    // Section Titles
    tg_sec_title: 'Telangana Local Calculations',
    tg_sec_desc: 'Gajalu, Gunthas, Dharani registration, Paddy MSP, Village Vaddi & Tractor rent',
    india_sec_title: 'All-India National Calculations',
    india_sec_desc: 'Gold 22K/24K, Chit funds, GST, Loan EMI, Indian salary in-hand, SIP & Construction',
    intl_sec_title: 'International Calculations',
    intl_sec_desc: 'Scientific math, Global converters, Compound wealth, Profit & Margin, BMI, Pace & Travel',

    // Card Names & Descriptions
    vaddi_name: 'Village Monthly Interest (Vaddi)',
    vaddi_desc: 'Calculate ₹1, ₹1.5, ₹2, ₹3 per ₹100 per month with exact calendar dates or months/days.',
    paddy_name: 'Telangana Paddy & Rice Mill Yield',
    paddy_desc: '40kg standard / 75kg bags, gunny tare, moisture %, MSP revenue, hamali & raw/boiled rice output.',
    kata_name: 'Grain Kata, Moisture Cut & Hamali',
    kata_desc: 'Net bag weight, tare deduction, moisture cut %, hamali charges, weighbridge fee & net farmer payout.',
    tractor_name: 'Tractor, JCB & Harvester Rent',
    tractor_desc: 'Hourly with minutes or per-acre rate with Gunthas and driver batta.',
    plot_name: 'Plot Area & Registration Breakdown',
    plot_desc: 'Gajalu, gunthas and acres with user-entered registration costs and brokerage.',
    survey_name: 'Irregular 4-Sided Land Survey',
    survey_desc: 'Calculate area for non-square plots with 4 boundary sides and diagonal into Gajalu & Gunthas.',
    dairy_name: 'Monthly Milk Dairy Bill',
    dairy_desc: 'Morning/evening liters, rate per liter, absent days, and monthly total.',
    leveling_name: 'Land Leveling & Soil/Murrum Filling',
    leveling_desc: 'Plot filling depth in feet to cubic feet, brass, and tractor/tipper loads.',
    gold_name: 'Gold & Silver Jewellery Billing',
    gold_desc: 'IBJA verified / local 22K & 24K rates, wastage (VA%), making charges, 3% GST & old gold exchange.',
    gold_chit_name: 'Gold Chit Monthly Savings Scheme',
    gold_chit_desc: '11+1 month bonus schemes, total cash deposited, and accumulated gold weight in grams.',
    chit_name: 'Chit Funds Calculator (Members & Funder)',
    chit_desc: 'Complete chit fund calculation for members (prize money, dividend, net installment) and chit funder (foreman commission, turnover, profit).',
    margin_name: 'Profit, Margin & ROI',
    margin_desc: 'Cost price, selling price, profit margin %, markup %, and Return on Investment (ROI).',
    speed_name: 'Speed, Distance, Time & Pace',
    speed_desc: 'Calculate travel time, required speed, distance, and running/walking pace.',
    storage_name: 'Digital Storage (Data)',
    storage_desc: 'Bits, Bytes, KB, MB, GB, TB, PB, KiB, MiB (Decimal vs Binary) and download time estimator.',
    temp_name: 'Temperature Converter',
    temp_desc: 'Instant conversion between Celsius (°C), Fahrenheit (°F), Kelvin (K), and thermometer benchmarks.',
    volume_name: 'Liquid & Volume Converter',
    volume_desc: 'Liters, Milliliters, Gallons (US/UK), Barrels, Cubic Feet (CFT), Brass, and water tank volume.',
    weight_name: 'Weight & Mass Converter',
    weight_desc: 'Gram, kg, quintal, tonne, tola, sovereign (pavan), pav, ounce, and pound live conversion table.',
    gst_name: 'GST & Sales Tax (Add / Remove)',
    gst_desc: '5%, 12%, 18%, 28% GST with CGST + SGST breakdown or reverse tax deduction.',
    loan_name: 'Loan EMI & Mortgage Calculator',
    loan_desc: 'Home, vehicle, or personal loan monthly EMI, total interest, and complete repayment.',
    salary_name: 'Indian Salary In-Hand (Take-Home)',
    salary_desc: 'Monthly take-home cash after PF, Professional Tax (PT), and income tax deductions.',
    house_name: 'House Construction Estimator',
    house_desc: 'Estimate total budget, cement bags, steel tons, bricks, and contractor labor.',
    concrete_name: 'Concrete Mix Material Estimator',
    concrete_desc: 'Cement bags, sand tons, and gravel aggregate for 1:1.5:3 (M20) or 1:2:4 (M15) mixes.',
    power_name: 'Electricity (Power) Bill',
    power_desc: 'Calculate domestic telescopic slab bill or commercial shop bill.',
    water_tank_name: 'Water Tank Capacity & Motor Time',
    water_tank_desc: 'Tank volume in liters/gallons and time taken by motor pump to fill.',
    words_name: 'Indian Number to Words (Rupees)',
    words_desc: 'Convert numbers into written words with Lakhs, Crores, Rupees and Paise.',
    tiles_name: 'Tiles Flooring & Skirting',
    tiles_desc: 'Room floor dimensions, tile sizes (2x2, 4x2), box packaging, wastage %, adhesive & grout.',
    paint_name: 'Wall Paint & Putty Estimator',
    paint_desc: 'Paintable wall & ceiling area, primer liters, 2-coat paint buckets, and wall putty bags.',
    calc_name: 'Standard & Scientific Calculator',
    calc_desc: 'Trigonometry (Deg/Rad), powers, roots, log, ln, factorials, and constants.',
    sip_name: 'SIP & Compound Wealth Planner',
    sip_desc: 'Calculate compounding wealth from monthly systematic investments over time.',
    pct_name: 'Percentage & Discount',
    pct_desc: 'Calculate X% of Y, shopping discount sale prices, and % increase/decrease.',
    converter_name: 'Universal Unit Converter',
    converter_desc: 'Global conversion: Land, Weight, Length, Volume, Temperature, Pressure, and Speed.',
    fuel_name: 'Fuel Trip Cost & Splitter',
    fuel_desc: 'Distance, fuel efficiency, fuel price, passengers, and toll charges per person.',
    restaurant_name: 'Restaurant Bill & Tip Splitter',
    restaurant_desc: 'Split dining bills, service taxes, and tip percentages among diners.',
    time_diff_name: 'Time Difference & Clock Hours',
    time_diff_desc: 'Calculate exact hours, minutes, seconds between two times, overnight shifts, decimal hours, and add/subtract time.',
    date_calc_name: 'Date Duration & Age Calculator',
    date_calc_desc: 'Exact years, months, days, age, business working days vs weekends, and add/subtract days from a date.',
    work_name: 'Work Shift & Overtime Pay',
    work_desc: 'Calculate standard hourly wages plus overtime 1.5x / 2.0x multipliers.',
    health_name: 'Health BMI & Daily Calories (TDEE)',
    health_desc: 'Body Mass Index, ideal weight range, BMR, and daily calorie needs.',
    bmi_name: 'Body Mass Index (BMI) & Ideal Weight',
    bmi_desc: 'Calculate WHO BMI classification, healthy weight target range, and weight difference.',
    calorie_name: 'Daily Calorie Needs & TDEE Planner',
    calorie_desc: 'BMR metabolic rate, daily maintenance calories, and deficit/surplus for weight loss or gain.',
    cotton_name: 'Cotton (Kapas) Yield & Revenue',
    cotton_desc: 'Cotton bags to quintals, picking labor charges, and total revenue at MSP rate.',
    borewell_name: 'Borewell Drilling & Casing Cost',
    borewell_desc: 'Depth in feet, drilling rate, PVC casing pipes, and submersible motor cost.',
    drip_name: 'TSMIP Drip & Sprinkler Subsidy',
    drip_desc: 'Telangana drip subsidy (100% SC/ST, 90% BC/small farmer, 80% others), pipe spacing & farmer share.',
    house_tax_name: 'Gram Panchayat & House Property Tax',
    house_tax_desc: 'Plinth area, annual rental/capital value, 8% library cess, lighting & 5% early-bird rebate.',
    cattle_feed_name: 'Cattle & Buffalo Daily Feed & Profit',
    cattle_feed_desc: 'Murrah buffalo / Jersey cow feed ration: green fodder, dry straw, concentrate & net daily milk profit.',
    fencing_name: 'Boundary Wall & Wire Fencing',
    fencing_desc: 'Perimeter boundary wall bricks/blocks or barbed wire fencing cost.',
    water_bill_name: 'Water Bill (Domestic & Commercial)',
    water_bill_desc: 'Municipal water supply monthly charges or metered consumption billing.',
    grocery_name: 'Grocery Market Bill',
    grocery_desc: 'Calculate total market grocery list items by kg/grams/packets.',
    fd_name: 'Bank Fixed Deposit (FD)',
    fd_desc: 'Lump-sum deposit with quarterly compounding interest or monthly payout & senior citizen rate.',
    bank_rd_name: 'Bank Recurring Deposit (RD)',
    bank_rd_desc: 'Monthly systematic bank deposits (6-120 months) with quarterly compounding returns.',
    stats_name: 'Statistics & Data Analysis',
    stats_desc: 'Average (Mean), Median, Mode, Standard Deviation, Variance, and Quartiles.',
    geom_name: '2D Area & 3D Volume Geometry',
    geom_desc: 'Circle, Triangle, Rectangle, Cylinder, Sphere, Cube, Cone surface area and volume.',
    curr_name: 'Global Currency Converter',
    curr_desc: 'Live online forex rates: USD, SGD, EUR, GBP, AED, SAR to INR & two-way swap with cached offline fallback.',
    fuel_economy_name: 'Vehicle Mileage & Fuel Economy',
    fuel_economy_desc: 'Convert KM/L ⇄ US MPG ⇄ UK MPG ⇄ L/100km & calculate exact fuel running cost per KM.',
    meter_vaddi_name: 'Daily Loan / Meter Vaddi',
    meter_vaddi_desc: 'Market daily micro-loan interest (e.g. ₹1,000 repaid ₹100 daily for 12 days) & true APR.',
    fertilizer_name: 'Crop Fertilizer NPK Dosage',
    fertilizer_desc: 'Bags of Urea, DAP, Potash per acre and guntha for Paddy, Cotton, Mirchi, Maize.',
    spray_name: 'Pesticide & Spray Pump Dosage',
    spray_desc: 'Backpack 16L/20L spray tank count, chemical dosage (ml/gm per pump), and total water needed.',
    mirchi_name: 'Cotton & Mirchi Market Kaata Deduction',
    mirchi_desc: 'Warangal/Khammam yard standards: moisture deduction, tare, weighing hamali & net payment.',
    dharani_name: 'Dharani Land Unit Converter',
    dharani_desc: 'Instant conversion: Gunthas, Gajalu (Sq. Yd), Acres, Cents, Ankanam, and Bigha.',
    livestock_name: 'Livestock Live Weight & Meat Yield',
    livestock_desc: 'Sheep/goat/cattle live weight to dressing meat percentage & trading market valuation.',
    layout_name: 'Layout Plotting & Road Deduction',
    layout_desc: 'Net usable residential plotting area after DTCP/HMDA 30%-40% road & park space deductions.',
    post_office_name: 'Post Office 5-Year RD',
    post_office_desc: 'National Savings 5-Year Recurring Deposit (6.7% p.a.) with quarterly compounding.',
    ssy_name: 'Sukanya Samriddhi Yojana (SSY)',
    ssy_desc: 'Government girl-child savings scheme (8.2% p.a.) 15-year deposit & 21-year tax-free wealth.',
    multi_buy_name: 'Multi-Buy Deal Check (3 for ₹199)',
    multi_buy_desc: 'Check real savings on combo packs vs individual piece price in shopping.',
    land_partition_name: 'Joint Land Partition & Family Shares',
    land_partition_desc: 'Divide family land among heirs/brothers with road frontage division & front vs back plot cash compensation.',
    agri_loan_name: 'KCC Farmer Crop Loan (4% Interest)',
    agri_loan_desc: 'Scale of finance per acre for Paddy, Cotton, Mirchi with 3% prompt repayment subvention.',
    gold_loan_name: 'Gold Loan / Girvi (75% RBI LTV)',
    gold_loan_desc: 'Maximum eligible cash, 75% LTV, 18K/22K purity, monthly interest vs bullet repayment.',
    car_loan_name: 'Car & Bike Loan On-Road & EMI',
    car_loan_desc: 'Ex-showroom price, RTO road tax, insurance, accessories, down payment, and monthly EMI.',
    gold_exchange_name: 'Old Gold Exchange & Melting Loss',
    gold_exchange_desc: 'Gross weight, stone/wax deduction, melting purity loss %, and exchange valuation.',
    flat_loan_name: 'Flat vs Reducing APR & Personal Loan',
    flat_loan_desc: 'Uncover hidden bank rates: convert quoted flat % into true reducing APR and EMI.',
    mudra_name: 'PM Mudra Small Business Loan (PMMY)',
    mudra_desc: 'Shishu (₹50k), Kishore (₹5L), Tarun (₹10L) with zero collateral and CGTMSE guarantee.',
    solar_name: 'Rooftop Solar & PM Surya Ghar Subsidy',
    solar_desc: '1kW-10kW plant generation, ₹78,000 central subsidy, net bill offset & payback years.',
    appliances_name: 'Home Appliance Wattage & Units Audit',
    appliances_desc: 'AC, fridge, fans, TV, motor daily hours, monthly kWh units, and itemized bill breakdown.'
  },
  te: {
    appSub: 'కిసాన్ & యూనివర్సల్ సూపర్ కాలిక్యులేటర్',
    langBtn: 'English',
    bannerTitle: 'తెలివిగా లెక్కించండి. మెరుగ్గా ఎదగండి.',
    bannerSub: 'వ్యవసాయం, ఆర్థికం & నిత్య లెక్కల కోసం మీ రోజువారీ వేదిక.',
    popularLabel: 'ముఖ్యమైనవి:',
    backHome: 'వెనుకకు (హోమ్)',
    tab_all: 'అన్నీ (All)',
    tab_tg: 'తెలంగాణ (Telangana)',
    tab_india: 'భారతదేశం (India)',
    tab_intl: 'అంతర్జాతీయం (International)',
    tab_news: 'రైతు వార్తలు & పథకాలు',
    emptyHistory: 'ఇంకా ఎలాంటి లెక్కలు నమోదు కాలేదు.',
    historyTitle: 'గత లెక్కల చరిత్ర (History)',
    copiedText: 'కాపీ చేయబడింది!',

    // Section Titles
    tg_sec_title: 'తెలంగాణ స్థానిక లెక్కలు',
    tg_sec_desc: 'గజాలు, గుంటలు, ధరణి రిజిస్ట్రేషన్, వరి మద్దతు ధర, గ్రామ వడ్డీ & ట్రాక్టర్ అద్దె',
    india_sec_title: 'భారత జాతీయ లెక్కలు',
    india_sec_desc: 'బంగారం 22K/24K, చీటీ పాట, జీఎస్టీ, లోన్ ఈఎంఐ, నెల జీతం, మ్యూచువల్ ఫండ్స్ & ఇల్లు',
    intl_sec_title: 'అంతర్జాతీయ లెక్కలు',
    intl_sec_desc: 'సైంటిఫిక్ మ్యాథ్స్, యూనిట్ కన్వర్టర్, లాభం & మార్జిన్, BMI బరువు, ప్రయాణం & స్పీడ్',

    // Card Names & Descriptions
    vaddi_name: 'గ్రామ వడ్డీ లెక్కింపు (Vaddi)',
    vaddi_desc: 'రూపాయి, ₹1.5, ₹2, ₹3 వడ్డీ లేదా చక్రవడ్డీతో తేదీల వారీగా లెక్కించండి.',
    paddy_name: 'తెలంగాణ వరి & రైస్ మిల్లు దిగుబడి',
    paddy_desc: '40kg/75kg బస్తాలు, తరుగు, తేమ శాతం, మద్దతు ధర (MSP) మరియు బియ్యం రికవరీ.',
    kata_name: 'వరి ధాన్యం కాటా, తేమ తగ్గింపు & హమాలీ',
    kata_desc: 'బస్తాల తరుగు (గన్నీ తూకం), తేమ శాతం కట్, హమాలీ చార్జీలు, కాటా రుసుము మరియు రైతు నికర చెల్లింపు రశీదు.',
    tractor_name: 'ట్రాక్టర్ & జేసీబీ అద్దె లెక్కింపు',
    tractor_desc: 'గంటలు/నిమిషాలు లేదా ఎకరాల లెక్కతో డ్రైవర్ బత్తా ఖర్చులు.',
    plot_name: 'ప్లాట్ కొనుగోలు & రిజిస్ట్రేషన్ ఖర్చులు',
    plot_desc: 'గజాలు, గుంటలు, ఎకరాలతో పాటు మీరు నమోదు చేసిన రిజిస్ట్రేషన్ ఖర్చు, బ్రోకరేజ్.',
    survey_name: '4 వైపుల సరిహద్దుల భూమి కొలత',
    survey_desc: 'సమచతురస్రం కాని భూమిని 4 కొలతలతో గజాలు & గుంటల్లోకి మార్చండి.',
    dairy_name: 'నెల పాల డైరీ బిల్లు',
    dairy_desc: 'ఉదయం/సాయంత్రం లీటర్లు, ధర, సెలవు రోజుల మినహాయింపు మరియు మొత్తం బిల్లు.',
    leveling_name: 'భూమి లెవలింగ్ & మట్టి నింపడం',
    leveling_desc: 'ప్లాట్ నింపే లోతు, ఘనపుటడుగులు, బ్రాస్ మరియు ట్రాక్టర్/టిప్పర్ ట్రిప్పులు.',
    cotton_name: 'పత్తి (Kapas) దిగుబడి & ఆదాయం',
    cotton_desc: 'పత్తి బస్తాలు క్వింటాళ్లలోకి, కూలీ ఖర్చులు మరియు మద్దతు ధర (MSP) ఆదాయం.',
    borewell_name: 'బోర్‌వెల్ తవ్వకం & కేసింగ్ పైపు ఖర్చు',
    borewell_desc: 'అడుగుల లోతు, తవ్వకం రేటు, PVC కేసింగ్ పైపులు మరియు మోటార్ ఖర్చు.',
    drip_name: 'TSMIP బిందు / తుంపర సేద్యం సబ్సిడీ (Drip)',
    drip_desc: 'తెలంగాణ డ్రిప్ సబ్సిడీ (100% SC/ST, 90% BC/చిన్న సన్నకారు, 80% ఇతరులు), పైపుల ఖర్చు & రైతు వాటా.',
    house_tax_name: 'గ్రామ పంచాయతీ & ఇంటి పన్ను (House Tax)',
    house_tax_desc: 'ప్లింత్ ఏరియా, వార్షిక అద్దె/మూలధన విలువ, 8% లైబ్రరీ సెస్, లైటింగ్ & 5% ఎర్లీ బర్డ్ రాయితీ.',
    cattle_feed_name: 'పాడి పశువుల దాణా & పాల లాభం (Cattle Feed)',
    cattle_feed_desc: 'ముర్రా గేదె / జెర్సీ ఆవు రోజువారీ దాణా: పచ్చి గడ్డి, ఎండు గడ్డి, దాణా & నికర పాల లాభం.',
    gold_name: 'బంగారం & వెండి కొనుగోలు బిల్లు',
    gold_desc: 'IBJA / స్థానిక 22K, 24K బంగారం రేట్లు, తరుగు (VA%), కూలీ, 3% జీఎస్టీ మరియు పాత బంగారం ఎక్స్ఛేంజ్.',
    gold_chit_name: 'బంగారం నెలవారీ పొదుపు చీటీ',
    gold_chit_desc: '11+1 నెలల బోనస్ స్కీమ్, జమ చేసిన మొత్తం మరియు వచ్చే బంగారం బరువు.',
    chit_name: 'చీటీ పాట & ఆర్గనైజర్ లాభం (Chit Fund: Members & Funder)',
    chit_desc: 'చీటీ సభ్యులకు (పాట సొమ్ము, నెలవారీ డివిడెండ్, నికర వాయిదా) మరియు ఆర్గనైజర్ ఫోర్‌మన్ కమీషన్ & లాభం పూర్తి వివరాలు.',
    margin_name: 'లాభం, మార్జిన్ & ROI శాతం',
    margin_desc: 'కొన్న ధర, అమ్మిన ధర, ప్రాఫిట్ మార్జిన్ %, మార్కప్ % మరియు ROI.',
    speed_name: 'వేగం, దూరం, సమయం & పేస్',
    speed_desc: 'ప్రయాణ సమయం, వేగం (KM/H, MPH), దూరం మరియు రన్నింగ్ పేస్.',
    storage_name: 'డిజిటల్ స్టోరేజ్ & డేటా కన్వర్టర్ (Data)',
    storage_desc: 'బిట్స్, బైట్స్, KB, MB, GB, TB, PB, KiB, MiB (డెసిమల్ vs బైనరీ) మరియు డౌన్‌లోడ్ సమయం.',
    temp_name: 'ఉష్ణోగ్రత మార్పిడి (Temperature)',
    temp_desc: 'సెల్సియస్ (°C), ఫారెన్‌హీట్ (°F), కెల్విన్ (K) మధ్య తక్షణ మార్పిడి మరియు జ్వరం/వాతావరణ సూచికలు.',
    volume_name: 'ద్రవ & ఘనపరిమాణ కొలతలు (Liquid & Volume)',
    volume_desc: 'లీటర్లు, మిల్లీలీటర్లు, గ్యాలన్లు, బారెల్స్, ఘనపు అడుగులు (CFT), బ్రాస్ మరియు వాటర్ ట్యాంక్ కెపాసిటీ.',
    weight_name: 'బరువు & ద్రవ్యరాశి (Weight & Mass)',
    weight_desc: 'గ్రాములు, కిలోలు, క్వింటాళ్లు, టన్నులు, తులం, సవరన్, పావు, ఔన్సులు మరియు పౌండ్ల మార్పిడి పట్టిక.',
    gst_name: 'జీఎస్టీ (GST) సేల్స్ టాక్స్',
    gst_desc: '5%, 12%, 18%, 28% జీఎస్టీతో CGST, SGST వివరాలు లేదా రివర్స్ టాక్స్.',
    loan_name: 'రుణం ఈఎంఐ (Loan EMI Calculator)',
    loan_desc: 'ఇల్లు, బైక్, కార్ లోన్ నెలవారీ ఈఎంఐ, మొత్తం వడ్డీ మరియు చెల్లింపు.',
    salary_name: 'చేతికి వచ్చే నెల జీతం (In-Hand)',
    salary_desc: 'పీఎఫ్, ప్రొఫెషనల్ టాక్స్ మరియు ఆదాయపు పన్ను పోనూ వచ్చే నికర జీతం.',
    house_name: 'ఇంటి నిర్మాణ ఖర్చు & మెటీరియల్',
    house_desc: 'నిర్మాణ స్థలం ఆధారంగా సిమెంట్ బస్తాలు, ఇనుము, ఇటుకలు మరియు లేబర్ బడ్జెట్.',
    concrete_name: 'కాంక్రీట్ మిక్స్ మెటీరియల్ ఎస్టిమేటర్',
    concrete_desc: '1:1.5:3 (M20) లేదా 1:2:4 మిశ్రమానికి సిమెంట్, ఇసుక, కంకర పరిమాణం.',
    power_name: 'కరెంట్ బిల్లు లెక్కింపు',
    power_desc: 'యూనిట్ల వినియోగం ఆధారంగా ఇంటి స్లాబ్ బిల్లు లేదా షాప్ కమర్షియల్ బిల్లు.',
    water_tank_name: 'నీళ్ల ట్యాంక్ కెపాసిటీ & మోటార్ టైమ్',
    water_tank_desc: 'ట్యాంక్ లీటర్లు మరియు మోటార్ ఎన్ని నిమిషాల్లో నింపుతుందో లెక్కించండి.',
    words_name: 'అంకెలను అక్షరాల్లోకి మార్చండి (రూపాయలు)',
    words_desc: 'అంకెలను లక్షలు, కోట్లు, రూపాయలు మరియు పైసల్లో సులభంగా రాయండి.',
    tiles_name: 'ఫ్లోరింగ్ టైల్స్ & స్కిర్టింగ్',
    tiles_desc: 'గది కొలతలు, టైల్ సైజులు (2x2, 4x2), బాక్స్‌ల లెక్క, వేస్టేజ్ %, జిగురు/సిమెంట్.',
    paint_name: 'గోడల రంగులు & పుట్టీ అంచనా',
    paint_desc: 'గోడలు & పైకప్పు విస్తీర్ణం, ప్రైమర్ లీటర్లు, 2-కోట్ల రంగు బకెట్లు, పుట్టీ బస్తాలు.',
    fencing_name: 'సరిహద్దు గోడ & ముళ్లకంచె ఖర్చు',
    fencing_desc: 'ప్లాట్ చుట్టూ ఇటుకల కాంపౌండ్ వాల్ లేదా ఫెన్సింగ్ వైర్ ఖర్చు.',
    water_bill_name: 'మున్సిపల్ నీళ్ల బిల్లు',
    water_bill_desc: 'నల్లా కనెక్షన్ నెలవారీ ఛార్జీలు లేదా వాటర్ మీటర్ బిల్లు లెక్కింపు.',
    grocery_name: 'కిరాణా సరుకుల మార్కెట్ బిల్లు',
    grocery_desc: 'కిలోలు, గ్రాములు మరియు ప్యాకెట్లతో కిరాణా సరుకుల మొత్తం బిల్లు.',
    fd_name: 'బ్యాంక్ ఫిక్స్‌డ్ డిపాజిట్ (FD)',
    fd_desc: 'మొత్తం జమపై త్రైమాసిక చక్రవడ్డీ లేదా నెలవారీ వడ్డీ చెల్లింపు & సీనియర్ సిటిజన్ లాభం.',
    bank_rd_name: 'బ్యాంక్ రికరింగ్ డిపాజిట్ (RD)',
    bank_rd_desc: 'నెలవారీ క్రమబద్ధ బ్యాంక్ డిపాజిట్లు (6-120 నెలలు) త్రైమాసిక చక్రవడ్డీతో.',
    calc_name: 'సాధారణ & సైంటిఫిక్ కాలిక్యులేటర్',
    calc_desc: 'త్రికోణమితి (Deg/Rad), ఘాతాలు, వర్గమూలాలు, లాగరిథమ్స్, ఫ్యాక్టోరియల్స్.',
    sip_name: 'SIP మ్యూచువల్ ఫండ్ సంపద ప్లానర్',
    sip_desc: 'నెలవారీ చిన్న మొత్తాల పొదుపుతో భవిష్యత్తులో సమకూరే సంపద.',
    pct_name: 'శాతం & డిస్కౌంట్ లెక్కింపు',
    pct_desc: 'డిస్కౌంట్ ధరలు, శాతాలు మరియు తగ్గిన/పెరిగిన విలువ సులభంగా లెక్కించండి.',
    converter_name: 'కొలతల మార్పిడి (Unit Converter)',
    converter_desc: 'భూమి (గజాలు, గుంటలు, ఎకరాలు), బరువు, పొడవు, ద్రవాలు, ఉష్ణోగ్రత.',
    fuel_name: 'పెట్రోల్ ఖర్చు & ఫ్రెండ్స్ పంపకం',
    fuel_desc: 'ప్రయాణ దూరం, మైలేజ్, పెట్రోల్ ధర మరియు టోల్ గేట్ల ఖర్చుల పంపకం.',
    restaurant_name: 'హోటల్ బిల్లు & టిప్ పంపకం',
    restaurant_desc: 'భోజనం చేసినప్పుడు బిల్లు మరియు టిప్‌ను స్నేహితుల మధ్య సమానంగా పంచండి.',
    time_diff_name: 'సమయ వ్యత్యాసం & గంటల లెక్కింపు (Time Diff)',
    time_diff_desc: 'రెండు సమయాల మధ్య గంటలు, నిమిషాలు, సెకన్లు, రాత్రి షిఫ్ట్, డెసిమల్ గంటలు & సమయం కూడిక/తీసివేత.',
    date_calc_name: 'తేదీల వ్యవధి & వయస్సు లెక్కింపు (Date & Age)',
    date_calc_desc: 'రెండు తేదీల మధ్య సంవత్సరాలు, నెలలు, రోజులు, వయస్సు, వర్కింగ్ డేస్ & తేదీకి రోజులు కలపడం.',
    work_name: 'పని షిఫ్ట్ & ఓవర్‌టైమ్ కూలీ',
    work_desc: 'సాధారణ గంటల వేతనం మరియు అదనపు గంటల (OT) డబుల్ కూలీ.',
    health_name: 'శరీర బరువు (BMI) & రోజువారీ కేలరీలు',
    health_desc: 'ఎత్తుకు తగ్గ బరువు (BMI), ఆదర్శవంతమైన బరువు మరియు రోజువారీ కేలరీలు.',
    bmi_name: 'బాడీ మాస్ ఇండెక్స్ (BMI) & సరైన బరువు',
    bmi_desc: 'ఎత్తుకు తగ్గ బరువు సూచిక (WHO వర్గీకరణ), సరైన ఆరోగ్యకర బరువు పరిధి & వ్యత్యాసం.',
    calorie_name: 'రోజువారీ క్యాలరీలు & డైట్ ప్లానర్',
    calorie_desc: 'BMR రేటు, రోజూ అవసరమైన క్యాలరీలు, బరువు తగ్గే లేదా పెరిగే డైట్ లెక్క.',
    stats_name: 'గణాంకాలు (Statistics - సగటు, మధ్యగతం)',
    stats_desc: 'సగటు (Mean), మధ్యగతం (Median), బహుళకం (Mode), ప్రామాణిక విచలనం (SD).',
    geom_name: '2D వైశాల్యం & 3D ఘనపరిమాణం',
    geom_desc: 'వృత్తం, త్రిభుజం, దీర్ఘచతురస్రం, స్థూపం, గోళం వైశాల్యం మరియు ఘనపరిమాణం.',
    curr_name: 'గ్లోబల్ కరెన్సీ ఎక్స్ఛేంజ్ కన్వర్టర్',
    curr_desc: 'లైవ్ ఫారెక్స్ రేట్లతో USD, SGD, EUR, GBP, AED నుంచి INR మార్పిడి & 2-వే స్వాప్ (ఆఫ్‌లైన్ క్యాష్‌తో).',
    fuel_economy_name: 'వాహన మైలేజ్ & ఇంధన పొదుపు',
    fuel_economy_desc: 'KM/L ⇄ US MPG ⇄ UK MPG ⇄ L/100km మార్పిడి & కిలోమీటరుకు ఖర్చయ్యే పెట్రోల్/డీజిల్ డబ్బులు.',
    meter_vaddi_name: 'డైలీ లోన్ / మీటర్ వడ్డీ (Meter Vaddi)',
    meter_vaddi_desc: 'మార్కెట్ రోజువారీ చిన్న వ్యాపారాల వడ్డీ (ఉదా. ₹1,000 అప్పుకు రోజుకు ₹100 చొప్పున 12 రోజులు) & నిజమైన APR.',
    fertilizer_name: 'ఎరువుల ఎన్‌పీకే (NPK) మోతాదు',
    fertilizer_desc: 'వరి, పత్తి, మిర్చి, మొక్కజొన్నలకు ఎకరానికి/గుంటకు కావాల్సిన యూరియా, డీఏపీ, పొటాష్ బస్తాలు.',
    spray_name: 'పురుగుమందు మోతాదు & స్ప్రే పంపులు',
    spray_desc: '16L/20L వీపున తగిలించే స్ప్రే ట్యాంకుల సంఖ్య, పంపుకు మందు మోతాదు (మి.లీ/గ్రాములు), కావాల్సిన నీరు.',
    mirchi_name: 'పత్తి & మిర్చి మార్కెట్ కాటా తరుగు',
    mirchi_desc: 'వరంగల్/ఖమ్మం యార్డుల పద్ధతి: తేమ శాతం, బస్తా తరుగు, హమాలీ చార్జీలు & రైతు చేతికొచ్చే నికర నగదు.',
    dharani_name: 'ధరణి భూమి కొలతల మార్పిడి (Land Units)',
    dharani_desc: 'గుంటలు, గజాలు, ఎకరాలు, సెంట్లు, అంకణాలు మరియు బిఘాల మధ్య క్షణాల్లో మార్పిడి.',
    livestock_name: 'గొర్రెలు & పశువుల బరువు - మాంసం దిగుబడి',
    livestock_desc: 'జీవాల సజీవ బరువు (Live Weight) నుంచి డ్రెస్సింగ్ మాంసం శాతం & కబేళా/వ్యాపార విలువ.',
    layout_name: 'లేఅవుట్ ప్లాటింగ్ & రోడ్ల మినహాయింపు',
    layout_desc: 'DTCP/HMDA నిబంధనల ప్రకారం 30%-40% రోడ్లు & పార్కుల మినహాయింపు పోను మిగిలే నికర ప్లాట్ల స్థలం.',
    post_office_name: 'పోస్ట్ ఆఫీస్ 5-ఏళ్ళ RD',
    post_office_desc: 'నేషనల్ సేవింగ్స్ 5 ఏళ్ల రికరింగ్ డిపాజిట్ (6.7%) త్రైమాసిక చక్రవడ్డీ లాభం.',
    ssy_name: 'సుకన్య సమృద్ధి యోజన (SSY)',
    ssy_desc: 'కేంద్ర ప్రభుత్వ ఆడపిల్లల పథకం (8.2%) 15 ఏళ్ల పొదుపు & 21 ఏళ్లకు పన్నులేని సంపద.',
    multi_buy_name: 'మల్టీ-బై ఆఫర్ చెక్ (3 for ₹199)',
    multi_buy_desc: 'కాంబో ప్యాక్‌లలో నిజమైన ఆదా ఎంత? సింగిల్ పీస్ ధరతో పోల్చి సరైన కొనుగోలు ఎంచుకోండి.',
    land_partition_name: 'వారసత్వ భూమి వాటాల పంపకం (Joint Land Partition)',
    land_partition_desc: 'అన్నదమ్ములు/వారసుల మధ్య వ్యవసాయ భూమి లేదా ప్లాట్ పంపకం, రోడ్డు ముఖభాగం మరియు ముందు/వెనుక ప్లాట్ల నగదు పరిహారం.',
    agri_loan_name: 'రైతు పంట రుణం - KCC (4% నికర వడ్డీ)',
    agri_loan_desc: 'వరి, పత్తి, మిర్చి ఎకరా స్కేల్ ఆఫ్ ఫైనాన్స్ మరియు సకాలంలో చెల్లింపుపై 3% రాయితీతో 4% వడ్డీ లెక్కింపు.',
    gold_loan_name: 'బంగారం తాకట్టు రుణం (Gold Loan - 75% LTV)',
    gold_loan_desc: 'నగల నికర బరువు, క్యారెట్ నాణ్యత, RBI 75% LTV ప్రకారం గరిష్ట రుణం, నెలవారీ వడ్డీ లేదా బులెట్ రీపేమెంట్.',
    car_loan_name: 'కార్ & బైక్ లోన్ ఆన్-రోడ్ ధర & ఈఎంఐ',
    car_loan_desc: 'ఎక్స్-షోరూమ్ ధర, RTO రోడ్ టాక్స్, ఇన్సూరెన్స్, డౌన్ పేమెంట్ మరియు నెలవారీ ఈఎంఐ లెక్కింపు.',
    gold_exchange_name: 'పాత బంగారం మార్పిడి & కరిగించిన తరుగు',
    gold_exchange_desc: 'రాయి/మైనం తరుగు, కరిగించిన స్వచ్ఛత నష్టం % మరియు నగదు/కొత్త నగ మార్పిడి విలువ.',
    flat_loan_name: 'ఫ్లాట్ వడ్డీ టు నిజమైన APR & పర్సనల్ లోన్',
    flat_loan_desc: 'బ్యాంకులు చెప్పే ఫ్లాట్ వడ్డీని నిజమైన రెడ్యూసింగ్ బ్యాలెన్స్ APR మరియు ఈఎంఐలోకి మార్చండి.',
    mudra_name: 'పీఎం ముద్రా చిన్న వ్యాపార రుణం (PMMY)',
    mudra_desc: 'శిశు (₹50k), కిషోర్ (₹5L), తరుణ్ (₹10L) పూచీకత్తు లేని ముద్రా లోన్ ఈఎంఐ లెక్కింపు.',
    solar_name: 'రూఫ్‌టాప్ సోలార్ & పీఎం సూర్య ఘర్ రాయితీ',
    solar_desc: '1kW-10kW సోలార్ ప్లాంట్ ఉత్పత్తి, ₹78,000 కేంద్ర సబ్సిడీ, కరెంట్ బిల్లు ఆదా & పేబ్యాక్ కాలం.',
    appliances_name: 'గృహోపకరణాల విద్యుత్ యూనిట్ల లెక్క',
    appliances_desc: 'ఏసీ, ఫ్రిజ్, ఫ్యాన్లు, మోటార్ వాడే గంటలు, నెలవారీ యూనిట్లు (kWh) & బిల్లు విశ్లేషణ.'
  }
};
if (typeof window !== 'undefined') window.I18N = I18N;

// ===================================================================
// INITIALIZATION
// ===================================================================
function initApp() {
  if (initApp.__done) return;
  initApp.__done = true;
  initTheme();
  initLanguage();
  initRegionalNavigation();
  initToolNavigation();
  initSearch();
  initHistoryDrawer();
  initPWAAndNetwork();
  initLiveRatesEngine();
  initSoundAndHaptics();
  initFavorites();
  initPushNotifications();
  initDeveloperPublisher();
  initVideoGuideModal();
  if (typeof renderHomeMainCalculator === 'function') renderHomeMainCalculator();

  // Handle manifest shortcuts & deep links (?tool=vaddi, ?tool=news, ?view=farm, etc.)
  try {
    const params = new URLSearchParams(window.location.search || '');
    const toolParam = params.get('tool');
    const viewParam = params.get('view');
    if (toolParam === 'news' || viewParam === 'news') {
      openNewsView();
    } else if (toolParam) {
      const normalized = toolParam.startsWith('tool-') ? toolParam : `tool-${toolParam}`;
      openTool(normalized);
    } else if (viewParam && typeof window.openPlatformSection === 'function') {
      window.openPlatformSection(viewParam);
    }
  } catch (e) {}
}

// ===================================================================
// PWA & NETWORK
// ===================================================================
function initPWAAndNetwork() {
  if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

// ===================================================================
// REAL-TIME LIVE MARKET RATES ENGINE (HYDERABAD GOLD, SILVER, FOREX)
// ===================================================================
function initLiveRatesEngine() {
  const refreshBtn = document.getElementById('btn-refresh-rates');

  // Load cached rates from localStorage if available (never stamp current clock as live)
  try {
    const cached = localStorage.getItem('omni_live_rates');
    if (cached) {
      const data = JSON.parse(cached);
      Object.assign(LIVE_RATES, data);
      if (data.forexStatus === 'live') LIVE_RATES.forexStatus = 'cached';
      if (data.bullionStatus === 'live') LIVE_RATES.bullionStatus = 'cached';
    }
  } catch (e) {}

  LIVE_RATES.isOnline = navigator.onLine;
  if (!LIVE_RATES.isOnline) {
    LIVE_RATES.forexStatus = 'offline';
    if (LIVE_RATES.bullionStatus !== 'unconfigured') LIVE_RATES.bullionStatus = 'offline';
  }

  updateLiveRatesUI();

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => {
      fetchLiveRates(true);
    });
  }

  if (navigator.onLine) {
    fetchLiveRates(false);
  }

  window.addEventListener('online', () => {
    LIVE_RATES.isOnline = true;
    fetchLiveRates(false);
  });

  window.addEventListener('offline', () => {
    LIVE_RATES.isOnline = false;
    LIVE_RATES.forexStatus = 'offline';
    if (LIVE_RATES.bullionStatus === 'live') LIVE_RATES.bullionStatus = 'cached';
    updateLiveRatesUI();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && navigator.onLine) {
      fetchLiveRates(false);
    }
  });

  setInterval(() => {
    if (!document.hidden && navigator.onLine) fetchLiveRates(false);
  }, 5 * 60 * 1000);
  setInterval(() => {
    if (document.hidden) return;
    updateRateFreshness();
    if (navigator.onLine && LIVE_RATES.forexRefreshAt && Date.now() >= LIVE_RATES.forexRefreshAt) {
      fetchLiveRates(false);
    }
  }, 1000);
}

function updateRateFreshness() {
  const usdTime = document.getElementById('cm-usd-time');
  const published = Date.parse(LIVE_RATES.forexUpdatedAt);
  if (!usdTime || !LIVE_RATES.usd_inr || !Number.isFinite(published)) return;
  const isTe = STATE.lang === 'te';
  const date = new Date(published).toLocaleString(isTe ? 'te-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'medium' });
  const remaining = Math.ceil((LIVE_RATES.forexRefreshAt - Date.now()) / 1000);
  const countdown = remaining > 0 && navigator.onLine
    ? ' · ' + (isTe ? 'తదుపరి తనిఖీ' : 'Next check') + ' ' + [
      Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60
    ].map((value) => String(value).padStart(2, '0')).join(':')
    : '';
  const isCached = LIVE_RATES.forexStatus !== 'live';
  const prefix = isCached ? (isTe ? 'సేవ్ చేసిన ధర' : 'Cached rate') : (isTe ? 'ప్రచురణ' : 'Published');
  usdTime.textContent = prefix + ' ' + date + ' IST' + countdown;
}

function updateLiveRatesUI() {
  if (typeof document === 'undefined' || !document) return;
  const usdEl = document.getElementById('ticker-usd');
  const sgdEl = document.getElementById('ticker-sgd');
  const goldEl = document.getElementById('ticker-gold');
  const gold22El = document.getElementById('ticker-gold-22k');
  const silverEl = document.getElementById('ticker-silver');
  const statusDot = document.getElementById('live-dot');
  const statusText = document.getElementById('live-status-text');
  const sourceText = document.getElementById('live-source-text');

  const isForexLive = LIVE_RATES.forexStatus === 'live';
  const isForexCached = ['cached', 'offline'].includes(LIVE_RATES.forexStatus) && Boolean(LIVE_RATES.forexUpdatedAt);
  const isBullionVerified = LIVE_RATES.bullionStatus === 'verified' || LIVE_RATES.bullionStatus === 'live';
  const isBullionCached = LIVE_RATES.bullionStatus === 'cached' && Boolean(LIVE_RATES.gold_24k_10g);
  const isBullionLive = isBullionVerified || isBullionCached;

  if (usdEl) {
    usdEl.textContent = (isForexLive || isForexCached) && LIVE_RATES.usd_inr
      ? `₹${Number(LIVE_RATES.usd_inr).toFixed(2)}`
      : '—';
  }
  if (sgdEl) sgdEl.textContent = LIVE_RATES.sgd_inr ? `₹${Number(LIVE_RATES.sgd_inr).toFixed(2)}` : 'N/A';

  if (isBullionLive && LIVE_RATES.gold_24k_10g) {
    if (goldEl) goldEl.textContent = `₹${Math.round(LIVE_RATES.gold_24k_10g).toLocaleString('en-IN')}`;
    if (gold22El) gold22El.textContent = LIVE_RATES.gold_22k_10g ? `₹${Math.round(LIVE_RATES.gold_22k_10g).toLocaleString('en-IN')}` : 'See IBJA';
    if (silverEl) silverEl.textContent = LIVE_RATES.silver_1kg ? `₹${Math.round(LIVE_RATES.silver_1kg).toLocaleString('en-IN')}` : 'See IBJA';
  } else {
    if (goldEl) goldEl.textContent = '–';
    if (gold22El) gold22El.textContent = '–';
    if (silverEl) silverEl.textContent = '–';
  }

  // Update 4-Card Currency & Market Row (Gold, USD, Mandi, Weather) with "updated X min ago" & cached fallback
  (function syncCurrencyMarketCards() {
    const CACHE_KEY = 'agrocalc_cm_cache_v1';
    let cache = {};
    try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {}; } catch {}
    const fmtAgo = (ts) => {
      if (!ts) return 'saved value';
      const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
      if (mins < 1) return 'updated just now';
      if (mins < 60) return `updated ${mins} min ago`;
      const hrs = Math.round(mins / 60);
      return `updated ${hrs} hr ago`;
    };

    const cmGoldVal = document.getElementById('cm-gold-val');
    const cmGoldTime = document.getElementById('cm-gold-time');
    const cmUsdTime = document.getElementById('cm-usd-time');
    const cmMandiVal = document.getElementById('cm-mandi-val');
    const cmMandiTime = document.getElementById('cm-mandi-time');
    const cmWeatherVal = document.getElementById('cm-weather-val');
    const cmWeatherTime = document.getElementById('cm-weather-time');

    if (cmGoldVal) {
      cmGoldVal.textContent = isBullionLive && LIVE_RATES.gold_24k_10g
        ? `₹${Math.round(LIVE_RATES.gold_24k_10g).toLocaleString('en-IN')}` : '—';
      if (cmGoldTime) cmGoldTime.textContent = isBullionLive
        ? (LIVE_RATES.bullionSource || 'Provider quote') : 'Bullion quote unavailable';
    }

    if (cmUsdTime) {
      cmUsdTime.textContent = isForexCached ? 'Cached exchange rate'
        : isForexLive ? LIVE_RATES.forexSource : 'Exchange rate unavailable';
      updateRateFreshness();
    }

    const showMandi = (quote, cached = false) => {
      if (cmMandiVal) cmMandiVal.textContent = quote ? quote.value : '—';
      if (cmMandiTime) cmMandiTime.textContent = quote
        ? [cached ? 'Cached' : '', quote.market, quote.date].filter(Boolean).join(' • ')
        : 'Market quote unavailable';
    };
    const cachedMandi = cache.mandiQuote?.date && cache.mandiQuote?.value ? cache.mandiQuote : null;
    if (!cmMandiVal?.dataset.ready) {
      showMandi(cachedMandi, true);
      if (cmMandiVal) cmMandiVal.dataset.ready = '1';
    }
    if (cmWeatherVal && !cmWeatherVal.dataset.ready) {
      cmWeatherVal.textContent = '—';
      if (cmWeatherTime) cmWeatherTime.textContent = 'Weather unavailable';
      cmWeatherVal.dataset.ready = '1';
    }
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {}

    if (LIVE_RATES.isOnline && Date.now() >= (LIVE_RATES.marketCardsRefreshAt || 0) && typeof fetch === 'function') {
      LIVE_RATES.marketCardsRefreshAt = Date.now() + 15 * 60 * 1000;
      let weatherCity = 'Hyderabad';
      let savedWeatherTemp = null;
      let savedWeatherTs = null;
      try {
        const wCache = JSON.parse(localStorage.getItem('agrocalc_weather_cache_v4') || 'null');
        if (wCache?.location?.name && Date.now() - wCache.storedAt < 45 * 60 * 1000) weatherCity = wCache.location.name;
        if (Number.isFinite(wCache?.current?.tempC) && Date.now() - wCache.storedAt < 45 * 60 * 1000) {
          savedWeatherTemp = `${Math.round(Number(wCache.current.tempC))}°C`;
          savedWeatherTs = wCache.lastUpdated ? new Date(wCache.lastUpdated).getTime() : null;
        }
      } catch {}

      const showWeatherFallback = () => {
        if (!cmWeatherVal) return;
        if (savedWeatherTemp) {
          cmWeatherVal.textContent = savedWeatherTemp;
          if (cmWeatherTime) cmWeatherTime.textContent = `${weatherCity} • Cached • ${fmtAgo(savedWeatherTs)}`;
        } else {
          cmWeatherVal.textContent = 'Weather unavailable';
          cmWeatherVal.style.fontSize = '0.88rem';
          if (cmWeatherTime) cmWeatherTime.textContent = weatherCity;
        }
      };

      fetch(`/api/weather?q=${encodeURIComponent(weatherCity)}`, { signal: AbortSignal.timeout(6500) }).then((r) => r.ok ? r.json() : null).then((w) => {
        const temp = w?.current?.tempC ?? w?.current?.temperature_2m ?? w?.current?.temperature;
        if (w?.ok && temp !== undefined && temp !== null) {
          const val = `${Math.round(Number(temp))}°C`;
          const locName = w?.location?.name || weatherCity;
          if (cmWeatherVal) {
            cmWeatherVal.style.fontSize = '';
            cmWeatherVal.textContent = val;
          }
          const observedAt = Date.parse(w.lastUpdated);
          const time = Number.isFinite(observedAt)
            ? new Date(observedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'short', timeStyle: 'medium' }) + ' IST'
            : null;
          if (cmWeatherTime) cmWeatherTime.textContent = [locName, time, w.source].filter(Boolean).join(' • ');
        } else {
          showWeatherFallback();
        }
      }).catch(() => {
        showWeatherFallback();
      });

      fetch('/api/mandi?state=Telangana&limit=5', { signal: AbortSignal.timeout(6000) }).then((r) => r.ok ? r.json() : null).then((m) => {
        showMandi(cachedMandi, true);
        if (!m?.ok || m.status !== 'live' || !Array.isArray(m.records)) return;
        const top = m.records.find((record) => Number.isFinite(Number(record.modalPrice))
          && Number(record.modalPrice) > 0 && record.market && record.arrivalDate && record.commodity);
        if (!top) return;
        const quote = {
          value: `₹${Number(top.modalPrice).toLocaleString('en-IN')}/q`,
          market: `${top.commodity}, ${top.market}`,
          date: top.arrivalDate
        };
        showMandi(quote);
        try {
          const c = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') || {};
          c.mandiQuote = quote;
          localStorage.setItem(CACHE_KEY, JSON.stringify(c));
        } catch {}
      }).catch(() => {});
    }
  })();

  // Update in-tool Gold Tracker banner elements if currently open
  const hyd24kEl = document.getElementById('hyd-rate-24k');
  const hyd22kEl = document.getElementById('hyd-rate-22k');
  const hyd18kEl = document.getElementById('hyd-rate-18k');
  const hydSilverEl = document.getElementById('hyd-rate-silver');
  const hydUpdEl = document.getElementById('hyd-rate-updated');

  const hyd24kSub = document.getElementById('hyd-sub-24k');
  const hyd22kSub = document.getElementById('hyd-sub-22k');
  const hyd18kSub = document.getElementById('hyd-sub-18k');
  const hydSilverSub = document.getElementById('hyd-sub-silver');

  if (hyd24kEl) hyd24kEl.textContent = `₹${Math.round(LIVE_RATES.gold_24k_10g / 10).toLocaleString('en-IN')}`;
  if (hyd22kEl) hyd22kEl.textContent = `₹${Math.round(LIVE_RATES.gold_22k_10g / 10).toLocaleString('en-IN')}`;
  if (hyd18kEl) hyd18kEl.textContent = `₹${Math.round(LIVE_RATES.gold_18k_10g / 10).toLocaleString('en-IN')}`;
  if (hydSilverEl) hydSilverEl.textContent = `₹${Math.round(LIVE_RATES.silver_1kg / 1000).toLocaleString('en-IN')}`;

  if (hyd24kSub) hyd24kSub.textContent = `₹${Math.round(LIVE_RATES.gold_24k_10g).toLocaleString('en-IN')} / 10gm (${isBullionVerified ? 'IBJA' : isBullionCached ? 'Cached' : 'Manual'})`;
  if (hyd22kSub) hyd22kSub.textContent = `₹${Math.round(LIVE_RATES.gold_22k_10g).toLocaleString('en-IN')} / 10gm (${isBullionVerified ? 'IBJA' : isBullionCached ? 'Cached' : 'Manual'})`;
  if (hyd18kSub) hyd18kSub.textContent = `₹${Math.round(LIVE_RATES.gold_18k_10g).toLocaleString('en-IN')} / 10gm (${isBullionVerified ? 'IBJA' : isBullionCached ? 'Cached' : 'Manual'})`;
  if (hydSilverSub) hydSilverSub.textContent = `₹${Math.round(LIVE_RATES.silver_1kg).toLocaleString('en-IN')} / 1 KG (${isBullionVerified ? 'IBJA' : isBullionCached ? 'Cached' : 'Manual'})`;

  if (hydUpdEl) hydUpdEl.textContent = isBullionLive ? (LIVE_RATES.bullionSource || 'Provider quote') : 'Manual / reference quote';

  const gdPurEl = document.getElementById('gd-pur');
  const gdRateEl = document.getElementById('gd-r');
  if (gdPurEl && isBullionLive && LIVE_RATES.gold_24k_10g) {
    const r24 = Math.round(LIVE_RATES.gold_24k_10g);
    const r22 = Math.round(LIVE_RATES.gold_22k_10g || r24 * 0.916);
    const r18 = Math.round(LIVE_RATES.gold_18k_10g || r24 * 0.75);
    const r14 = Math.round(r24 * 0.585);
    const optMap = {
      '22': `22 Karat (916 KDM - ₹${Math.round(r22 / 10).toLocaleString('en-IN')}/g)`,
      '24': `24 Karat (999 Pure - ₹${Math.round(r24 / 10).toLocaleString('en-IN')}/g)`,
      '18': `18 Karat (750 - ₹${Math.round(r18 / 10).toLocaleString('en-IN')}/g)`,
      '14': `14 Karat (585 - ₹${Math.round(r14 / 10).toLocaleString('en-IN')}/g)`
    };
    Array.from(gdPurEl.options).forEach((opt) => {
      if (optMap[opt.value]) opt.textContent = optMap[opt.value];
    });
    const p22 = document.getElementById('pill-r-22k');
    const p24 = document.getElementById('pill-r-24k');
    const p18 = document.getElementById('pill-r-18k');
    if (p22) p22.textContent = `22K (₹${r22.toLocaleString('en-IN')})`;
    if (p24) p24.textContent = `24K (₹${r24.toLocaleString('en-IN')})`;
    if (p18) p18.textContent = `18K (₹${r18.toLocaleString('en-IN')})`;
    if (gdRateEl && gdRateEl.dataset.userEdited !== '1') {
      const sel = gdPurEl.value;
      gdRateEl.value = sel === '24' ? r24 : sel === '18' ? r18 : sel === '14' ? r14 : r22;
      gdRateEl.dispatchEvent(new Event('input', { bubbles: true }));
    }
  }

  const crUpdEl = document.getElementById('cr-upd');
  if (crUpdEl) crUpdEl.textContent = LIVE_RATES.lastUpdated || 'Cached / Offline';
  const crRunBtn = document.getElementById('btn-run-cr');
  if (crRunBtn && typeof crRunBtn.click === 'function') crRunBtn.click();

  if (statusDot && statusText) {
    const isTe = STATE.lang === 'te';
    const timeStr = LIVE_RATES.lastUpdated || (isTe ? 'నమోదు కాలేదు' : 'Not yet synced');
    const blLabel = isBullionVerified
      ? (isTe ? 'IBJA ధృవీకరించబడింది' : 'IBJA Verified')
      : isBullionCached
        ? (isTe ? 'క్యాష్ (చివరి రేటు)' : 'Cached Last Verified')
        : (isTe ? 'IBJA కీ పెండింగ్' : 'IBJA Pending');
    if (!LIVE_RATES.isOnline) {
      statusDot.textContent = '🟠';
      statusText.textContent = isTe
        ? `ఆఫ్‌లైన్ క్యాష్ (చివరి అప్‌డేట్: ${timeStr}) • ${blLabel}`
        : `Offline Cached Rates (Last Updated: ${timeStr}) • ${blLabel}`;
      statusText.style.color = '#d97706';
    } else if (isForexLive || isForexCached) {
      const fxTag = isForexLive
        ? (isTe ? 'ఫారెక్స్ లైవ్' : 'Forex Live')
        : (isTe ? 'ఫారెక్స్ క్యాష్ (Last Updated)' : 'Forex Cached (Last Updated');
      statusDot.textContent = isForexLive ? '🟢' : '🟠';
      statusText.textContent = isTe
        ? `${fxTag}: ${timeStr}) • బంగారం: ${blLabel}`
        : `${fxTag}: ${timeStr}${isForexLive ? '' : ')'} • Bullion: ${blLabel}`;
      statusText.style.color = isForexLive ? 'var(--primary, #15803d)' : '#d97706';
    } else if (LIVE_RATES.forexStatus === 'error') {
      statusDot.textContent = LIVE_RATES.lastUpdated ? '🟠' : '🔴';
      statusText.textContent = LIVE_RATES.lastUpdated
        ? (isTe ? `క్యాష్ రేట్లు (చివరి అప్‌డేట్: ${timeStr})` : `Cached Rates (Last Updated: ${timeStr})`)
        : (isTe ? 'లైవ్ API విఫలమైంది (రేట్లు అందుబాటులో లేవు)' : 'Live API Unavailable');
      statusText.style.color = LIVE_RATES.lastUpdated ? '#d97706' : '#dc2626';
    } else {
      statusDot.textContent = '🟡';
      statusText.textContent = isTe ? `రేట్లు తనిఖీ చేస్తోంది...` : `Checking live rates...`;
      statusText.style.color = 'var(--text-sub)';
    }
  }
  if (sourceText) {
    const fxSrc = LIVE_RATES.forexSource || 'Pending';
    const blSrc = LIVE_RATES.bullionSource || 'IBJA Verified (use local quote in Gold tool)';
    sourceText.textContent = `Sources: Forex (${fxSrc}) | Bullion (${blSrc})`;
  }
}

async function fetchWithTimeoutAndRetry(url, timeoutMs = 6000, retries = 1) {
  let lastErr = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
    try {
      const res = await fetch(url, { cache: 'no-cache', signal: controller?.signal });
      if (timer) clearTimeout(timer);
      return res;
    } catch (e) {
      if (timer) clearTimeout(timer);
      lastErr = e;
    }
  }
  throw lastErr || new Error('Fetch timeout');
}

async function fetchLiveRates(manual = false) {
  if (typeof document === 'undefined' || !document) return;
  if (fetchLiveRates.pending) return fetchLiveRates.pending;
  const pending = refreshLiveRates(manual);
  fetchLiveRates.pending = pending;
  try { await pending; }
  finally { fetchLiveRates.pending = null; }
}

async function refreshLiveRates(manual) {
  const refreshBtn = document.getElementById('btn-refresh-rates');
  const inToolRefreshBtn = document.getElementById('btn-hyd-refresh');
  const refreshMsg = document.getElementById('hyd-refresh-msg');

  if (refreshBtn) refreshBtn.classList.add('loading');
  if (inToolRefreshBtn) inToolRefreshBtn.classList.add('loading');

  let updated = false;

  try {
    // Query bullion status and IBJA independently of the browser-owned FX feed.
    const [ratesOutcome, ibjaOutcome] = await Promise.allSettled([
      fetchWithTimeoutAndRetry('/api/rates', 6000, 1),
      window.AgroBullion?.fetchLatestBullion() ||
        fetchWithTimeoutAndRetry('/api/bullion/latest', 6000, 1).then((response) => response.json())
    ]);

    if (ratesOutcome.status === 'fulfilled' && ratesOutcome.value.ok) {
      const payload = await ratesOutcome.value.json();
      if (payload && payload.bullion && payload.bullion.status === 'live') {
        LIVE_RATES.gold_24k_10g = payload.bullion.gold_24k_10g;
        LIVE_RATES.gold_22k_10g = payload.bullion.gold_22k_10g;
        LIVE_RATES.gold_18k_10g = payload.bullion.gold_18k_10g;
        LIVE_RATES.silver_1kg = payload.bullion.silver_1kg;
        LIVE_RATES.bullionSource = payload.bullion.source || 'Metals API';
        LIVE_RATES.bullionStatus = 'live';
      }
    }

    // Prefer official verified IBJA feed when present in Postgres
    if (ibjaOutcome.status === 'fulfilled') {
      const ibja = ibjaOutcome.value;
      if (ibja && ibja.ok && Array.isArray(ibja.rates) && ibja.rates.length > 0) {
        const findR = (m, p) => ibja.rates.find((r) => r.metal === m && r.purity === p && r.session === ibja.activeSession && r.verified) ||
          ibja.rates.find((r) => r.metal === m && r.purity === p && r.verified);
        const g999 = findR('gold', '999');
        const g916 = findR('gold', '916');
        const g750 = findR('gold', '750');
        const s999 = findR('silver', '999');
        if (g999) LIVE_RATES.gold_24k_10g = g999.rate;
        if (g916) LIVE_RATES.gold_22k_10g = g916.rate;
        if (g750) LIVE_RATES.gold_18k_10g = g750.rate;
        if (s999) LIVE_RATES.silver_1kg = s999.rate;
        LIVE_RATES.bullionStatus = ibja.status === 'verified' ? 'verified' : 'cached';
        LIVE_RATES.bullionSource = `${ibja.source || 'IBJA Official'} (${ibja.activeSession || ''} ${ibja.rateDate || ''})`;
      } else if (ibja && LIVE_RATES.bullionStatus !== 'live') {
        LIVE_RATES.bullionStatus = ibja.status || 'unconfigured';
        LIVE_RATES.bullionSource = ibja.message || 'IBJA API credentials pending';
      }
    }

    // Fetch the FX dataset directly, without redistributing it from an AgroCalc endpoint.
    if (Date.now() >= (LIVE_RATES.forexRefreshAt || 0)) {
      // Back off after a failed request even when the page is checking the clock every second.
      LIVE_RATES.forexRefreshAt = Date.now() + 5 * 60 * 1000;
      const res = await fetchWithTimeoutAndRetry('https://open.er-api.com/v6/latest/USD', 6000, 0);
      if (res.ok) {
        const data = await res.json();
        if (Number.isFinite(data?.rates?.INR) && data.rates.INR > 0) {
          if (!LIVE_RATES.rates) LIVE_RATES.rates = {};
          Object.assign(LIVE_RATES.rates, data.rates);
          LIVE_RATES.forexRates = { ...data.rates };
          const published = new Date(Number(data.time_last_update_unix) * 1000);
          LIVE_RATES.forexUpdatedAt = Number.isFinite(published.getTime()) ? published.toISOString() : null;
          LIVE_RATES.usd_inr = data.rates.INR;
          if (data.rates.SGD) LIVE_RATES.sgd_inr = data.rates.INR / data.rates.SGD;
          if (data.rates.EUR) LIVE_RATES.eur_inr = data.rates.INR / data.rates.EUR;
          if (data.rates.GBP) LIVE_RATES.gbp_inr = data.rates.INR / data.rates.GBP;
          if (data.rates.AED) LIVE_RATES.aed_inr = data.rates.INR / data.rates.AED;
          if (data.rates.SAR) LIVE_RATES.sar_inr = data.rates.INR / data.rates.SAR;
          if (data.rates.KWD) LIVE_RATES.kwd_inr = data.rates.INR / data.rates.KWD;
          if (data.rates.QAR) LIVE_RATES.qar_inr = data.rates.INR / data.rates.QAR;
          if (data.rates.CAD) LIVE_RATES.cad_inr = data.rates.INR / data.rates.CAD;
          if (data.rates.AUD) LIVE_RATES.aud_inr = data.rates.INR / data.rates.AUD;
          if (data.rates.MYR) LIVE_RATES.myr_inr = data.rates.INR / data.rates.MYR;
          if (data.rates.JPY) LIVE_RATES.jpy_inr = data.rates.INR / data.rates.JPY;
          const nextRefresh = Number(data.time_next_update_unix) * 1000;
          LIVE_RATES.forexRefreshAt = Number.isFinite(nextRefresh) && nextRefresh > Date.now()
            ? nextRefresh : Date.now() + 60 * 60 * 1000;
          LIVE_RATES.forexSource = 'open.er-api.com';
          LIVE_RATES.forexStatus = 'live';
          LIVE_RATES.lastUpdated = LIVE_RATES.forexUpdatedAt
            ? published.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', timeZoneName: 'short' }) : null;
          updated = true;
        }
      } else if (res.status === 429) {
        const retryAfter = res.headers.get('Retry-After');
        const retryAt = /^\d+$/.test(retryAfter || '') ? Date.now() + Number(retryAfter) * 1000 : Date.parse(retryAfter);
        LIVE_RATES.forexRefreshAt = Math.max(Date.now() + 20 * 60 * 1000, retryAt || 0);
      }
    } else if (LIVE_RATES.forexRates && LIVE_RATES.forexUpdatedAt) {
      LIVE_RATES.forexStatus = 'cached';
      updated = true;
    }

    LIVE_RATES.isLive = LIVE_RATES.forexStatus === 'live';

    if (updated) {
      localStorage.setItem('omni_live_rates', JSON.stringify({
        usd_inr: LIVE_RATES.usd_inr,
        sgd_inr: LIVE_RATES.sgd_inr,
        eur_inr: LIVE_RATES.eur_inr,
        gbp_inr: LIVE_RATES.gbp_inr,
        aed_inr: LIVE_RATES.aed_inr,
        sar_inr: LIVE_RATES.sar_inr,
        kwd_inr: LIVE_RATES.kwd_inr,
        qar_inr: LIVE_RATES.qar_inr,
        cad_inr: LIVE_RATES.cad_inr,
        aud_inr: LIVE_RATES.aud_inr,
        myr_inr: LIVE_RATES.myr_inr,
        jpy_inr: LIVE_RATES.jpy_inr,
        rates: LIVE_RATES.rates,
        forexRates: LIVE_RATES.forexRates,
        forexUpdatedAt: LIVE_RATES.forexUpdatedAt,
        forexRefreshAt: LIVE_RATES.forexRefreshAt,
        forexSource: LIVE_RATES.forexSource,
        forexStatus: LIVE_RATES.forexStatus,
        bullionSource: LIVE_RATES.bullionSource,
        bullionStatus: LIVE_RATES.bullionStatus,
        gold_24k_10g: LIVE_RATES.gold_24k_10g,
        gold_22k_10g: LIVE_RATES.gold_22k_10g,
        gold_18k_10g: LIVE_RATES.gold_18k_10g,
        silver_1kg: LIVE_RATES.silver_1kg,
        lastUpdated: LIVE_RATES.lastUpdated,
        isLive: LIVE_RATES.isLive
      }));
      if (refreshMsg) {
        refreshMsg.style.display = 'block';
        setTimeout(() => { refreshMsg.style.display = 'none'; }, 3000);
      }
    } else {
      LIVE_RATES.forexStatus = navigator.onLine ? (LIVE_RATES.lastUpdated ? 'cached' : 'error') : 'offline';
      LIVE_RATES.isLive = false;
      if (manual) showToast(STATE.lang === 'te' ? '⚠️ లైవ్ రేట్లు పొందలేకపోయాము. చివరి క్యాష్ రేట్లు చూపబడుతున్నాయి.' : '⚠️ Live rates unreachable. Showing last cached rates.');
    }
  } catch (err) {
    LIVE_RATES.forexStatus = navigator.onLine ? (LIVE_RATES.lastUpdated ? 'cached' : 'error') : 'offline';
    LIVE_RATES.isLive = false;
    if (manual) showToast(STATE.lang === 'te' ? '⚠️ లైవ్ రేట్లు పొందలేకపోయాము. చివరి క్యాష్ రేట్లు చూపబడుతున్నాయి.' : '⚠️ Live rates unreachable. Showing last cached rates.');
  } finally {
    if (refreshBtn) refreshBtn.classList.remove('loading');
    if (inToolRefreshBtn) inToolRefreshBtn.classList.remove('loading');
    updateLiveRatesUI();
  }
}

// ===================================================================
// MODERN THEME & APPEARANCE ENGINE (7 Curated Palettes + Dark/Light)
// ===================================================================
const COLOR_THEMES = [
  { id: 'emerald', name: 'Emerald Luxe', desc: 'Fintech Jade & Mint', dot: '#10b981', gradient: 'linear-gradient(135deg, #059669, #10b981)' },
  { id: 'sapphire', name: 'Deep Sapphire', desc: 'Ocean Blue SaaS', dot: '#2563eb', gradient: 'linear-gradient(135deg, #1d4ed8, #38bdf8)' },
  { id: 'amethyst', name: 'Royal Amethyst', desc: 'Linear Purple Velvet', dot: '#8b5cf6', gradient: 'linear-gradient(135deg, #7c3aed, #ec4899)' },
  { id: 'neon', name: 'Cyber Neon', desc: 'Dark Synthwave / Cyan', dot: '#06b6d4', gradient: 'linear-gradient(135deg, #06b6d4, #a855f7)' },
  { id: 'gold', name: 'Golden Luxury', desc: 'Bullion Amber & Gold', dot: '#f59e0b', gradient: 'linear-gradient(135deg, #d97706, #fbbf24)' },
  { id: 'ruby', name: 'Crimson Ruby', desc: 'Coral & Vibrant Rose', dot: '#f43f5e', gradient: 'linear-gradient(135deg, #e11d48, #fb7185)' },
  { id: 'titanium', name: 'Titanium Clean', desc: 'Monochrome Minimalist', dot: '#64748b', gradient: 'linear-gradient(135deg, #334155, #94a3b8)' }
];

function initTheme() {
  const toggleBtn = document.getElementById('theme-toggle');
  const paletteBtn = document.getElementById('palette-toggle-btn');
  const popover = document.getElementById('theme-palette-popover');
  const closeBtn = document.getElementById('theme-popover-close');
  const swatchesGrid = document.getElementById('theme-swatches-grid');
  const btnModeLight = document.getElementById('btn-mode-light');
  const btnModeDark = document.getElementById('btn-mode-dark');
  const icon = toggleBtn ? toggleBtn.querySelector('.theme-icon') : null;

  function renderThemeSwatches() {
    if (!swatchesGrid) return;
    swatchesGrid.innerHTML = COLOR_THEMES.map(t => {
      const isActive = STATE.colorTheme === t.id;
      return `
        <div class="theme-swatch-item ${isActive ? 'active' : ''}" data-theme-id="${t.id}">
          <div class="theme-swatch-left">
            <span class="theme-swatch-circle" style="background: ${t.gradient};"></span>
            <div class="theme-swatch-info">
              <span class="theme-swatch-name">${t.name}</span>
              <span class="theme-swatch-desc">${t.desc}</span>
            </div>
          </div>
          <span class="theme-swatch-check">✓</span>
        </div>
      `;
    }).join('');

    swatchesGrid.querySelectorAll('.theme-swatch-item').forEach(item => {
      item.addEventListener('click', () => {
        const tid = item.getAttribute('data-theme-id');
        if (tid) {
          applyTheme(STATE.theme, tid);
        }
      });
    });
  }

  function applyTheme(mode, colorTheme) {
    STATE.theme = mode || STATE.theme || 'light';
    STATE.colorTheme = colorTheme || STATE.colorTheme || 'emerald';

    if (document.body) {
      document.body.classList.remove('light-theme', 'dark-theme');
      document.body.classList.add(STATE.theme + '-theme');
      document.body.setAttribute('data-color-theme', STATE.colorTheme);
    }
    if (document.documentElement) {
      document.documentElement.setAttribute('data-theme', STATE.theme);
      document.documentElement.setAttribute('data-color-theme', STATE.colorTheme);
    }

    const headerThemeBtn = document.getElementById('header-theme-btn');
    const isDarkLike = STATE.theme === 'dark' || STATE.theme === 'amoled';
    if (icon) {
      icon.dataset.svgIcon = isDarkLike ? 'sun' : 'moon';
      icon.innerHTML = window.AgroIcons?.render(icon.dataset.svgIcon, { size: 18 }) || (isDarkLike ? '☀️' : '🌙');
    }
    if (headerThemeBtn) {
      const sunSvg = window.AgroIcons?.getSvg ? window.AgroIcons.getSvg(isDarkLike ? 'sun' : 'moon') : '';
      headerThemeBtn.innerHTML = sunSvg || `<span>${isDarkLike ? '☀️' : '🌙'}</span>`;
      headerThemeBtn.title = isDarkLike ? 'Switch to Light Mode' : 'Switch to Dark Mode';
    }

    if (btnModeLight && btnModeDark) {
      if (STATE.theme === 'dark') {
        btnModeDark.classList.add('active');
        btnModeLight.classList.remove('active');
      } else {
        btnModeLight.classList.add('active');
        btnModeDark.classList.remove('active');
      }
    }

    localStorage.setItem('omni_theme', STATE.theme);
    localStorage.setItem('omni_color_theme', STATE.colorTheme);

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      const metaColors = {
        emerald: STATE.theme === 'dark' ? '#064e3b' : '#059669',
        sapphire: STATE.theme === 'dark' ? '#0f172a' : '#1d4ed8',
        amethyst: STATE.theme === 'dark' ? '#2e1065' : '#6d28d9',
        neon: STATE.theme === 'dark' ? '#083344' : '#0891b2',
        gold: STATE.theme === 'dark' ? '#451a03' : '#b45309',
        ruby: STATE.theme === 'dark' ? '#4c0519' : '#be123c',
        titanium: STATE.theme === 'dark' ? '#090d16' : '#1e293b'
      };
      metaTheme.setAttribute('content', metaColors[STATE.colorTheme] || '#059669');
    }

    renderThemeSwatches();
  }

  // Initial apply
  applyTheme(STATE.theme, STATE.colorTheme);

  // 1. Quick Light/Dark toggle buttons (#theme-toggle & #header-theme-btn)
  [toggleBtn, document.getElementById('header-theme-btn')].forEach((btn) => {
    if (btn) {
      btn.addEventListener('click', () => {
        const isDarkLike = STATE.theme === 'dark' || STATE.theme === 'amoled';
        applyTheme(isDarkLike ? 'light' : 'dark', STATE.colorTheme);
      });
    }
  });

  // 2. Palette popover open/toggle
  if (paletteBtn && popover) {
    paletteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const isOpen = popover.style.display === 'block';
      popover.style.display = isOpen ? 'none' : 'block';
      if (!isOpen) renderThemeSwatches();
    });
  }

  // 3. Close popover button
  if (closeBtn && popover) {
    closeBtn.addEventListener('click', () => {
      popover.style.display = 'none';
    });
  }

  // 4. Light / Dark mode buttons inside popover
  if (btnModeLight) {
    btnModeLight.addEventListener('click', () => {
      applyTheme('light', STATE.colorTheme);
    });
  }
  if (btnModeDark) {
    btnModeDark.addEventListener('click', () => {
      applyTheme('dark', STATE.colorTheme);
    });
  }

  // 5. Click outside to dismiss popover
  document.addEventListener('click', (e) => {
    if (popover && popover.style.display === 'block') {
      if (!popover.contains(e.target) && !paletteBtn.contains(e.target)) {
        popover.style.display = 'none';
      }
    }
  });

  // 6. Escape key to dismiss popover
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && popover && popover.style.display === 'block') {
      popover.style.display = 'none';
    }
  });
}

// ===================================================================
// LANGUAGE SWITCHER
// ===================================================================
function initLanguage() {
  const langBtn = document.getElementById('lang-toggle-btn');
  const langBtnText = document.getElementById('lang-btn-text');
  window.applyLang = applyLang;

  function applyLang(lang) {
    STATE.lang = lang;
    localStorage.setItem('omni_lang', lang);
    document.documentElement.lang = lang === 'te' ? 'te' : 'en';
    const t = I18N[lang];

    langBtnText.textContent = t.langBtn;
    const searchEl = document.getElementById('tool-search');
    if (searchEl) {
      searchEl.placeholder = lang === 'te'
        ? 'లెక్కలు వెతకండి'
        : 'Search calculators';
    }
    document.getElementById('txt-app-sub').textContent = t.appSub;
    document.getElementById('txt-banner-title').textContent = t.bannerTitle;
    document.getElementById('txt-banner-sub').textContent = t.bannerSub;
    document.getElementById('txt-popular-label').textContent = t.popularLabel;
    document.getElementById('txt-back-home').textContent = t.backHome;
    document.getElementById('txt-history-title').textContent = t.historyTitle;
    if (typeof renderHomeMainCalculator === 'function') renderHomeMainCalculator();
    if (window.AgroShell?.renderRecentTools) window.AgroShell.renderRecentTools();

    document.querySelectorAll('[data-en][data-te]').forEach((el) => {
      el.textContent = lang === 'te' ? el.getAttribute('data-te') : el.getAttribute('data-en');
    });

    const navHome = document.getElementById('lbl-nav-home');
    const navTools = document.getElementById('lbl-nav-tools');
    const navRates = document.getElementById('lbl-nav-rates');
    const navFarm = document.getElementById('lbl-nav-farm');
    const navMore = document.getElementById('lbl-nav-more');
    if (navHome) navHome.textContent = lang === 'te' ? 'హోమ్' : 'Home';
    if (navTools) navTools.textContent = lang === 'te' ? 'టూల్స్' : 'Calculators';
    if (navRates) navRates.textContent = lang === 'te' ? 'రేట్లు' : 'Rates';
    if (navFarm) navFarm.textContent = lang === 'te' ? 'నా పొలం' : 'My Farm';
    if (navMore) navMore.textContent = lang === 'te' ? 'మరిన్ని' : 'More';

    const btnBackNews = document.getElementById('btn-back-news-home');
    if (btnBackNews) {
      const span = btnBackNews.querySelector('span:last-child');
      if (span) span.textContent = lang === 'te' ? 'హోమ్‌కి తిరిగి వెళ్ళండి' : 'Back to Home';
    }

    // Apply translations to all data-i18n elements
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.dataset.i18n;
      if (t[key]) el.textContent = t[key];
    });

    // Re-render currently opened tool if any (preserving entered input values)
    if (STATE.currentTool) {
      const _snap = {};
      document.querySelectorAll('#tool-view-content input[id], #tool-view-content select[id], #tool-view-content textarea[id]').forEach((el) => {
        _snap[el.id] = (el.type === 'checkbox' || el.type === 'radio') ? el.checked : el.value;
      });
      openTool(STATE.currentTool);
      Object.entries(_snap).forEach(([id, val]) => {
        const el = document.getElementById(id);
        if (!el) return;
        if (el.type === 'checkbox' || el.type === 'radio') el.checked = Boolean(val);
        else el.value = val;
        el.dispatchEvent(new Event('input', { bubbles: true }));
        el.dispatchEvent(new Event('change', { bubbles: true }));
      });
    }
    // Re-render Farmers News Hub immediately in selected language
    if (typeof renderFarmersNewsHub === 'function') {
      renderFarmersNewsHub();
    }
    if (typeof updateFavoritesShelf === 'function') {
      updateFavoritesShelf();
    }
  }

  langBtn.addEventListener('click', () => {
    (window.applyLang || applyLang)(STATE.lang === 'en' ? 'te' : 'en');
  });

  applyLang(STATE.lang);
}

// ===================================================================
// REGIONAL TABS (TELANGANA, INDIA, INTERNATIONAL, NEWS)
// ===================================================================
function initRegionalNavigation() {
  const pills = document.querySelectorAll('#region-nav .region-pill');
  const categories = document.querySelectorAll('.dashboard-category');

  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      if (pill.dataset.region === 'news') {
        openNewsView();
        return;
      }

      // If returning from news or tool view, restore dashboard
      const newsView = document.getElementById('view-farmers-news');
      const toolView = document.getElementById('view-tool-detail');
      const homeView = document.getElementById('view-dashboard');

      if (newsView) { newsView.classList.remove('view-active'); newsView.classList.add('view-hidden'); }
      if (toolView) { toolView.classList.remove('view-active'); toolView.classList.add('view-hidden'); }
      if (homeView) { homeView.classList.remove('view-hidden'); homeView.classList.add('view-active'); }

      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      STATE.currentRegion = pill.dataset.region;

      categories.forEach(cat => {
        const group = cat.dataset.regionGroup;
        if (STATE.currentRegion === 'all' || STATE.currentRegion === group) {
          cat.style.display = 'block';
        } else {
          cat.style.display = 'none';
        }
      });
    });
  });
}

// ===================================================================
// TOOL & NEWS NAVIGATION (DASHBOARD <-> TOOL VIEW <-> NEWS HUB)
// ===================================================================
function initToolNavigation() {
  const homeView = document.getElementById('view-dashboard');
  const toolView = document.getElementById('view-tool-detail');
  const newsView = document.getElementById('view-farmers-news');
  const backBtn = document.getElementById('btn-back-home');
  const backNewsBtn = document.getElementById('btn-back-news-home');
  const brandBtn = document.getElementById('brand-home-btn');

  function goHome() {
    STATE.currentTool = null;
    const platView = document.getElementById('view-platform');
    if (toolView) { toolView.classList.remove('view-active'); toolView.classList.add('view-hidden'); }
    if (newsView) { newsView.classList.remove('view-active'); newsView.classList.add('view-hidden'); }
    if (platView) { platView.classList.remove('view-active'); platView.classList.add('view-hidden'); }
    if (homeView) { homeView.classList.remove('view-hidden'); homeView.classList.add('view-active'); }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'smooth' });

    document.querySelectorAll('.bottom-nav .nav-item').forEach(i => i.classList.remove('active'));
    const homeNav = document.querySelector('.bottom-nav [data-nav="home"]');
    if (homeNav) homeNav.classList.add('active');
    window.AgroShell?.setActiveNav(homeView?.classList.contains('is-directory-mode') ? 'all-tools' : 'home');

    // Restore region pill
    document.querySelectorAll('#region-nav .region-pill').forEach(p => {
      p.classList.toggle('active', p.dataset.region === (STATE.currentRegion || 'all') && p.dataset.region !== 'news');
    });
  }

  if (backBtn) backBtn.addEventListener('click', goHome);
  if (backNewsBtn) backNewsBtn.addEventListener('click', goHome);
  if (brandBtn) brandBtn.addEventListener('click', goHome);

  // Global event delegation: catches clicks on cards, chips, buttons, icons, or text with 100% reliability
  document.addEventListener('click', (e) => {
    const newsOpener = e.target.closest('[data-open-view="news"]');
    if (newsOpener) {
      e.preventDefault();
      openNewsView();
      return;
    }

    const opener = e.target.closest('[data-open]');
    if (opener) {
      const toolId = opener.getAttribute('data-open');
      if (toolId) {
        e.preventDefault();
        openTool(toolId);
      }
    }
  });

  // Mobile Bottom Navigation
  document.querySelectorAll('.bottom-nav .nav-item').forEach(item => {
    item.addEventListener('click', () => {
      const target = item.dataset.nav;

      if (target === 'home') {
        brandBtn?.click();
      } else if (target === 'tools') {
        goHome();
        if (window.AgroShell?.openCategoryView) window.AgroShell.openCategoryView('all');
      } else if (target === 'farm-manager') {
        if (window.openPlatformSection) window.openPlatformSection('farm-manager');
      } else if (target === 'more') {
        window.AgroShell?.toggleSettings(item);
      } else if (target === 'news') openNewsView();
      else if (target === 'calc') openTool('tool-calc');
      else if (target === 'vaddi') openTool('tool-vaddi');
      else if (target === 'fertilizer' || target === 'paddy') openTool('tool-fertilizer');
      else if (target === 'gold') openTool('tool-gold');
    });
  });
}

function openNewsView() {
  STATE.currentTool = null;
  const homeView = document.getElementById('view-dashboard');
  const toolView = document.getElementById('view-tool-detail');
  const newsView = document.getElementById('view-farmers-news');
  const platView = document.getElementById('view-platform');

  if (homeView) { homeView.classList.remove('view-active'); homeView.classList.add('view-hidden'); }
  if (toolView) { toolView.classList.remove('view-active'); toolView.classList.add('view-hidden'); }
  if (platView) { platView.classList.remove('view-active'); platView.classList.add('view-hidden'); }
  if (newsView) { newsView.classList.remove('view-hidden'); newsView.classList.add('view-active'); }
  if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'smooth' });

  // Update regional pill active state
  document.querySelectorAll('#region-nav .region-pill').forEach(p => p.classList.remove('active'));
  const newsPill = document.getElementById('pill-news');
  if (newsPill) newsPill.classList.add('active');

  // Update bottom nav
  document.querySelectorAll('.bottom-nav .nav-item').forEach(i => i.classList.remove('active'));
  const bottomNews = document.querySelector('.bottom-nav [data-nav="news"]');
  if (bottomNews) bottomNews.classList.add('active');
  window.AgroShell?.setActiveNav('news');

  renderFarmersNewsHub();
}

function openTool(toolId) {
  STATE.currentTool = toolId;
  window.AgroShell?.setActiveNav(toolId === 'tool-calc' ? 'calc' : 'all-tools');
  const platform = document.getElementById('view-platform');
  if (platform) { platform.classList.remove('view-active'); platform.classList.add('view-hidden'); }
  const homeView = document.getElementById('view-dashboard');
  const toolView = document.getElementById('view-tool-detail');
  const newsView = document.getElementById('view-farmers-news');
  const contentArea = document.getElementById('tool-view-content');
  const catBadge = document.getElementById('tool-view-category-badge');

  if (homeView) { homeView.classList.remove('view-active'); homeView.classList.add('view-hidden'); }
  if (newsView) { newsView.classList.remove('view-active'); newsView.classList.add('view-hidden'); }
  if (toolView) { toolView.classList.remove('view-hidden'); toolView.classList.add('view-active'); }
  if (typeof window.scrollTo === 'function') window.scrollTo({ top: 0, behavior: 'instant' });

  try {
    renderToolContent(toolId, contentArea, catBadge);

    // Auto-focus first editable input field so keyboard typing works immediately
    setTimeout(() => {
      if (STATE.currentTool !== toolId) return;
      if (toolId === 'tool-calc') {
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
      } else if (contentArea && !window.matchMedia?.('(pointer: coarse), (max-width: 767px)').matches) {
        const firstInput = contentArea.querySelector('input:not([type="hidden"]):not([readonly]):not([disabled]), select, textarea');
        if (firstInput) {
          firstInput.focus({ preventScroll: true });
          if (typeof firstInput.select === 'function') firstInput.select();
        }
      }
    }, 60);
  } catch (err) {
    console.error('Error rendering tool', toolId, err);
    contentArea.innerHTML = `<div class="tool-detail-card"><p style="color:var(--danger); font-weight:700;">Could not load calculator (${toolId}): ${err.message}</p></div>`;
  }
}

// ===================================================================
// SEARCH
// ===================================================================
function initSearch() {
  const searchInput = document.getElementById('tool-search');
  const clearBtn = document.getElementById('clear-search');
  const cards = document.querySelectorAll('.tool-card');
  const catSections = document.querySelectorAll('.dashboard-category');

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.toLowerCase().trim();
    clearBtn.style.display = q ? 'block' : 'none';
    const noResEl = document.getElementById('search-no-results');

    if (q) {
      STATE.currentTool = null;
      ['view-tool-detail', 'view-farmers-news', 'view-platform'].forEach((vid) => {
        const el = document.getElementById(vid);
        if (el) { el.classList.remove('view-active'); el.classList.add('view-hidden'); }
      });
      const hv = document.getElementById('view-dashboard');
      if (hv) { hv.classList.remove('view-hidden'); hv.classList.add('view-active'); }
    }

    let matchCount = 0;
    document.querySelectorAll('#view-dashboard .dashboard-category:not(#favorites-section):not(#recent-section) .tool-card[data-open]').forEach(card => {
      const text = window.AgroCore?.getCardSearchBlob
        ? window.AgroCore.getCardSearchBlob(card)
        : (card.innerText || card.textContent || '').toLowerCase();
      if (!q || (window.AgroCore?.matchesSearch ? window.AgroCore.matchesSearch(text, q) : text.includes(q))) {
        card.style.display = 'flex';
        if (q) card.classList.remove('is-cat-collapsed');
        matchCount++;
      } else {
        card.style.display = 'none';
      }
    });

    if (!q && typeof window.AgroCore?.initSectionCollapse === 'function') {
      window.AgroCore.initSectionCollapse();
    }

    catSections.forEach(sec => {
      if (sec.id === 'favorites-section' || sec.id === 'recent-section') {
        if (q) sec.style.display = 'none';
        return;
      }
      const visibleCards = Array.from(sec.querySelectorAll('.tool-card')).filter(c => c.style.display !== 'none');
      if (q && visibleCards.length === 0) sec.style.display = 'none';
      else if (q || STATE.currentRegion === 'all' || sec.dataset.regionGroup === STATE.currentRegion) {
        sec.style.display = 'block';
      }
    });
    if (!q) updateFavoritesShelf();

    if (noResEl) {
      if (q && matchCount === 0) {
        const isTe = STATE.lang === 'te';
        noResEl.textContent = isTe
          ? `🔍 "${searchInput.value.trim()}" కోసం కాలిక్యులేటర్లు కనుగొనబడలేదు. 'వడ్డీ', 'ధరణి', 'కాటా', 'బంగారం' లేదా 'EMI' ప్రయత్నించండి.`
          : `🔍 No matching calculators found for "${searchInput.value.trim()}". Try "vaddi", "gajam", "kata", "gold", "drip", or "emi".`;
        noResEl.style.display = 'block';
      } else {
        noResEl.style.display = 'none';
      }
    }
  });

  clearBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchInput.dispatchEvent(new Event('input'));
    searchInput.focus();
  });

  // Use the search field belonging to the current screen.
  document.addEventListener('keydown', (e) => {
    if (STATE.currentTool === 'tool-calc') return; // Do not intercept division '/' in calculator
    const directorySearch = document.querySelector('#view-dashboard.view-active.is-directory-mode #dir-search-input');
    const target = directorySearch || searchInput;
    if ((e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) && document.activeElement !== target) {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
      e.preventDefault();
      target.focus();
      target.select();
    }
  });

  // Global Home Dashboard: typing any number key (0-9) immediately opens the calculator
  document.addEventListener('keydown', (e) => {
    if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
    if (STATE.currentTool) return;

    const homeView = document.getElementById('view-dashboard');
    if (homeView && homeView.classList.contains('view-active')) {
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        openTool('tool-calc');
        setTimeout(() => {
          STATE.calcExpr = e.key;
          STATE.calcResult = '0';
          const exprEl = document.getElementById('calc-expression');
          const resEl = document.getElementById('calc-result');
          if (exprEl) exprEl.textContent = STATE.calcExpr;
          if (resEl) resEl.textContent = STATE.calcResult;
        }, 60);
      }
    }
  });
}

// ===================================================================
// RENDER TOOL ROUTER
// ===================================================================
function renderToolContent(toolId, container, catBadge) {
  const isTe = STATE.lang === 'te';

  switch (toolId) {
    // TELANGANA
    case 'tool-vaddi':
      catBadge.textContent = isTe ? 'తెలంగాణ స్థానిక' : 'Telangana Local';
      renderVaddiTool(container, isTe);
      break;
    case 'tool-meter-vaddi':
      catBadge.textContent = isTe ? 'తెలంగాణ మైక్రో-వడ్డీ' : 'Daily Meter Vaddi';
      renderMeterVaddiTool(container, isTe);
      break;
    case 'tool-fertilizer':
      catBadge.textContent = isTe ? 'ఎరువుల NPK మోతాదు' : 'Crop Fertilizer NPK';
      renderFertilizerTool(container, isTe);
      break;
    case 'tool-spray':
      catBadge.textContent = isTe ? 'పురుగుమందు & స్ప్రే పంపులు' : 'Pesticide & Spray Pump';
      renderSprayTool(container, isTe);
      break;
    case 'tool-paddy':
      catBadge.textContent = isTe ? 'తెలంగాణ వ్యవసాయం' : 'Telangana Agri';
      renderPaddyTool(container, isTe);
      break;
    case 'tool-kata':
      catBadge.textContent = isTe ? 'ధాన్యం కాటా & హమాలీ' : 'Grain Kata & Hamali';
      renderKataTool(container, isTe);
      break;
    case 'tool-mirchi':
      catBadge.textContent = isTe ? 'తెలంగాణ మిర్చి' : 'Mirchi Kaata';
      renderMirchiTool(container, isTe);
      break;
    case 'tool-cotton':
      catBadge.textContent = isTe ? 'తెలంగాణ పత్తి' : 'Cotton Kaata';
      renderCottonTool(container, isTe);
      break;
    case 'tool-dharani':
      catBadge.textContent = isTe ? 'ధరణి భూమి కొలతలు' : 'Dharani Land Units';
      renderDharaniTool(container, isTe);
      break;
    case 'tool-tractor':
      catBadge.textContent = isTe ? 'యంత్రాలు & అద్దె' : 'Agri Machinery';
      renderTractorTool(container, isTe);
      break;
    case 'tool-livestock':
      catBadge.textContent = isTe ? 'జీవాల సంత & మాంసం' : 'Livestock & Meat';
      renderLivestockTool(container, isTe);
      break;
    case 'tool-plot':
      catBadge.textContent = isTe ? 'ధరణి & ప్లాట్లు' : 'Dharani & Plots';
      renderPlotTool(container, isTe);
      break;
    case 'tool-layout':
      catBadge.textContent = isTe ? 'రియల్ ఎస్టేట్ లేఅవుట్' : 'Layout Plotting';
      renderLayoutTool(container, isTe);
      break;
    case 'tool-survey':
      catBadge.textContent = isTe ? 'భూమి కొలతలు' : 'Land Survey';
      renderSurveyTool(container, isTe);
      break;
    case 'tool-dairy':
      catBadge.textContent = isTe ? 'డైరీ బిల్లు' : 'Dairy Bill';
      renderDairyTool(container, isTe);
      break;
    case 'tool-leveling':
      catBadge.textContent = isTe ? 'భూమి లెవలింగ్' : 'Land Leveling';
      renderLevelingTool(container, isTe);
      break;
    case 'tool-borewell':
      catBadge.textContent = isTe ? 'బోర్‌వెల్ ఖర్చు' : 'Borewell Cost';
      renderBorewellTool(container, isTe);
      break;
    case 'tool-drip':
      catBadge.textContent = isTe ? 'బిందు సేద్యం సబ్సిడీ' : 'TSMIP Drip Subsidy';
      renderDripTool(container, isTe);
      break;
    case 'tool-house-tax':
      catBadge.textContent = isTe ? 'గ్రామ పంచాయతీ పన్ను' : 'Gram Panchayat Tax';
      renderHouseTaxTool(container, isTe);
      break;
    case 'tool-cattle-feed':
      catBadge.textContent = isTe ? 'పాడి పశువుల దాణా' : 'Cattle Feed & Profit';
      renderCattleFeedTool(container, isTe);
      break;
    case 'tool-land-partition':
      catBadge.textContent = isTe ? 'వారసత్వ భూమి వాటాలు' : 'Joint Land Partition';
      renderLandPartitionTool(container, isTe);
      break;
    case 'tool-agri-loan':
      catBadge.textContent = isTe ? 'రైతు పంట రుణం (KCC)' : 'KCC Crop Loan';
      renderAgriLoanTool(container, isTe);
      break;

    // INDIA
    case 'tool-gold':
      catBadge.textContent = isTe ? 'బంగారం కొనుగోలు' : 'Gold Jewellery Bill';
      renderGoldTool(container, isTe);
      break;
    case 'tool-gold-exchange':
      catBadge.textContent = isTe ? 'పాత బంగారం మార్పిడి' : 'Old Gold Exchange';
      renderGoldExchangeTool(container, isTe);
      break;
    case 'tool-gold-chit':
      catBadge.textContent = isTe ? 'బంగారం చీటీ' : 'Gold Chit';
      renderGoldChitTool(container, isTe);
      break;
    case 'tool-gold-loan':
      catBadge.textContent = isTe ? 'బంగారం తాకట్టు రుణం' : 'Gold Loan (75% LTV)';
      renderGoldLoanTool(container, isTe);
      break;
    case 'tool-chit':
      catBadge.textContent = isTe ? 'చీటీ పాట' : 'Chit Fund';
      renderChitTool(container, isTe);
      break;
    case 'tool-gst':
      catBadge.textContent = isTe ? 'జీఎస్టీ టాక్స్' : 'GST & Tax';
      renderGstTool(container, isTe);
      break;
    case 'tool-loan':
      catBadge.textContent = isTe ? 'హోమ్ లోన్ ఈఎంఐ' : 'Home Loan & Prepayment';
      renderLoanTool(container, isTe);
      break;
    case 'tool-flat-loan':
      catBadge.textContent = isTe ? 'ఫ్లాట్ vs APR లోన్' : 'Flat vs Reducing APR';
      renderFlatLoanTool(container, isTe);
      break;
    case 'tool-mudra':
      catBadge.textContent = isTe ? 'పీఎం ముద్రా రుణం' : 'PM Mudra Loan (PMMY)';
      renderMudraLoanTool(container, isTe);
      break;
    case 'tool-car-loan':
      catBadge.textContent = isTe ? 'కార్ & బైక్ లోన్' : 'Car & Vehicle Loan';
      renderCarLoanTool(container, isTe);
      break;
    case 'tool-salary':
      catBadge.textContent = isTe ? 'నెల జీతం' : 'Salary In-Hand';
      renderSalaryTool(container, isTe);
      break;
    case 'tool-house':
      catBadge.textContent = isTe ? 'ఇంటి నిర్మాణం' : 'Construction';
      renderHouseTool(container, isTe);
      break;
    case 'tool-concrete':
      catBadge.textContent = isTe ? 'కాంక్రీట్ మిక్స్' : 'Concrete Mix';
      renderConcreteTool(container, isTe);
      break;
    case 'tool-power':
      catBadge.textContent = isTe ? 'కరెంట్ బిల్లు' : 'Electricity Bill';
      renderPowerTool(container, isTe);
      break;
    case 'tool-solar':
      catBadge.textContent = isTe ? 'రూఫ్‌టాప్ సోలార్ నెట్-మీటరింగ్' : 'Rooftop Solar & Subsidy';
      renderSolarTool(container, isTe);
      break;
    case 'tool-appliances':
      catBadge.textContent = isTe ? 'గృహోపకరణాల యూనిట్లు' : 'Home Appliances Audit';
      renderAppliancesTool(container, isTe);
      break;
    case 'tool-water':
      catBadge.textContent = isTe ? 'నీళ్ల ట్యాంక్ & పంప్' : 'Tank Capacity & Pump';
      renderVolumeTool(container, isTe, 'tank');
      break;
    case 'tool-price-compare':
      catBadge.textContent = isTe ? 'ధరల పోలిక' : 'Price Comparison';
      if (window.AgroPriceCompare?.render) window.AgroPriceCompare.render(container, isTe);
      break;
    case 'tool-words':
      catBadge.textContent = isTe ? 'అంకెలు' : 'Number to Words';
      renderWordsTool(container, isTe);
      break;
    case 'tool-tiles':
      catBadge.textContent = isTe ? 'టైల్స్ ఫ్లోరింగ్' : 'Floor Tiles & Skirting';
      renderTilesTool(container, isTe);
      break;
    case 'tool-paint':
      catBadge.textContent = isTe ? 'గోడల రంగులు & పుట్టీ' : 'Wall Paint & Putty';
      renderPaintTool(container, isTe);
      break;
    case 'tool-fencing':
      catBadge.textContent = isTe ? 'సరిహద్దు గోడ' : 'Boundary Fencing';
      renderFencingTool(container, isTe);
      break;
    case 'tool-water-bill':
      catBadge.textContent = isTe ? 'మున్సిపల్ వాటర్ బిల్లు' : 'Water Bill';
      renderWaterBillTool(container, isTe);
      break;
    case 'tool-grocery':
      catBadge.textContent = isTe ? 'కిరాణా బిల్లు' : 'Grocery Bill';
      renderGroceryTool(container, isTe);
      break;
    case 'tool-fd':
      catBadge.textContent = isTe ? 'బ్యాంక్ ఫిక్స్‌డ్ డిపాజిట్' : 'Bank Fixed Deposit';
      renderFdTool(container, isTe);
      break;
    case 'tool-bank-rd':
      catBadge.textContent = isTe ? 'బ్యాంక్ రికరింగ్ డిపాజిట్' : 'Bank Recurring Deposit';
      renderBankRdTool(container, isTe);
      break;
    case 'tool-post-office':
      catBadge.textContent = isTe ? 'పోస్ట్ ఆఫీస్ 5-ఏళ్ళ RD' : 'Post Office 5-Year RD';
      renderPostOfficeTool(container, isTe);
      break;
    case 'tool-ssy':
      catBadge.textContent = isTe ? 'సుకన్య సమృద్ధి యోజన' : 'Sukanya Samriddhi (SSY)';
      renderSsyTool(container, isTe);
      break;
    case 'tool-multi-buy':
      catBadge.textContent = isTe ? 'షాపింగ్ ఆఫర్లు' : 'Multi-Buy Deals';
      renderMultiBuyTool(container, isTe);
      break;

    // INTERNATIONAL
    case 'tool-calc':
      catBadge.textContent = isTe ? 'కాలిక్యులేటర్' : 'Calculator';
      renderCalcTool(container, isTe);
      break;
    case 'tool-sip':
      catBadge.textContent = isTe ? 'మ్యూచువల్ ఫండ్' : 'SIP Wealth';
      renderSipTool(container, isTe);
      break;
    case 'tool-margin':
      catBadge.textContent = isTe ? 'లాభం & మార్జిన్' : 'Profit & Margin';
      renderMarginTool(container, isTe);
      break;
    case 'tool-percentage':
      catBadge.textContent = isTe ? 'శాతం' : 'Percentage';
      renderPercentageTool(container, isTe);
      break;
    case 'tool-converter':
      catBadge.textContent = isTe ? 'కొలతల మార్పిడి' : 'Unit Converter';
      renderConverterTool(container, isTe);
      break;
    case 'tool-fuel':
      catBadge.textContent = isTe ? 'ప్రయాణం' : 'Trip Fuel';
      renderFuelTool(container, isTe);
      break;
    case 'tool-restaurant':
      catBadge.textContent = isTe ? 'హోటల్ బిల్లు' : 'Dining Bill';
      renderRestaurantTool(container, isTe);
      break;
    case 'tool-speed':
      catBadge.textContent = isTe ? 'వేగం & పేస్' : 'Speed & Pace';
      renderSpeedTool(container, isTe);
      break;
    case 'tool-storage':
      catBadge.textContent = isTe ? 'డిజిటల్ డేటా & స్టోరేజ్' : 'Digital Storage & Data';
      renderStorageTool(container, isTe);
      break;
    case 'tool-temp':
      catBadge.textContent = isTe ? 'ఉష్ణోగ్రత మార్పిడి' : 'Temperature Converter';
      renderTempTool(container, isTe);
      break;
    case 'tool-volume':
      catBadge.textContent = isTe ? 'ద్రవ పరిమాణం & వాల్యూమ్' : 'Liquid & Volume';
      renderVolumeTool(container, isTe);
      break;
    case 'tool-weight':
      catBadge.textContent = isTe ? 'బరువు & ద్రవ్యరాశి' : 'Weight & Mass';
      renderWeightTool(container, isTe);
      break;
    case 'tool-time-diff':
      catBadge.textContent = isTe ? 'సమయ వ్యత్యాసం' : 'Time Difference';
      renderTimeDiffTool(container, isTe);
      break;
    case 'tool-date-calc':
      catBadge.textContent = isTe ? 'తేదీల వ్యవధి & వయస్సు' : 'Date Duration & Age';
      renderDateCalcTool(container, isTe);
      break;
    case 'tool-work':
      catBadge.textContent = isTe ? 'ఓవర్‌టైమ్ కూలీ' : 'Work Wages';
      renderWorkTool(container, isTe);
      break;
    case 'tool-bmi':
    case 'tool-health':
      catBadge.textContent = isTe ? 'బాడీ మాస్ ఇండెక్స్' : 'BMI & Ideal Weight';
      renderHealthTool(container, isTe);
      break;
    case 'tool-calorie':
      catBadge.textContent = isTe ? 'రోజువారీ క్యాలరీలు & డైట్' : 'Daily Calories & TDEE';
      renderCalorieTool(container, isTe);
      break;
    case 'tool-stats':
      catBadge.textContent = isTe ? 'గణాంకాలు (Stats)' : 'Statistics';
      renderStatsTool(container, isTe);
      break;
    case 'tool-geom':
      catBadge.textContent = isTe ? 'జామితీయ కొలతలు' : 'Geometry (2D/3D)';
      renderGeomTool(container, isTe);
      break;
    case 'tool-currency':
      catBadge.textContent = isTe ? 'గ్లోబల్ కరెన్సీ ఎక్స్ఛేంజ్' : 'Global Currency Forex';
      renderCurrencyTool(container, isTe);
      break;
    case 'tool-fuel-economy':
      catBadge.textContent = isTe ? 'వాహన మైలేజ్ & ఇంధనం' : 'Vehicle Mileage & Economy';
      renderFuelEconomyTool(container, isTe);
      break;
    default:
      catBadge.textContent = 'Calculator';
      renderCalcTool(container, isTe);
      break;
  }
}

// ===================================================================
// TOOL IMPLEMENTATIONS
// ===================================================================

// 1. VILLAGE MONTHLY INTEREST (VADDI)
function renderVaddiTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card vaddi-workspace">
      <div class="tool-detail-header">
        <h3>${isTe ? 'గ్రామీణ నెలవారీ వడ్డీ' : 'Village Monthly Interest (Vaddi)'}</h3>
        <p>${isTe ? 'రూపాయి, రూపాయిన్నర, రెండు రూపాయలు (₹1, ₹1.50, ₹2, ₹3, ₹5) నెలవారీ వడ్డీ క్యాలెండర్ తేదీలు లేదా నెలలు/రోజులతో లెక్కించండి.' : 'Indian monthly interest (₹1, ₹1.50, ₹2, ₹3, ₹5 per ₹100/month) with date-to-date and months/days calculation.'}</p>
      </div>

      <div class="form-grid-2 vaddi-primary-fields">
        <div class="form-group">
          <label for="v-p">${isTe ? 'అసలు మొత్తం (₹)' : 'Principal amount (₹)'}</label>
          <input type="number" id="v-p" class="form-control" value="50000">
          <div class="preset-row">
            <button type="button" class="preset-pill" id="v-amt-50k" data-vaddi-value="50000">₹ 50,000</button>
            <button type="button" class="preset-pill" id="v-amt-1l" data-vaddi-value="100000">₹ 1,00,000</button>
          </div>
        </div>
        <div class="form-group">
          <label for="v-r">${isTe ? '₹100కు నెల వడ్డీ (₹)' : 'Monthly interest per ₹100 (₹)'}</label>
          <input type="number" step="0.25" id="v-r" class="form-control" value="2">
          <div class="preset-row">
            <button type="button" class="preset-pill" id="v-rate-100" data-vaddi-value="1">₹ 1.00</button>
            <button type="button" class="preset-pill" id="v-rate-150" data-vaddi-value="1.5">₹ 1.50</button>
            <button type="button" class="preset-pill" id="v-rate-200" data-vaddi-value="2">₹ 2.00</button>
            <button type="button" class="preset-pill" id="v-rate-300" data-vaddi-value="3">₹ 3.00</button>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'లెక్కింపు విధానం (CALCULATION MODE):' : 'CALCULATION MODE'}</label>
          <select id="v-mode" class="select-control">
            <option value="calendar" selected>${isTe ? 'తేదీల ప్రకారం' : 'From start and end dates'}</option>
            <option value="direct">${isTe ? 'నెలలు మరియు రోజులు' : 'Enter months and days'}</option>
          </select>
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'వడ్డీ రకం (INTEREST TYPE):' : 'INTEREST TYPE'}</label>
          <select id="v-int-type" class="select-control">
            <option value="simple" selected>${isTe ? 'సాధారణ వడ్డీ (Simple Vaddi)' : 'Simple Interest (Saadha Vaddi)'}</option>
            <option value="compound">${isTe ? 'చక్రవడ్డీ - వార్షికం (Annual Chakravaddi)' : 'Annual Compound (Chakravaddi)'}</option>
          </select>
        </div>
      </div>

      <!-- Calendar Date Mode -->
      <div id="v-sec-calendar" class="form-grid-2">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'అప్పు తీసుకున్న తేదీ (LOAN TAKEN DATE):' : 'LOAN TAKEN DATE'}</label>
          <input type="date" id="v-start" class="form-control" value="${(() => { const d = new Date(); d.setMonth(d.getMonth() - 6); return d.toISOString().slice(0, 10); })()}">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'చెల్లింపు తేదీ (SETTLEMENT DATE):' : 'SETTLEMENT DATE'}</label>
          <input type="date" id="v-end" class="form-control" value="${new Date().toISOString().slice(0, 10)}">
        </div>
      </div>

      <!-- Direct Months Mode -->
      <div id="v-sec-direct" class="form-grid-2" style="display:none;">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'నెలలు (MONTHS IF DIRECT MODE):' : 'MONTHS (IF DIRECT MODE)'}</label>
          <input type="number" id="v-m-direct" class="form-control" value="12">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'అదనపు రోజులు (EXTRA DAYS IF DIRECT MODE):' : 'EXTRA DAYS (IF DIRECT MODE)'}</label>
          <input type="number" id="v-d-direct" class="form-control" value="0">
        </div>
      </div>

      <div id="v-repayment-section" class="surface-subtle">
        <strong>${isTe ? 'మధ్యంతర చెల్లింపులు' : 'Partial repayments'}</strong>
        <p id="v-repay-note">${isTe ? 'తేదీలతో సాధారణ వడ్డీ లెక్కింపులో చెల్లింపులు జోడించవచ్చు.' : 'Payments can be added in simple interest with start and end dates.'}</p>
        <button type="button" class="btn-text-action" id="v-add-repay" aria-describedby="v-repay-note">+ ${isTe ? 'చెల్లింపు జోడించు' : 'Add payment'}</button>
        <div id="v-repay-list"></div>
      </div>
      <div id="v-output"></div>
    </div>
  `;

  function update() {
    const P = parseFloat(document.getElementById('v-p').value) || 0;
    const r = parseFloat(document.getElementById('v-r').value) || 0;
    const mode = document.getElementById('v-mode').value;
    const outCard = document.getElementById('v-output');
    const intType = document.getElementById('v-int-type')?.value || 'simple';
    const canApplyRepayments = mode === 'calendar' && intType === 'simple';
    document.getElementById('v-add-repay').disabled = !canApplyRepayments;
    document.getElementById('v-repay-list').hidden = !canApplyRepayments;
    container.querySelectorAll('[data-vaddi-value]').forEach((button) => {
      const value = button.id.startsWith('v-rate-') ? r : P;
      const selected = Number(button.dataset.vaddiValue) === value;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    outCard.dataset.resultValid = 'false';
    if (!outCard) return;

    if (P < 0 || r < 0) {
      outCard.innerHTML = `<div class="weather-advisory-box" style="border-color:#dc2626; background:#fef2f2; color:#991b1b;">⚠️ ${isTe ? 'అసలు మరియు వడ్డీ రేటు 0 లేదా అంతకంటే ఎక్కువగా ఉండాలి.' : 'Principal amount and interest rate must be 0 or greater.'}</div>`;
      return;
    }

    let months = 0;
    let days = 0;
    let totalDays = 0;

    if (mode === 'calendar') {
      const sVal = document.getElementById('v-start').value;
      const eVal = document.getElementById('v-end').value;
      if (!sVal || !eVal) {
        outCard.innerHTML = `<p class="worksheet-validation" role="status">${isTe ? 'రెండు తేదీలను నమోదు చేయండి.' : 'Enter both the start and settlement dates.'}</p>`;
        return;
      }

      const d1 = new Date(sVal);
      const d2 = new Date(eVal);
      if (isNaN(d1) || isNaN(d2)) return;

      if (d2 < d1) {
        outCard.innerHTML = `<div class="weather-advisory-box" style="border-color:#dc2626; background:#fef2f2; color:#991b1b;">⚠️ ${isTe ? 'చెల్లింపు తేదీ అప్పు తీసుకున్న తేదీ కంటే ముందుగా ఉండకూడదు.' : 'Settlement date cannot be earlier than the loan taken date.'}</div>`;
        return;
      }

      totalDays = Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));

      // Calendar month/day breakdown
      let yDiff = d2.getFullYear() - d1.getFullYear();
      let mDiff = d2.getMonth() - d1.getMonth();
      let dayDiff = d2.getDate() - d1.getDate();

      if (dayDiff < 0) {
        mDiff--;
        // Days in previous month
        const prevMonth = new Date(d2.getFullYear(), d2.getMonth(), 0);
        dayDiff += prevMonth.getDate();
      }
      if (mDiff < 0) {
        yDiff--;
        mDiff += 12;
      }
      months = Math.max(0, (yDiff * 12) + mDiff);
      days = Math.max(0, dayDiff);
    } else {
      months = parseFloat(document.getElementById('v-m-direct').value) || 0;
      days = parseFloat(document.getElementById('v-d-direct').value) || 0;
      if (months < 0 || days < 0) {
        outCard.innerHTML = `<p class="worksheet-validation" role="status">${isTe ? 'నెలలు మరియు రోజులు సున్నా కంటే తక్కువ ఉండకూడదు.' : 'Months and days must be zero or greater.'}</p>`;
        return;
      }
      totalDays = Math.round((months * 30) + days);
    }

    const oneMonthInt = Math.round(P * (r / 100));
    const oneDayInt = Math.round(oneMonthInt / 30);
    const totalMonthsExact = months + (days / 30);
    let totalInterest = 0;
    if (intType === 'compound' && totalMonthsExact > 12) {
      const fullYears = Math.floor(totalMonthsExact / 12);
      const remMonths = totalMonthsExact - (fullYears * 12);
      let bal = P;
      for (let y = 0; y < fullYears; y++) {
        bal = bal * (1 + (r * 12) / 100);
      }
      bal = bal * (1 + (r * remMonths) / 100);
      totalInterest = Math.round(bal - P);
    } else {
      totalInterest = Math.round((months * oneMonthInt) + (days * (oneMonthInt / 30)));
    }

    // Partial Repayment Ledger calculation (if any payments entered)
    const repayRows = Array.from(document.querySelectorAll('#v-repay-list .v-repay-row')).map((row) => ({
      date: row.querySelector('.v-repay-date')?.value || '',
      amt: parseFloat(row.querySelector('.v-repay-amt')?.value) || 0
    })).filter((x) => x.amt > 0);
    let totalRepaid = 0;
    let ledgerHtml = '';
    if (repayRows.length > 0 && canApplyRepayments) {
      const startDt = new Date(document.getElementById('v-start').value);
      const endDt = new Date(document.getElementById('v-end').value);
      repayRows.sort((a, b) => new Date(a.date) - new Date(b.date));
      let curPrincipal = P;
      let prevDt = startDt;
      let accruedInt = 0;
      const steps = [];
      repayRows.forEach((rp) => {
        const rpDt = rp.date ? new Date(rp.date) : endDt;
        const clampedDt = rpDt < prevDt ? prevDt : (rpDt > endDt ? endDt : rpDt);
        const segDays = Math.max(0, Math.round((clampedDt - prevDt) / 86400000));
        const segInt = curPrincipal * (r / 100) * (segDays / 30);
        accruedInt += segInt;
        const paid = rp.amt;
        totalRepaid += paid;
        const intPaid = Math.min(accruedInt, paid);
        accruedInt -= intPaid;
        const prinPaid = Math.max(0, paid - intPaid);
        curPrincipal = Math.max(0, curPrincipal - prinPaid);
        prevDt = clampedDt;
        steps.push({ date: rp.date || 'Payment', paid, intPaid: Math.round(intPaid), prinPaid: Math.round(prinPaid), remPrincipal: Math.round(curPrincipal) });
      });
      const tailDays = Math.max(0, Math.round((endDt - prevDt) / 86400000));
      const tailInt = curPrincipal * (r / 100) * (tailDays / 30);
      totalInterest = Math.round(accruedInt + tailInt + steps.reduce((s, x) => s + x.intPaid, 0));
      const remainingDue = Math.max(0, Math.round(curPrincipal + accruedInt + tailInt));
      ledgerHtml = `
        <div class="surface-subtle" style="padding:10px 12px; margin-bottom:12px;">
          <strong style="font-size:0.84rem;">📒 ${isTe ? 'చెల్లింపుల వారీగా నిల్వ' : 'Partial Repayment Breakdown'}</strong>
          <div style="overflow-x:auto; margin-top:6px;">
            <table class="agro-table">
              <thead><tr><th>Date</th><th>Paid</th><th>To Interest</th><th>To Principal</th><th>Balance Principal</th></tr></thead>
              <tbody>
                ${steps.map((s) => `<tr><td>${s.date}</td><td>₹${s.paid.toLocaleString('en-IN')}</td><td>₹${s.intPaid.toLocaleString('en-IN')}</td><td>₹${s.prinPaid.toLocaleString('en-IN')}</td><td>₹${s.remPrincipal.toLocaleString('en-IN')}</td></tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div style="margin-top:8px; font-weight:700; color:var(--primary);">Remaining Balance Due: ₹ ${remainingDue.toLocaleString('en-IN')} (Paid: ₹ ${totalRepaid.toLocaleString('en-IN')})</div>
        </div>
      `;
    }
    const grandTotal = totalRepaid > 0 && mode === 'calendar'
      ? Math.max(0, P + totalInterest - totalRepaid)
      : (P + totalInterest);
    const paRate = (r * 12).toFixed(1);

    const timePeriodText = `${months} Months, ${days} Days (${totalDays} Total Days)`;

    outCard.dataset.resultValid = 'true';
    outCard.innerHTML = `
      <div class="res-hero-box">
        <div class="output-hero-label">${isTe ? 'చెల్లించాల్సిన మొత్తం' : 'Total payable'}</div>
        <div class="res-hero-main">₹ ${grandTotal.toLocaleString('en-IN')}</div>
        <div class="res-hero-sub">Principal ₹ ${P.toLocaleString('en-IN')} • Total Interest ₹ ${totalInterest.toLocaleString('en-IN')}</div>
      </div>

      <div class="breakdown-table-card">
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Principal Loan Amount</span>
          <span class="breakdown-row-val">₹ ${P.toLocaleString('en-IN')}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Monthly Interest Rate</span>
          <span class="breakdown-row-val">₹ ${r.toFixed(2)} per ₹100/mo (${paRate}% p.a.)</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Time Period</span>
          <span class="breakdown-row-val">${timePeriodText}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">1 Month Interest</span>
          <span class="breakdown-row-val">₹ ${oneMonthInt.toLocaleString('en-IN')}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">1 Day Interest</span>
          <span class="breakdown-row-val">₹ ${oneDayInt.toLocaleString('en-IN')}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Total Interest Payable</span>
          <span class="breakdown-row-val" style="color:var(--primary);">₹ ${totalInterest.toLocaleString('en-IN')}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Grand Total Amount to Pay</span>
          <span class="breakdown-row-val" style="color:#10b981; font-weight:800; font-size:1.05rem;">₹ ${grandTotal.toLocaleString('en-IN')}</span>
        </div>
      </div>
      ${ledgerHtml}

      <div class="tool-action-trio">
        <button class="btn-action-save" id="v-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
        <button class="btn-action-copy" id="v-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
        <button class="btn-action-whatsapp" id="v-btn-whatsapp">💬 WhatsApp</button>
      </div>
    `;

    const summary = `🌾 AgroCalc - Village Monthly Interest (Vaddi) Settlement:\n` +
      `-----------------------------------\n` +
      `Principal: ₹ ${P.toLocaleString('en-IN')}\n` +
      `Monthly Rate: ₹ ${r.toFixed(2)} per ₹100/month (${paRate}% p.a.)\n` +
      `Duration: ${timePeriodText}\n` +
      `1 Month Interest: ₹ ${oneMonthInt.toLocaleString('en-IN')}\n` +
      `1 Day Interest: ₹ ${oneDayInt.toLocaleString('en-IN')}\n` +
      `Total Interest: ₹ ${totalInterest.toLocaleString('en-IN')}\n` +
      `👉 Grand Total Payable: ₹ ${grandTotal.toLocaleString('en-IN')}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('v-btn-save').onclick = () => saveHistory(`Vaddi: ₹${P.toLocaleString('en-IN')} @ ₹${r}`, `₹${grandTotal.toLocaleString('en-IN')} (${months}m ${days}d)`);
    document.getElementById('v-btn-copy').onclick = () => copyText(summary);
    document.getElementById('v-btn-whatsapp').onclick = () => shareWhatsApp(summary);
  }

  // Handle Mode Toggle
  const modeSelect = document.getElementById('v-mode');
  modeSelect.addEventListener('change', () => {
    const isCal = modeSelect.value === 'calendar';
    document.getElementById('v-sec-calendar').style.display = isCal ? 'grid' : 'none';
    document.getElementById('v-sec-direct').style.display = isCal ? 'none' : 'grid';
    update();
  });

  // Handle Presets
  document.getElementById('v-rate-100').onclick = () => { document.getElementById('v-r').value = '1'; update(); };
  document.getElementById('v-rate-150').onclick = () => { document.getElementById('v-r').value = '1.5'; update(); };
  document.getElementById('v-rate-200').onclick = () => { document.getElementById('v-r').value = '2'; update(); };
  document.getElementById('v-rate-300').onclick = () => { document.getElementById('v-r').value = '3'; update(); };
  document.getElementById('v-amt-50k').onclick = () => { document.getElementById('v-p').value = '50000'; update(); };
  document.getElementById('v-amt-1l').onclick = () => { document.getElementById('v-p').value = '100000'; update(); };

  // Partial Repayment Ledger Add Row
  const addRepayBtn = document.getElementById('v-add-repay');
  const repayList = document.getElementById('v-repay-list');
  if (addRepayBtn && repayList) {
    addRepayBtn.addEventListener('click', () => {
      const row = document.createElement('div');
      row.className = 'v-repay-row';
      const defDate = document.getElementById('v-end')?.value || new Date().toISOString().slice(0, 10);
      row.innerHTML = `
        <input type="date" class="form-control v-repay-date" value="${defDate}" aria-label="${isTe ? 'చెల్లింపు తేదీ' : 'Payment date'}">
        <input type="number" class="form-control v-repay-amt" placeholder="₹" min="0" inputmode="decimal" aria-label="${isTe ? 'చెల్లింపు మొత్తం' : 'Payment amount in rupees'}">
        <button type="button" class="btn-text-action v-repay-del" aria-label="${isTe ? 'చెల్లింపు తీసివేయండి' : 'Remove payment'}">✕</button>
      `;
      row.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', update));
      row.querySelector('.v-repay-del')?.addEventListener('click', () => { row.remove(); update(); });
      repayList.appendChild(row);
      row.querySelector('.v-repay-date').focus();
    });
  }

  // Live input listeners
  const allInputs = container.querySelectorAll('input, select');
  allInputs.forEach(el => {
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });

  update();
}

// 2. TELANGANA PADDY & RICE MILL
function bindWorksheetCalculation(container, buttonId, outputId, calculate) {
  const button = container.querySelector('#' + buttonId);
  const output = container.querySelector('#' + outputId);
  const status = container.querySelector('#' + outputId + '-status');
  button.dataset.liveWired = '1';
  function run(save) {
    const error = calculate(save);
    output.style.display = error ? 'none' : 'flex';
    status.textContent = error || '';
    status.hidden = !error;
    output.dataset.resultValid = String(!error);
  }
  button.addEventListener('click', () => run(true));
  container.querySelectorAll('input').forEach((input) => input.addEventListener('input', () => run(false)));
  container.querySelectorAll('select').forEach((select) => select.addEventListener('change', () => run(false)));
  run(false);
}

function renderPaddyTool(container, isTe) {
  const msp = window.AGRO_RATES_CONFIG?.msp;
  const gradeA = msp?.paddyGradeA ?? 2461;
  const common = msp?.paddyCommon ?? 2441;
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🌾 తెలంగాణ వరి & రైస్ మిల్లు లెక్కింపు' : '🌾 Telangana Paddy & Rice Mill Yield'}</h3>
        <p>${isTe ? 'వరి బస్తాలు క్వింటాళ్లలోకి, మద్దతు ధర (MSP), హమాలీ మరియు బియ్యం దిగుబడి.' : 'Bags to quintals, MSP revenue, moisture deductions, and rice mill output.'}</p>
        <p><a href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2260618&amp;lang=2&amp;reg=3">${isTe ? '2026–27 మద్దతు ధరల పట్టిక' : '2026–27 MSP schedule'}</a> · ${isTe ? 'నమోదు చేసిన ధరతో అంచనా.' : 'Estimate using the entered price.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label for="pd-bags">${isTe ? 'మొత్తం వరి బస్తాలు (Bags):' : 'Total Paddy Bags:'}</label>
          <input type="number" id="pd-bags" class="form-control" placeholder="100" value="100">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pd-bags', '50', this)">50 Bags</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pd-bags', '100', this)">100 Bags</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-bags', '200', this)">200 Bags</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-bags', '500', this)">500 Bags</button>
          </div>
        </div>
        <div class="form-group">
          <label for="pd-weight">${isTe ? 'బస్తా బరువు (Bag Weight KG - Custom Edit):' : 'Bag Weight (KG - Editable):'}</label>
          <input type="number" step="0.5" id="pd-weight" class="form-control" value="40" placeholder="40">
          <div class="preset-row">
            <button type="button" class="preset-pill active" onclick="setPreset('pd-weight', '40', this)">40 KG (Govt Procurement)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-weight', '50', this)">50 KG</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-weight', '75', this)">75 KG (Jute Mill Bag)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-weight', '70', this)">70 KG</button>
          </div>
        </div>
        <div class="form-group">
          <label for="pd-rate">${isTe ? 'మద్దతు ధర (MSP ₹ / క్వింటాల్):' : 'MSP Rate (₹ per Quintal):'}</label>
          <input type="number" id="pd-rate" class="form-control" value="${gradeA}">
          <div class="preset-row">
            <button type="button" class="preset-pill active" onclick="setPreset('pd-rate', '${gradeA}', this)">${formatCurrency(gradeA)} (${msp?.season || '2026–27'} ${isTe ? 'గ్రేడ్ A' : 'Grade A'})</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-rate', '${common}', this)">${formatCurrency(common)} (${msp?.season || '2026–27'} ${isTe ? 'సాధారణం' : 'Common'})</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-rate', '2600', this)">₹2,600 (${isTe ? 'సన్న వడ్ల ఉదాహరణ' : 'Fine paddy example'})</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-rate', '2100', this)">₹2,100 (${isTe ? 'మిల్లు ధర ఉదాహరణ' : 'Mill quote example'})</button>
          </div>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label for="pd-tare">${isTe ? 'సంచి బరువు తగ్గింపు (Tare - గ్రాములు):' : 'Gunny Tare (Grams per bag):'}</label>
          <input type="number" id="pd-tare" class="form-control" value="580">
          <div class="preset-row">
            <button type="button" class="preset-pill active" onclick="setPreset('pd-tare', '580', this)">580g (Govt Jute)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-tare', '1000', this)">1000g (Heavy Gunny)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-tare', '100', this)">100g (Plastic)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-tare', '0', this)">0g (None)</button>
          </div>
        </div>
        <div class="form-group">
          <label for="pd-moisture">${isTe ? 'తేమ శాతం తగ్గింపు (Moisture %):' : 'Moisture Deduction (%):'}</label>
          <input type="number" step="0.5" id="pd-moisture" class="form-control" value="0">
          <div class="preset-row">
            <button type="button" class="preset-pill active" onclick="setPreset('pd-moisture', '0', this)">0% (Dry)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-moisture', '2', this)">2%</button>
            <button type="button" class="preset-pill" onclick="setPreset('pd-moisture', '4', this)">4%</button>
          </div>
        </div>
        <div class="form-group">
          <label for="pd-expenses">${isTe ? 'హమాలీ & రవాణా ఖర్చులు (₹):' : 'Hamali & Transport Total (₹):'}</label>
          <input type="number" id="pd-expenses" class="form-control" placeholder="2500" value="2500">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-paddy">
        ${window.AgroIcons?.render('calc', { size: 16 }) || ''} ${isTe ? 'రైతు నికర ఆదాయం లెక్కించు' : 'Calculate Farmer Net Revenue'}
      </button>

      <p id="pd-output-status" class="worksheet-validation" role="status" hidden></p>
      <div class="output-card" id="pd-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'రైతు చేతికి వచ్చే నికర నగదు' : 'Farmer Net Take-Home'}</span>
          <span class="output-hero-val" id="pd-net">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం బరువు' : 'Gross Weight'}</span><span class="breakdown-val" id="pd-gross-kg"></span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'సంచుల బరువు తగ్గింపు' : 'Tare Deduction'}</span><span class="breakdown-val" id="pd-tare-kg"></span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'తేమ తగ్గింపు' : 'Moisture Deduction'}</span><span class="breakdown-val" id="pd-moist-kg"></span></div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నికర బరువు (Quintals)' : 'Net Weight'}</span>
            <span class="breakdown-val" id="pd-qnt">0 Qnt</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం MSP విలువ' : 'Gross MSP Value'}</span>
            <span class="breakdown-val" id="pd-gross">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'రవాణా & హమాలీ ఖర్చు' : 'Deductions'}</span>
            <span class="breakdown-val" id="pd-exp-out">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'బియ్యం దిగుబడి (~67%)' : 'Milled Rice (~67%)'}</span>
            <span class="breakdown-val" id="pd-rice">0 Qnt</span>
          </div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="pd-copy">${window.AgroIcons?.render('copy', { size: 16 }) || ''} ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="pd-share">${window.AgroIcons?.render('share', { size: 16 }) || ''} ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  bindWorksheetCalculation(container, 'btn-run-paddy', 'pd-output', (save) => {
    const bags = document.getElementById('pd-bags').valueAsNumber;
    const bagKg = document.getElementById('pd-weight').valueAsNumber;
    const rate = document.getElementById('pd-rate').valueAsNumber;
    const tareG = document.getElementById('pd-tare').valueAsNumber;
    const moist = document.getElementById('pd-moisture').valueAsNumber;
    const expenses = document.getElementById('pd-expenses').valueAsNumber;
    if (![bags, bagKg, rate, tareG, moist, expenses].every((value) => Number.isFinite(value) && value >= 0) ||
        !Number.isSafeInteger(bags) || moist > 100 || tareG / 1000 > bagKg ||
        !Number.isSafeInteger(Math.round(bags * bagKg / 100 * rate))) {
      return isTe ? 'బస్తాల సంఖ్య, బరువు, తేమ, ధరను తనిఖీ చేయండి.' : 'Check the bag count, weight, moisture and price.';
    }

    const grossKg = bags * bagKg;
    const tareKg = (bags * tareG) / 1000;
    const afterTareKg = Math.max(0, grossKg - tareKg);
    const netKg = afterTareKg * (1 - moist / 100);
    const netQuintals = netKg / 100;

    const grossRevenue = netQuintals * rate;
    const netPayment = Math.max(0, grossRevenue - expenses);
    const riceYield = netQuintals * 0.67;

    document.getElementById('pd-gross-kg').textContent = grossKg.toFixed(2) + ' kg';
    document.getElementById('pd-tare-kg').textContent = tareKg.toFixed(2) + ' kg';
    document.getElementById('pd-moist-kg').textContent = (afterTareKg - netKg).toFixed(2) + ' kg';
    document.getElementById('pd-net').textContent = formatCurrency(netPayment);
    const netWeight = `${netQuintals.toFixed(2)} Qnt (${netKg.toFixed(2)} kg)`;
    document.getElementById('pd-qnt').textContent = netWeight;
    document.getElementById('pd-gross').textContent = formatCurrency(grossRevenue);
    document.getElementById('pd-exp-out').textContent = formatCurrency(expenses);
    document.getElementById('pd-rice').textContent = `${riceYield.toFixed(2)} Qnt`;
    if (save) saveHistory(`Paddy ${bags} bags`, formatCurrency(netPayment));

    const summary = `🌾 AgroCalc - Paddy & Rice Mill Statement:\n` +
      `-----------------------------------\n` +
      `Total Bags: ${bags} (${bagKg} KG bags)\n` +
      `Gross weight: ${grossKg.toFixed(2)} kg | Tare: ${tareKg.toFixed(2)} kg | Moisture cut: ${(afterTareKg - netKg).toFixed(2)} kg\n` +
      `Net Billable Weight: ${netWeight}\n` +
      `MSP Rate: ₹${rate.toLocaleString()} / Quintal\n` +
      `Gross MSP Value: ${formatCurrency(grossRevenue)}\n` +
      `Expenses (Hamali/Transport): -${formatCurrency(expenses)}\n` +
      `👉 Net Farmer Take-Home: ${formatCurrency(netPayment)}\n` +
      `Milled Rice Output (~67%): ${riceYield.toFixed(2)} Quintals\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('pd-copy').onclick = () => copyText(summary);
    document.getElementById('pd-share').onclick = () => shareWhatsApp(summary);
  });
}

// 2b. GRAIN KATA, MOISTURE CUT & HAMALI DEDUCTIONS
function renderKataTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <h3 style="margin:0;">${isTe ? '⚖️ వరి ధాన్యం కాటా, తేమ తగ్గింపు & హమాలీ లెక్కింపు' : '⚖️ Grain Kata, Moisture Cut & Hamali Deductions'}</h3>
          <span class="tool-tag-pill badge-warn" style="padding:4px 10px; border-radius:999px; font-size:0.75rem; font-weight:700;">Agri & Mandi</span>
        </div>
        <p>${isTe ? 'మండీ, ఐకేపీ & మిల్లు కాటా లెక్కలు: గన్నీ బస్తాల తరుగు, 17% కంటే ఎక్కువ తేమ కట్, హమాలీ చార్జీలు, కాటా రుసుము మరియు రైతు నికర చేతికి అందే సొమ్ము.' : 'Official Mandi, PACS & Mill weighbridge statement: tare gunny deduction, excess moisture cut, hamali loading fees, and final net farmer payment.'}</p>
      </div>

      <!-- Quick Presets -->
      <div class="preset-row" style="margin-top:0.75rem;">
        <button type="button" class="preset-pill active" id="kt-p-100">100 Bags (75kg)</button>
        <button type="button" class="preset-pill" id="kt-p-200">200 Bags (75kg)</button>
        <button type="button" class="preset-pill" id="kt-p-bonus">₹2,820 (${isTe ? 'ఉదాహరణ ధర' : 'Example rate'})</button>
        <button type="button" class="preset-pill" id="kt-p-std-mst">17% Moisture (No Cut)</button>
        <button type="button" class="preset-pill" id="kt-p-wet-mst">19% Moisture (2kg Cut)</button>
      </div>

      <div class="form-grid-3" style="margin-top:1rem;">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'మొత్తం బస్తాల సంఖ్య (TOTAL BAGS):' : 'TOTAL BAGS COUNT'}</label>
          <input type="number" id="kt-bags" class="form-control" value="100">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'బస్తా గ్రాస్ బరువు (BAG WEIGHT KG):' : 'BAG GROSS WEIGHT (KG)'}</label>
          <select id="kt-bag-kg" class="select-control">
            <option value="75" selected>75 KG (Standard Jute Gunny Bag)</option>
            <option value="40">40 KG (Govt Procurement Bag)</option>
            <option value="50">50 KG (Fertiliser/Plastic Bag)</option>
            <option value="70">70 KG (Traditional Mill Bag)</option>
          </select>
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ధర / క్వింటాల్ (MSP / RATE ₹/QTL):' : 'RATE PER QUINTAL (₹/QTL)'}</label>
          <input type="number" id="kt-rate" class="form-control" value="2820">
        </div>
      </div>

      <div class="form-grid-3" style="margin-top:0.75rem;">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'గన్నీ బస్తా తరుగు (TARE PER BAG KG):' : 'GUNNY TARE CUT (KG/BAG)'}</label>
          <input type="number" step="0.1" id="kt-tare" class="form-control" value="1.0">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'తేమ శాతం (MOISTURE %):' : 'MOISTURE LEVEL (%)'}</label>
          <input type="number" step="0.5" id="kt-moist" class="form-control" value="17.0">
          <span style="font-size:0.75rem; color:var(--text-muted);">${isTe ? '17% వరకు కట్ ఉండదు. పైబడిన ప్రతి 1%కి 1 కేజీ కట్.' : 'Standard: 17%. Extra 1% cut: 1kg/bag.'}</span>
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'హమాలీ ఖర్చు / బస్తాకి (HAMALI ₹/BAG):' : 'HAMALI FEE (₹ PER BAG)'}</label>
          <input type="number" id="kt-hamali" class="form-control" value="12">
        </div>
      </div>

      <div class="form-grid-2" style="margin-top:0.75rem;">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'వేబ్రిడ్జ్ కాటా రుసుము (KATA FEE ₹):' : 'WEIGHBRIDGE KATA FEE (₹)'}</label>
          <input type="number" id="kt-kata-fee" class="form-control" value="150">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'రవాణా ట్రాక్టర్/లారీ అద్దె (FREIGHT ₹):' : 'TRANSPORT FREIGHT (₹)'}</label>
          <input type="number" id="kt-transport" class="form-control" value="1200">
        </div>
      </div>

      <div id="kt-output" style="margin-top:1.25rem;"></div>
    </div>
  `;

  function update() {
    const bags = parseFloat(document.getElementById('kt-bags').value) || 0;
    const bagKg = parseFloat(document.getElementById('kt-bag-kg').value) || 75;
    const rateQtl = parseFloat(document.getElementById('kt-rate').value) || 0;
    const tarePerBag = parseFloat(document.getElementById('kt-tare').value) || 0;
    const moisture = parseFloat(document.getElementById('kt-moist').value) || 17;
    const hamaliPerBag = parseFloat(document.getElementById('kt-hamali').value) || 0;
    const kataFee = parseFloat(document.getElementById('kt-kata-fee').value) || 0;
    const freight = parseFloat(document.getElementById('kt-transport').value) || 0;

    const outCard = document.getElementById('kt-output');
    if (!outCard) return;

    const grossKg = bags * bagKg;
    const grossQuintals = grossKg / 100;

    const totalTareKg = bags * tarePerBag;
    const excessMoisture = Math.max(0, moisture - 17);
    const moistureCutKg = bags * excessMoisture * 1.0;
    const totalDeductionKg = totalTareKg + moistureCutKg;

    const netKg = Math.max(0, grossKg - totalDeductionKg);
    const netQuintals = netKg / 100;

    const grossCropVal = Math.round(netQuintals * rateQtl);
    const totalHamali = Math.round(bags * hamaliPerBag);
    const totalDeductions = totalHamali + kataFee + freight;
    const netPayable = Math.max(0, grossCropVal - totalDeductions);

    outCard.innerHTML = `
      <div class="res-hero-box">
        <div class="res-hero-main">₹ ${netPayable.toLocaleString('en-IN')}</div>
        <div class="res-hero-sub">${netQuintals.toFixed(2)} Net Quintals (${bags} Bags at ₹ ${rateQtl.toLocaleString('en-IN')}/Qtl)</div>
      </div>

      <div class="breakdown-table-card">
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${isTe ? 'మొత్తం స్థూల బరువు (Gross Weight)' : 'Total Gross Weight'}</span>
          <span class="breakdown-row-val">${grossQuintals.toFixed(2)} Quintals (${grossKg.toLocaleString('en-IN')} KG)</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${isTe ? 'గన్నీ బస్తా తరుగు (Tare Deduction)' : 'Gunny Tare Deduction'}</span>
          <span class="breakdown-row-val" style="color:#ef4444;">-${totalTareKg.toFixed(1)} KG (-${(totalTareKg / 100).toFixed(2)} Qtl)</span>
        </div>
        ${excessMoisture > 0 ? `
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'అదనపు తేమ కట్ (Moisture Cut >17%)' : 'Moisture Cut (>17%)'}</span>
            <span class="breakdown-row-val" style="color:#ef4444;">-${moistureCutKg.toFixed(1)} KG (${excessMoisture.toFixed(1)}% Excess)</span>
          </div>
        ` : ''}
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${isTe ? 'నికర విక్రయ బరువు (Net Billable Weight)' : 'Net Billable Grain Weight'}</span>
          <span class="breakdown-row-val" style="font-weight:800; color:var(--primary);">${netQuintals.toFixed(2)} Quintals (${netKg.toFixed(1)} KG)</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${isTe ? 'మొత్తం పంట విలువ (Gross Grain Value)' : 'Gross Grain Value'}</span>
          <span class="breakdown-row-val">₹ ${grossCropVal.toLocaleString('en-IN')}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${isTe ? 'హమాలీ చార్జీలు (Hamali Charges)' : 'Hamali Labor Charges'}</span>
          <span class="breakdown-row-val" style="color:#ef4444;">-₹ ${totalHamali.toLocaleString('en-IN')} (${bags} bags × ₹${hamaliPerBag})</span>
        </div>
        ${kataFee > 0 ? `
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'వేబ్రిడ్జ్ కాటా రుసుము (Weighbridge Fee)' : 'Weighbridge Kata Fee'}</span>
            <span class="breakdown-row-val" style="color:#ef4444;">-₹ ${kataFee.toLocaleString('en-IN')}</span>
          </div>
        ` : ''}
        ${freight > 0 ? `
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'రవాణా కిరాయి (Transport Freight)' : 'Transport Freight'}</span>
            <span class="breakdown-row-val" style="color:#ef4444;">-₹ ${freight.toLocaleString('en-IN')}</span>
          </div>
        ` : ''}
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${isTe ? 'రైతు చేతికి అందే నికర సొమ్ము (Net Take-Home)' : 'Final Net Farmer Payment'}</span>
          <span class="breakdown-row-val" style="color:#10b981; font-weight:800; font-size:1.15rem;">₹ ${netPayable.toLocaleString('en-IN')}</span>
        </div>
      </div>

      <div class="tool-action-trio">
        <button class="btn-action-save" id="kt-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
        <button class="btn-action-copy" id="kt-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
        <button class="btn-action-whatsapp" id="kt-btn-whatsapp">💬 WhatsApp</button>
      </div>
    `;

    const summary = `⚖️ AgroCalc - Grain Kata & Mandi Settlement:\n` +
      `-----------------------------------\n` +
      `Total Bags: ${bags} (${bagKg} KG bags)\n` +
      `Gross Weight: ${grossQuintals.toFixed(2)} Quintals\n` +
      `Tare Cut: -${totalTareKg.toFixed(1)} KG | Moisture Cut: -${moistureCutKg.toFixed(1)} KG\n` +
      `👉 Net Billable Weight: ${netQuintals.toFixed(2)} Quintals\n` +
      `Rate per Qtl: ₹ ${rateQtl.toLocaleString('en-IN')}\n` +
      `Gross Value: ₹ ${grossCropVal.toLocaleString('en-IN')}\n` +
      `Deductions (Hamali + Kata + Transport): -₹ ${totalDeductions.toLocaleString('en-IN')}\n` +
      `👉 Final Net Farmer Payout: ₹ ${netPayable.toLocaleString('en-IN')}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc Mandi App`;

    document.getElementById('kt-btn-save').onclick = () => saveHistory(`Kata ${bags} bags`, `₹${netPayable.toLocaleString('en-IN')}`);
    document.getElementById('kt-btn-copy').onclick = () => copyText(summary);
    document.getElementById('kt-btn-whatsapp').onclick = () => shareWhatsApp(summary);
  }

  // Presets
  document.getElementById('kt-p-100').onclick = () => { document.getElementById('kt-bags').value = '100'; update(); };
  document.getElementById('kt-p-200').onclick = () => { document.getElementById('kt-bags').value = '200'; update(); };
  document.getElementById('kt-p-bonus').onclick = () => { document.getElementById('kt-rate').value = '2820'; update(); };
  document.getElementById('kt-p-std-mst').onclick = () => { document.getElementById('kt-moist').value = '17.0'; update(); };
  document.getElementById('kt-p-wet-mst').onclick = () => { document.getElementById('kt-moist').value = '19.0'; update(); };

  // Listeners
  ['kt-bags', 'kt-bag-kg', 'kt-rate', 'kt-tare', 'kt-moist', 'kt-hamali', 'kt-kata-fee', 'kt-transport'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', update);
      el.addEventListener('change', update);
    }
  });

  update();
}

// 3. TRACTOR, JCB & HARVESTER RENT (TIME & PRICE)
function renderTractorTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card tractor-workspace">
      <div class="tool-detail-header">
        <h3>${isTe ? 'ట్రాక్టర్, జేసీబీ, హార్వెస్టర్ అద్దె' : 'Tractor, JCB & Harvester Rent'}</h3>
        <p>${isTe ? 'ప్రారంభ సమయం నుండి ముగింపు సమయం వరకు (ఉదా. 02:20 నుండి 04:15), గంట రేటు, బ్రేక్ తగ్గింపులు మరియు డీజిల్ లెక్కించండి.' : 'Calculate tractor, JCB, harvester, and thresher rent from start time (e.g. 2:20) to end time (4:15), hourly rate, break deductions, and diesel.'}</p>
      </div>

      <div class="form-grid-2 tractor-fields">
        <div class="form-group">
          <label for="tr-mach">${isTe ? 'యంత్రం రకం' : 'Machinery type'}</label>
          <select id="tr-mach" class="select-control">
            <option value="TRACTOR ROT" data-rate="1000" selected>${isTe ? 'ట్రాక్టర్ / రోటావేటర్' : 'Tractor / Rotavator'}</option>
            <option value="JCB EXC" data-rate="1400">${isTe ? 'జేసీబీ' : 'JCB Excavator'}</option>
            <option value="HARVESTER" data-rate="2400">${isTe ? 'వరి హార్వెస్టర్' : 'Paddy Harvester'}</option>
            <option value="TROLLEY" data-rate="800">${isTe ? 'ట్రాక్టర్ ట్రాలీ' : 'Tractor Trolley'}</option>
            <option value="CUSTOM">${isTe ? 'ఇతర యంత్రం' : 'Other machinery'}</option>
          </select>
        </div>

        <div class="form-group" id="tr-hourly-charge">
          <label for="tr-rate">${isTe ? 'గంట అద్దె (₹)' : 'Hourly rent (₹)'}</label>
          <input type="number" id="tr-rate" class="form-control" value="1000">
        </div>
      </div>
      <div class="preset-row tractor-preset-row">
        <button type="button" class="preset-pill" id="tr-quick-trac">${isTe ? 'ట్రాక్టర్' : 'Tractor'}</button>
        <button type="button" class="preset-pill" id="tr-quick-jcb">${isTe ? 'జేసీబీ' : 'JCB'}</button>
        <button type="button" class="preset-pill" id="tr-quick-harv">${isTe ? 'హార్వెస్టర్' : 'Harvester'}</button>
        <button type="button" class="preset-pill" id="tr-quick-trol">${isTe ? 'ట్రాలీ' : 'Trolley'}</button>
      </div>

      <div class="form-group">
        <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'అద్దె లెక్కింపు విధానం (RENTAL CALCULATION MODE):' : 'RENTAL CALCULATION MODE'}</label>
        <select id="tr-mode" class="select-control">
          <option value="time" selected>${isTe ? 'ప్రారంభ, ముగింపు సమయాలు' : 'Start and end times'}</option>
          <option value="direct">${isTe ? 'పని చేసిన గంటలు, నిమిషాలు' : 'Worked hours and minutes'}</option>
          <option value="area">${isTe ? 'భూమి విస్తీర్ణం (ఎకరాలు, గుంటలు)' : 'Land area (acres and gunthas)'}</option>
        </select>
      </div>

      <!-- Time Mode Fields -->
      <div id="tr-sec-time" class="form-grid-3">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ప్రారంభ సమయం (START TIME):' : 'START TIME (E.G. 2:20 OR 14:20)'}</label>
          <input type="text" id="tr-start-time" class="form-control" value="02:20" placeholder="02:20">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ముగింపు సమయం (END TIME):' : 'END TIME (E.G. 4:15 OR 16:15)'}</label>
          <input type="text" id="tr-end-time" class="form-control" value="04:15" placeholder="04:15">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'విరామం / నిలిచిపోయిన సమయం (BREAK MINUTES):' : 'BREAK / BREAKDOWN STOPPAGE (MINUTES)'}</label>
          <input type="number" id="tr-break" class="form-control" value="0">
        </div>
      </div>
      <div id="tr-time-presets" class="preset-row tractor-preset-row">
        <button type="button" class="preset-pill" id="tr-quick-sample">${isTe ? 'ఉదాహరణ 02:20–04:15' : 'Example 02:20–04:15'}</button>
        <button type="button" class="preset-pill" id="tr-quick-brk">${isTe ? '15 నిమిషాల విరామం' : '15-minute break'}</button>
      </div>

      <!-- Direct Mode Fields -->
      <div id="tr-sec-direct" class="form-grid-2" style="display:none;">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'నడిచిన గంటలు (WORKED HOURS):' : 'WORKED HOURS (IF DIRECT MODE)'}</label>
          <input type="number" id="tr-h" class="form-control" value="1">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'నడిచిన నిమిషాలు (WORKED MINUTES):' : 'WORKED MINUTES (IF DIRECT MODE)'}</label>
          <input type="number" id="tr-m" class="form-control" value="55">
        </div>
      </div>

      <!-- Land Area Mode Fields -->
      <div id="tr-sec-area" class="form-grid-3" style="display:none;">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ఎకరాలు (ACRES):' : 'ACRES (IF LAND AREA MODE)'}</label>
          <input type="number" id="tr-acres" class="form-control" value="1">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'గుంటలు (GUNTHAS):' : 'GUNTHAS (IF LAND AREA MODE)'}</label>
          <input type="number" id="tr-gunthas" class="form-control" value="0">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ఎకరా రేటు (RATE PER ACRE ₹):' : 'RATE PER ACRE (₹/ACRE - IF AREA MODE)'}</label>
          <input type="number" id="tr-rate-acre" class="form-control" value="1500">
        </div>
      </div>

      <!-- Diesel & Driver Adjustments -->
      <div class="form-grid-3" style="margin-top:0.5rem;">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'డీజిల్ సర్దుబాటు (DIESEL FUEL ARRANGEMENT):' : 'DIESEL FUEL ARRANGEMENT'}</label>
          <select id="tr-diesel-mode" class="select-control">
            <option value="owner" selected>Owner / Driver Provided Diesel (Included in rate)</option>
            <option value="customer">Customer / Farmer Provided Diesel (Deduct from rent)</option>
          </select>
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'డీజిల్ ఖర్చు తీసివేత (DIESEL COST TO DEDUCT ₹):' : 'DIESEL COST TO DEDUCT (₹)'}</label>
          <input type="number" id="tr-diesel-cost" class="form-control" value="0">
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'డ్రైవర్ బత్తా / టిప్ (DRIVER BATTA / EXTRA TIP ₹):' : 'DRIVER BATTA / EXTRA TIP (₹)'}</label>
          <input type="number" id="tr-batta" class="form-control" value="0">
        </div>
      </div>

      <div id="tr-output" style="margin-top:1.25rem;"></div>
    </div>
  `;

  // Accept HH:MM and the local H.MM notation. A bare hour has zero minutes.
  function parseTimeMinutes(str) {
    const parts = /^(\d{1,2})(?:[:.](\d{1,2}))?$/.exec(str.trim());
    if (!parts) return null;
    const hours = Number(parts[1]);
    const minutes = Number(parts[2] || 0);
    return hours < 24 && minutes < 60 ? hours * 60 + minutes : null;
  }

  function update() {
    const machSelect = document.getElementById('tr-mach');
    const machName = machSelect.selectedOptions[0]?.textContent || '';
    const rate = parseFloat(document.getElementById('tr-rate').value) || 0;
    const mode = document.getElementById('tr-mode').value;
    const dieselMode = document.getElementById('tr-diesel-mode').value;
    const dieselDeduct = dieselMode === 'customer' ? (parseFloat(document.getElementById('tr-diesel-cost').value) || 0) : 0;
    const batta = parseFloat(document.getElementById('tr-batta').value) || 0;
    const outCard = document.getElementById('tr-output');
    const warn = (message) => {
      outCard.dataset.resultValid = 'false';
      const notice = document.createElement('p');
      notice.className = 'worksheet-validation';
      notice.setAttribute('role', 'status');
      notice.textContent = message;
      outCard.replaceChildren(notice);
    };
    document.getElementById('tr-hourly-charge').hidden = mode === 'area';
    document.getElementById('tr-time-presets').hidden = mode !== 'time';
    document.getElementById('tr-diesel-cost').disabled = dieselMode !== 'customer';
    if ((mode !== 'area' && rate < 0) || dieselDeduct < 0 || batta < 0) {
      warn(isTe ? 'రేటు, డీజిల్ ఖర్చు, బత్తా సున్నా కంటే తక్కువ ఉండకూడదు.' : 'Rate, diesel deduction, and driver allowance must be zero or greater.');
      return;
    }

    let workedMins = 0;
    let sTime = '--';
    let eTime = '--';
    let grossRent = 0;
    let timeLabel = '';

    if (mode === 'time') {
      sTime = document.getElementById('tr-start-time').value.trim();
      eTime = document.getElementById('tr-end-time').value.trim();
      const breakMins = parseFloat(document.getElementById('tr-break').value) || 0;

      const sm = parseTimeMinutes(sTime);
      let em = parseTimeMinutes(eTime);
      if (sm === null || em === null) {
        warn(isTe ? 'ప్రారంభ, ముగింపు సమయాలను 24 గంటల పద్ధతిలో ఇవ్వండి (ఉదా. 14:20).' : 'Enter valid 24-hour start and end times (for example, 14:20).');
        return;
      }
      if (em < sm) em += 24 * 60; // Next day wrap
      if (breakMins < 0 || breakMins > em - sm) {
        warn(isTe ? 'విరామం పని సమయం కంటే ఎక్కువగా లేదా సున్నా కంటే తక్కువగా ఉండకూడదు.' : 'Break minutes must be between zero and the elapsed time.');
        return;
      }
      workedMins = Math.max(0, (em - sm) - breakMins);

      const hPart = Math.floor(workedMins / 60);
      const mPart = Math.round(workedMins % 60);
      const decHrs = workedMins / 60;
      grossRent = Math.round(decHrs * rate);
      timeLabel = `${hPart} Hours, ${mPart} Minutes (${decHrs.toFixed(2)} Decimal Hrs)`;
    } else if (mode === 'direct') {
      const h = parseFloat(document.getElementById('tr-h').value) || 0;
      const m = parseFloat(document.getElementById('tr-m').value) || 0;
      if (h < 0 || m < 0) {
        warn(isTe ? 'పని గంటలు, నిమిషాలు సున్నా కంటే తక్కువ ఉండకూడదు.' : 'Worked hours and minutes must be zero or greater.');
        return;
      }
      workedMins = (h * 60) + m;
      const decHrs = workedMins / 60;
      grossRent = Math.round(decHrs * rate);
      timeLabel = `${h} Hours, ${m} Minutes (${decHrs.toFixed(2)} Decimal Hrs)`;
      sTime = 'Direct';
      eTime = `${h}h ${m}m`;
    } else {
      const acres = parseFloat(document.getElementById('tr-acres').value) || 0;
      const gunthas = parseFloat(document.getElementById('tr-gunthas').value) || 0;
      const rateAcre = parseFloat(document.getElementById('tr-rate-acre').value) || 0;
      if (acres < 0 || gunthas < 0 || rateAcre < 0) {
        warn(isTe ? 'విస్తీర్ణం, ఎకరా రేటు సున్నా కంటే తక్కువ ఉండకూడదు.' : 'Area and rate per acre must be zero or greater.');
        return;
      }
      const totalAcres = acres + (gunthas / 40);
      grossRent = Math.round(totalAcres * rateAcre);
      timeLabel = `${acres} Acres, ${gunthas} Gunthas (${totalAcres.toFixed(2)} Total Acres)`;
      sTime = 'Area';
      eTime = `${totalAcres.toFixed(2)} Ac`;
    }

    const netPayable = Math.max(0, Math.round(grossRent - dieselDeduct + batta));

    outCard.dataset.resultValid = 'true';

    let subText = '';
    if (mode === 'time') {
      const hPart = Math.floor(workedMins / 60);
      const mPart = Math.round(workedMins % 60);
      subText = `${sTime} to ${eTime} (${hPart}h ${mPart}m at ₹ ${rate}/hr)`;
    } else if (mode === 'direct') {
      subText = `${timeLabel} at ₹ ${rate}/hr`;
    } else {
      subText = `${timeLabel} at ₹ ${document.getElementById('tr-rate-acre').value}/acre`;
    }

    outCard.innerHTML = `
      <div class="res-hero-box">
        <div class="res-hero-main">₹ ${netPayable.toLocaleString('en-IN')}</div>
        <div class="res-hero-sub">${subText}</div>
      </div>

      <div class="breakdown-table-card">
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Machinery Type</span>
          <span class="breakdown-row-val">${machName}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Hourly Rate</span>
          <span class="breakdown-row-val">₹ ${rate.toLocaleString('en-IN')} / hour</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Start Time</span>
          <span class="breakdown-row-val">${sTime}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">End Time</span>
          <span class="breakdown-row-val">${eTime}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Total Working Time</span>
          <span class="breakdown-row-val">${timeLabel}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Gross Machine Rent</span>
          <span class="breakdown-row-val">₹ ${grossRent.toLocaleString('en-IN')}</span>
        </div>
        ${dieselDeduct > 0 ? `
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">Diesel Deduction (Farmer Paid)</span>
            <span class="breakdown-row-val" style="color:#ef4444;">-₹ ${dieselDeduct.toLocaleString('en-IN')}</span>
          </div>
        ` : ''}
        ${batta > 0 ? `
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">Driver Batta / Extra Tip</span>
            <span class="breakdown-row-val" style="color:#10b981;">+₹ ${batta.toLocaleString('en-IN')}</span>
          </div>
        ` : ''}
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Total Net Payable Amount</span>
          <span class="breakdown-row-val" style="color:#10b981; font-weight:800; font-size:1.05rem;">₹ ${netPayable.toLocaleString('en-IN')}</span>
        </div>
      </div>

      <div class="tool-action-trio">
        <button class="btn-action-save" id="tr-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
        <button class="btn-action-copy" id="tr-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
        <button class="btn-action-whatsapp" id="tr-btn-whatsapp">💬 WhatsApp</button>
      </div>
    `;

    const summary = `🚜 AgroCalc - Machinery Rental Settlement:\n` +
      `-----------------------------------\n` +
      `Machine: ${machName}\n` +
      `Rate: ₹ ${rate.toLocaleString('en-IN')} / hr\n` +
      `Duration: ${timeLabel}\n` +
      `Start / End: ${sTime} ➔ ${eTime}\n` +
      `Gross Rent: ₹ ${grossRent.toLocaleString('en-IN')}\n` +
      (dieselDeduct > 0 ? `Diesel Deducted: -₹ ${dieselDeduct.toLocaleString('en-IN')}\n` : '') +
      (batta > 0 ? `Driver Batta: +₹ ${batta.toLocaleString('en-IN')}\n` : '') +
      `👉 Total Net Payable: ₹ ${netPayable.toLocaleString('en-IN')}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('tr-btn-save').onclick = () => saveHistory(`Machinery: ${machName}`, `₹${netPayable.toLocaleString('en-IN')} (${timeLabel})`);
    document.getElementById('tr-btn-copy').onclick = () => copyText(summary);
    document.getElementById('tr-btn-whatsapp').onclick = () => shareWhatsApp(summary);
  }

  // Handle Mode Switching
  const modeSelect = document.getElementById('tr-mode');
  modeSelect.addEventListener('change', () => {
    const val = modeSelect.value;
    document.getElementById('tr-sec-time').style.display = val === 'time' ? 'grid' : 'none';
    document.getElementById('tr-sec-direct').style.display = val === 'direct' ? 'grid' : 'none';
    document.getElementById('tr-sec-area').style.display = val === 'area' ? 'grid' : 'none';
    update();
  });

  // Handle Machinery Preset selection
  const machSelect = document.getElementById('tr-mach');
  machSelect.addEventListener('change', () => {
    const opt = machSelect.options[machSelect.selectedIndex];
    const r = opt.getAttribute('data-rate');
    if (r) document.getElementById('tr-rate').value = r;
    update();
  });

  // Handle Quick Presets
  document.getElementById('tr-quick-sample').onclick = () => {
    modeSelect.value = 'time';
    modeSelect.dispatchEvent(new Event('change'));
    document.getElementById('tr-start-time').value = '02:20';
    document.getElementById('tr-end-time').value = '04:15';
    document.getElementById('tr-rate').value = '1000';
    machSelect.value = 'TRACTOR ROT';
    update();
  };
  document.getElementById('tr-quick-trac').onclick = () => {
    document.getElementById('tr-rate').value = '1000';
    machSelect.value = 'TRACTOR ROT';
    update();
  };
  document.getElementById('tr-quick-jcb').onclick = () => {
    document.getElementById('tr-rate').value = '1400';
    machSelect.value = 'JCB EXC';
    update();
  };
  document.getElementById('tr-quick-harv').onclick = () => {
    document.getElementById('tr-rate').value = '2400';
    machSelect.value = 'HARVESTER';
    update();
  };
  document.getElementById('tr-quick-trol').onclick = () => {
    document.getElementById('tr-rate').value = '800';
    machSelect.value = 'TROLLEY';
    update();
  };
  document.getElementById('tr-quick-brk').onclick = () => {
    document.getElementById('tr-break').value = '15';
    update();
  };

  // Attach live event listeners to all inputs
  const allInputs = container.querySelectorAll('input, select');
  allInputs.forEach(el => {
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });

  update();
}

// 4. PLOT AREA & DHARANI BREAKDOWN
function renderPlotTool(container, isTe) {
  const regCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.telanganaRegistration) || { stampDutyPlusRegPct: 7.5, agriRegPct: 6.0 };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '📐 ప్లాట్ కొనుగోలు & రిజిస్ట్రేషన్ ఖర్చులు' : '📐 Plot Area & Registration Cost Breakdown'}</h3>
        <p>${isTe ? 'గజాలు, గుంటలు, ఎకరాల లెక్కతో పాటు స్టాంప్ డ్యూటీ మరియు రిజిస్ట్రేషన్.' : 'Estimate land cost in gajalu, gunthas or acres with an assumed registration percentage. Check the official fee for the deed.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'కొలత యూనిట్:' : 'Area Unit:'}</label>
          <select id="pt-unit" class="select-control">
            <option value="sqyd">Gajalu / Sq. Yards (గజాలు)</option>
            <option value="guntha">Gunthas / గుంటలు (121 sq. yd)</option>
            <option value="acre">Acres / ఎకరాలు (40 Gunthas)</option>
            <option value="cent">Cents / సెంట్లు (48.4 sq. yd)</option>
          </select>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ప్లాట్ కొలత (Area - Custom Edit):' : 'Area Size (Editable):'}</label>
          <input type="number" id="pt-area" class="form-control" value="200">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pt-area', '150', this)">150</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pt-area', '200', this)">200</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-area', '300', this)">300</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-area', '500', this)">500</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ధర (₹ / యూనిట్):' : 'Rate (₹ per Unit):'}</label>
          <input type="number" id="pt-rate" class="form-control" value="15000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pt-rate', '8000', this)">₹8,000</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pt-rate', '15000', this)">₹15,000</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-rate', '25000', this)">₹25,000</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-rate', '45000', this)">₹45,000</button>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'స్టాంప్ డ్యూటీ + రిజిస్ట్రేషన్ (%):' : 'Stamp Duty + Registration (%):'}</label>
          <input type="number" step="0.5" id="pt-reg" class="form-control" value="${regCfg.stampDutyPlusRegPct}">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pt-reg', '${regCfg.agriRegPct}', this)">${regCfg.agriRegPct}% (example)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pt-reg', '${regCfg.stampDutyPlusRegPct}', this)">${regCfg.stampDutyPlusRegPct}% (example)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-reg', '6.5', this)">6.5%</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'బ్రోకరేజ్ కమీషన్ (%):' : 'Brokerage Commission (%):'}</label>
          <input type="number" step="0.5" id="pt-broker" class="form-control" value="2.0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pt-broker', '0', this)">0% (Direct)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-broker', '1.0', this)">1%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pt-broker', '2.0', this)">2% (Standard)</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-plot">
        <span>⚡</span> ${isTe ? 'మొత్తం ఖరీదు లెక్కించు' : 'Calculate Total Land Budget'}
      </button>

      <div class="output-card" id="pt-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం బడ్జెట్ (ల్యాండ్ + రిజిస్ట్రేషన్)' : 'Total Land Budget'}</span>
          <span class="output-hero-val" id="pt-total">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ప్లాట్ అసలు ఖరీదు' : 'Base Cost'}</span>
            <span class="breakdown-val" id="pt-base">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'రిజిస్ట్రేషన్ ఖర్చు' : 'Registration'}</span>
            <span class="breakdown-val" id="pt-reg-out">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'బ్రోకరేజ్' : 'Brokerage'}</span>
            <span class="breakdown-val" id="pt-broker-out">₹0</span>
          </div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="pt-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="pt-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-plot').addEventListener('click', () => {
    const unit = document.getElementById('pt-unit').value;
    const area = parseFloat(document.getElementById('pt-area').value) || 0;
    const rate = parseFloat(document.getElementById('pt-rate').value) || 0;
    const regPct = parseFloat(document.getElementById('pt-reg').value) || 0;
    const brokerPct = parseFloat(document.getElementById('pt-broker').value) || 0;

    const baseCost = area * rate;
    const regCost = (baseCost * regPct) / 100;
    const brokerCost = (baseCost * brokerPct) / 100;
    const total = baseCost + regCost + brokerCost;

    document.getElementById('pt-total').textContent = formatCurrency(total);
    document.getElementById('pt-base').textContent = formatCurrency(baseCost);
    document.getElementById('pt-reg-out').textContent = formatCurrency(regCost);
    document.getElementById('pt-broker-out').textContent = formatCurrency(brokerCost);
    document.getElementById('pt-output').style.display = 'flex';
    saveHistory(`Plot ${area} ${unit}`, formatCurrency(total));

    const summary = `📐 AgroCalc - Land / Plot Budget Breakdown:\n` +
      `-----------------------------------\n` +
      `Plot Area: ${area} ${unit.toUpperCase()}\n` +
      `Rate: ₹${rate.toLocaleString()} / unit\n` +
      `Base Land Cost: ${formatCurrency(baseCost)}\n` +
      `Stamp Duty & Registration (${regPct}%): ${formatCurrency(regCost)}\n` +
      `Brokerage / Agency (${brokerPct}%): ${formatCurrency(brokerCost)}\n` +
      `👉 Total Land Budget: ${formatCurrency(total)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('pt-copy').onclick = () => copyText(summary);
    document.getElementById('pt-share').onclick = () => shareWhatsApp(summary);
  });
}

// 5. LAND LEVELING & SOIL FILLING
function renderLevelingTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🏗️ ప్లాట్ లెవలింగ్ & మట్టి నింపడం' : '🏗️ Land Leveling & Soil / Murrum Filling'}</h3>
        <p>${isTe ? 'ప్లాట్ చదరపు అడుగులు మరియు నింపే లోతు ఆధారంగా ట్రాక్టర్ / టిప్పర్ ట్రిప్పులు లెక్కించండి.' : 'Calculate cubic feet, brass, and tractor/tipper loads needed to fill plot to desired depth.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ప్లాట్ వైశాల్యం (Sq. Ft):' : 'Plot Area (Sq. Ft):'}</label>
          <input type="number" id="lv-area" class="form-control" value="1800">
        </div>
        <div class="form-group">
          <label>${isTe ? 'నింపాల్సిన లోతు (Depth in Feet):' : 'Filling Depth (Feet):'}</label>
          <input type="number" step="0.5" id="lv-depth" class="form-control" value="2.5">
        </div>
        <div class="form-group">
          <label>${isTe ? 'ట్రాక్టర్ ట్రాలీ ఖరీదు (₹/Trip):' : 'Cost per Tractor Trip (₹):'}</label>
          <input type="number" id="lv-trip-cost" class="form-control" value="1500">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-level">
        <span>⚡</span> ${isTe ? 'మట్టి ట్రిప్పులు లెక్కించు' : 'Calculate Soil Loads & Cost'}
      </button>

      <div class="output-card" id="lv-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'ట్రాక్టర్ ట్రాలీ ట్రిప్పులు (~100 cft/ట్రిప్)' : 'Tractor Trolley Loads (~100 cft)'}</span>
          <span class="output-hero-val" id="lv-tractor">0 Trips</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం ఘనపుటడుగులు (Cubic Ft)' : 'Total Cubic Feet'}</span>
            <span class="breakdown-val" id="lv-cft">0 Cft</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'బ్రాస్ పరిమాణం (Brass - 100 cft)' : 'Total Brass'}</span>
            <span class="breakdown-val" id="lv-brass">0 Brass</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'టిప్పర్ లారీ ట్రిప్పులు (~350 cft)' : 'Tipper Truck Loads (~350 cft)'}</span>
            <span class="breakdown-val" id="lv-tipper">0 Trips</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'అంచనా మట్టి ఖర్చు' : 'Estimated Cost'}</span>
            <span class="breakdown-val" id="lv-cost">₹0</span>
          </div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="lv-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="lv-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-level').addEventListener('click', () => {
    const area = parseFloat(document.getElementById('lv-area').value) || 0;
    const depth = parseFloat(document.getElementById('lv-depth').value) || 0;
    const tripCost = parseFloat(document.getElementById('lv-trip-cost').value) || 0;

    const cft = area * depth;
    const brass = cft / 100;
    const tractorLoads = Math.ceil(cft / 100);
    const tipperLoads = Math.ceil(cft / 350);
    const totalCost = tractorLoads * tripCost;

    document.getElementById('lv-tractor').textContent = `${tractorLoads} Tractor Trips`;
    document.getElementById('lv-cft').textContent = `${Math.round(cft).toLocaleString()} Cft`;
    document.getElementById('lv-brass').textContent = `${brass.toFixed(1)} Brass`;
    document.getElementById('lv-tipper').textContent = `${tipperLoads} Tipper Trucks`;
    document.getElementById('lv-cost').textContent = formatCurrency(totalCost);
    document.getElementById('lv-output').style.display = 'flex';
    saveHistory(`Leveling ${area} sqft`, formatCurrency(totalCost));

    const summary = `🏗️ AgroCalc - Land Leveling & Soil Filling:\n` +
      `-----------------------------------\n` +
      `Plot Area: ${area.toLocaleString()} Sq.Ft | Depth: ${depth} Feet\n` +
      `Total Volume: ${Math.round(cft).toLocaleString()} CFT (${brass.toFixed(1)} Brass)\n` +
      `Tractor Trolley Loads (~100 CFT): ${tractorLoads} Trips\n` +
      `Tipper Truck Loads (~350 CFT): ${tipperLoads} Trips\n` +
      `Cost per Tractor Trip: ₹${tripCost.toLocaleString()}\n` +
      `👉 Estimated Soil Cost: ${formatCurrency(totalCost)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('lv-copy').onclick = () => copyText(summary);
    document.getElementById('lv-share').onclick = () => shareWhatsApp(summary);
  });
}

// 6. GST & SALES TAX
function renderGstTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🧾 జీఎస్టీ (GST) సేల్స్ టాక్స్ కాలిక్యులేటర్' : '🧾 GST & Sales Tax Calculator'}</h3>
        <p>${isTe ? 'జీఎస్టీ కలపడం (Add GST) లేదా బిల్లు నుంచి జీఎస్టీ మినహాయించడం (Remove GST).' : 'Add GST to net price or remove GST to find original base price with CGST/SGST split.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మొత్తం ధర (Amount ₹):' : 'Amount (₹):'}</label>
          <input type="number" id="gst-amt" class="form-control" value="10000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gst-amt', '1000', this)">₹1,000</button>
            <button type="button" class="preset-pill" onclick="setPreset('gst-amt', '5000', this)">₹5,000</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gst-amt', '10000', this)">₹10,000</button>
            <button type="button" class="preset-pill" onclick="setPreset('gst-amt', '50000', this)">₹50,000</button>
            <button type="button" class="preset-pill" onclick="setPreset('gst-amt', '100000', this)">₹1 Lakh</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'జీఎస్టీ రేటు (% - Custom Edit):' : 'GST Rate (% - Editable):'}</label>
          <input type="number" step="0.01" id="gst-slab" class="form-control" value="18" placeholder="18">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gst-slab', '0.25', this)">0.25% (Diamonds)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gst-slab', '3', this)">3% (Gold)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gst-slab', '5', this)">5%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gst-slab', '12', this)">12%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gst-slab', '18', this)">18% (Std)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gst-slab', '28', this)">28% (Luxury)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'లెక్కించే పద్ధతి:' : 'GST Action:'}</label>
          <select id="gst-mode" class="select-control">
            <option value="add">${isTe ? 'జీఎస్టీ కలపండి (Add GST)' : 'Add GST'}</option>
            <option value="remove">${isTe ? 'జీఎస్టీ తీసివేయండి (Remove GST)' : 'Remove GST (Reverse)'}</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-gst">
        <span>⚡</span> ${isTe ? 'జీఎస్టీ బిల్లు లెక్కించు' : 'Calculate GST'}
      </button>

      <div class="output-card" id="gst-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం చివరి బిల్లు' : 'Total Final Amount'}</span>
          <span class="output-hero-val" id="gst-total">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'అసలు ధర (Base Price)' : 'Net Base Price'}</span>
            <span class="breakdown-val" id="gst-base">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం జీఎస్టీ (Total GST)' : 'Total GST Tax'}</span>
            <span class="breakdown-val" id="gst-tax">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">CGST (50%)</span>
            <span class="breakdown-val" id="gst-cgst">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">SGST (50%)</span>
            <span class="breakdown-val" id="gst-sgst">₹0</span>
          </div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="gst-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="gst-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-gst').addEventListener('click', () => {
    const amt = parseFloat(document.getElementById('gst-amt').value) || 0;
    const rate = parseFloat(document.getElementById('gst-slab').value) || 18;
    const mode = document.getElementById('gst-mode').value;

    let base = 0;
    let tax = 0;
    let total = 0;

    if (mode === 'add') {
      base = amt;
      tax = (base * rate) / 100;
      total = base + tax;
    } else {
      total = amt;
      base = total / (1 + (rate / 100));
      tax = total - base;
    }

    const half = tax / 2;
    document.getElementById('gst-total').textContent = formatCurrency(total);
    document.getElementById('gst-base').textContent = formatCurrency(base);
    document.getElementById('gst-tax').textContent = formatCurrency(tax);
    document.getElementById('gst-cgst').textContent = formatCurrency(half);
    document.getElementById('gst-sgst').textContent = formatCurrency(half);
    document.getElementById('gst-output').style.display = 'flex';
    saveHistory(`GST ${rate}% on ${formatCurrency(amt)}`, formatCurrency(total));

    const summary = `🧾 AgroCalc - GST Tax Invoice Settlement:\n` +
      `-----------------------------------\n` +
      `Action: ${mode === 'add' ? 'Add GST' : 'Remove GST (Reverse)'}\n` +
      `Base Price: ${formatCurrency(base)}\n` +
      `GST Rate: ${rate}% (CGST: ${formatCurrency(half)} + SGST: ${formatCurrency(half)})\n` +
      `Total GST Tax: ${formatCurrency(tax)}\n` +
      `👉 Final Total Invoice Amount: ${formatCurrency(total)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('gst-copy').onclick = () => copyText(summary);
    document.getElementById('gst-share').onclick = () => shareWhatsApp(summary);
  });
}

// 7. GOLD CHIT MONTHLY SAVINGS
function renderGoldChitTool(container, isTe) {
  const curGoldRate = LIVE_RATES.gold_22k_10g || 126150;
  const curGold24k = LIVE_RATES.gold_24k_10g || 137620;
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🪙 బంగారం నెలవారీ పొదుపు స్కీమ్ (Gold Chit Scheme)' : '🪙 Gold Chit Monthly Savings Scheme'}</h3>
        <p>${isTe ? 'నెలవారీ కట్టే వాయిదాలు, 1 నెల జ్యువెలరీ బోనస్ మరియు చివరలో వచ్చే బంగారం బరువు.' : 'Calculate 11+1 month jewel schemes, total deposited, and gold weight in grams at maturity.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'నెలవారీ వాయిదా (Monthly Installment ₹):' : 'Monthly Installment (₹):'}</label>
          <input type="number" id="gc-inst" class="form-control" value="5000">
        </div>
        <div class="form-group">
          <label>${isTe ? 'మొత్తం నెలలు (Months):' : 'Total Months:'}</label>
          <input type="number" id="gc-months" class="form-control" value="11">
        </div>
        <div class="form-group">
          <label>${isTe ? 'బంగారం ధర (₹ / 10 గ్రాములు):' : 'Gold Rate (₹ per 10g):'}</label>
          <input type="number" id="gc-gold-rate" class="form-control" value="${curGoldRate}">
          <div class="preset-row">
            <button type="button" class="preset-pill active" onclick="setPreset('gc-gold-rate', '${curGoldRate}', this)">${isTe ? '22K అంచనా ధర' : '22K estimate'} (₹${curGoldRate.toLocaleString('en-IN')})</button>
            <button type="button" class="preset-pill" onclick="setPreset('gc-gold-rate', '${curGold24k}', this)">${isTe ? '24K అంచనా ధర' : '24K estimate'} (₹${curGold24k.toLocaleString('en-IN')})</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-gold-chit">
        <span>⚡</span> ${isTe ? 'బంగారం పొదుపు లెక్కించు' : 'Calculate Gold Savings'}
      </button>

      <div class="output-card" id="gc-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'చివరలో కొనుగోలు చేయగల బంగారం బరువు' : 'Accumulated Gold Weight'}</span>
          <span class="output-hero-val" id="gc-weight">0 Grams</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మీరు జమ చేసిన అసలు' : 'Your Total Deposit'}</span>
            <span class="breakdown-val" id="gc-deposited">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'షాప్ బోనస్ (1 Month)' : 'Jeweller Bonus'}</span>
            <span class="breakdown-val" id="gc-bonus">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం కొనుగోలు విలువ' : 'Total Maturity Value'}</span>
            <span class="breakdown-val" id="gc-total-val">₹0</span>
          </div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="gc-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="gc-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-gold-chit').addEventListener('click', () => {
    const inst = parseFloat(document.getElementById('gc-inst').value) || 0;
    const months = parseInt(document.getElementById('gc-months').value, 10) || 11;
    const goldRate = parseFloat(document.getElementById('gc-gold-rate').value) || 78000;

    const deposited = inst * months;
    const bonus = inst; // 1 month free installment
    const totalPurchaseVal = deposited + bonus;
    const ratePerGram = goldRate / 10;
    const grams = ratePerGram > 0 ? (totalPurchaseVal / ratePerGram) : 0;

    document.getElementById('gc-weight').textContent = `${grams.toFixed(2)} Grams (~${(grams/11.66).toFixed(2)} Tolas)`;
    document.getElementById('gc-deposited').textContent = formatCurrency(deposited);
    document.getElementById('gc-bonus').textContent = formatCurrency(bonus);
    document.getElementById('gc-total-val').textContent = formatCurrency(totalPurchaseVal);
    document.getElementById('gc-output').style.display = 'flex';
    saveHistory(`Gold Chit: ${months} mo`, `${grams.toFixed(2)}g (${formatCurrency(totalPurchaseVal)})`);

    const summary = `🪙 AgroCalc - Gold Chit Saving Scheme:\n` +
      `-----------------------------------\n` +
      `Monthly Installment: ${formatCurrency(inst)} × ${months} Months\n` +
      `Your Total Deposit: ${formatCurrency(deposited)}\n` +
      `Jeweller Bonus (1 Month Free): +${formatCurrency(bonus)}\n` +
      `Total Purchase Value: ${formatCurrency(totalPurchaseVal)}\n` +
      `Gold Rate Benchmark: ₹${goldRate.toLocaleString()} / 10g (₹${ratePerGram.toFixed(0)}/g)\n` +
      `👉 Accumulated Gold Weight: ${grams.toFixed(2)} Grams (~${(grams/11.66).toFixed(2)} Tolas)\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('gc-copy').onclick = () => copyText(summary);
    document.getElementById('gc-share').onclick = () => shareWhatsApp(summary);
  });
}

// 8. CONCRETE MIX MATERIAL ESTIMATOR
function renderConcreteTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🧱 కాంక్రీట్ మిక్స్ మెటీరియల్ ఎస్టిమేటర్' : '🧱 Concrete Mix Material Estimator'}</h3>
        <p>${isTe ? 'స్లాబ్ లేదా పిల్లర్ ఘనపుటడుగుల ఆధారంగా సిమెంట్, ఇసుక మరియు కంకర బస్తాలు లెక్కించండి.' : 'Calculate cement bags, sand tons, and gravel aggregate for 1:1.5:3 or 1:2:4 mixes.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'కాంక్రీట్ ఘనపరిమాణం (Cubic Feet - CFT):' : 'Concrete Volume (CFT):'}</label>
          <input type="number" id="cc-cft" class="form-control" value="500">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('cc-cft', '100', this)">100 CFT</button>
            <button type="button" class="preset-pill" onclick="setPreset('cc-cft', '250', this)">250 CFT</button>
            <button type="button" class="preset-pill active" onclick="setPreset('cc-cft', '500', this)">500 CFT (Slab)</button>
            <button type="button" class="preset-pill" onclick="setPreset('cc-cft', '1000', this)">1,000 CFT</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కాంక్రీట్ గ్రేడ్ (Mix Ratio):' : 'Concrete Grade Mix:'}</label>
          <select id="cc-grade" class="select-control">
            <option value="m20" selected>M20 (1 : 1.5 : 3 - Slabs & Beams)</option>
            <option value="m15">M15 (1 : 2 : 4 - Foundations)</option>
            <option value="m25">M25 (1 : 1 : 2 - Columns / Heavy)</option>
            <option value="m10">M10 (1 : 3 : 6 - Flooring / PCC)</option>
            <option value="custom">${isTe ? 'కస్టమ్ నిష్పత్తి (Custom Ratio)' : 'Custom Mix Ratio (Editable)'}</option>
          </select>
        </div>
      </div>

      <div id="cc-custom-ratio-row" class="form-grid-3" style="display:none; margin-top:8px; padding:12px; background:var(--bg-card-alt); border-radius:var(--radius-md); border:1px dashed var(--border-color);">
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'సిమెంట్ భాగం (Cement Ratio):' : 'Cement Ratio:'}</label>
          <input type="number" step="0.1" id="cc-cust-c" class="form-control" value="1">
        </div>
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'ఇసుక భాగం (Sand Ratio):' : 'Sand Ratio:'}</label>
          <input type="number" step="0.1" id="cc-cust-s" class="form-control" value="2">
        </div>
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'కంకర భాగం (Aggregate Ratio):' : 'Aggregate Ratio:'}</label>
          <input type="number" step="0.1" id="cc-cust-g" class="form-control" value="4">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-cc">
        <span>⚡</span> ${isTe ? 'మెటీరియల్ పరిమాణం లెక్కించు' : 'Calculate Materials'}
      </button>

      <div class="output-card" id="cc-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'సిమెంట్ బస్తాలు (50 KG Bags)' : 'Cement Bags (50kg)'}</span>
          <span class="output-hero-val" id="cc-cement">0 Bags</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ఇసుక (Sand in Tons)' : 'Sand'}</span>
            <span class="breakdown-val" id="cc-sand">0 Tons</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'కంకర (Aggregate in Tons)' : 'Aggregate Gravel'}</span>
            <span class="breakdown-val" id="cc-gravel">0 Tons</span>
          </div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="cc-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="cc-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const gradeSelect = document.getElementById('cc-grade');
  const customRow = document.getElementById('cc-custom-ratio-row');
  if (gradeSelect && customRow) {
    gradeSelect.addEventListener('change', () => {
      customRow.style.display = gradeSelect.value === 'custom' ? 'grid' : 'none';
    });
  }

  document.getElementById('btn-run-cc').addEventListener('click', () => {
    const cft = parseFloat(document.getElementById('cc-cft').value) || 0;
    const grade = document.getElementById('cc-grade').value;

    let cRatio = 1, sRatio = 1.5, gRatio = 3;
    if (grade === 'm15') { sRatio = 2; gRatio = 4; }
    else if (grade === 'm25') { sRatio = 1; gRatio = 2; }
    else if (grade === 'm10') { sRatio = 3; gRatio = 6; }
    else if (grade === 'custom') {
      cRatio = parseFloat(document.getElementById('cc-cust-c').value) || 1;
      sRatio = parseFloat(document.getElementById('cc-cust-s').value) || 2;
      gRatio = parseFloat(document.getElementById('cc-cust-g').value) || 4;
    }

    const sum = cRatio + sRatio + gRatio;
    const dryVol = cft * 1.54; // Dry volume factor
    const cementCft = (cRatio / sum) * dryVol;
    const cementBags = Math.ceil(cementCft / 1.226); // 1 bag = 1.226 cft
    const sandCft = (sRatio / sum) * dryVol;
    const sandTons = (sandCft * 45) / 1000;
    const gravelCft = (gRatio / sum) * dryVol;
    const gravelTons = (gravelCft * 48) / 1000;

    document.getElementById('cc-cement').textContent = `${cementBags} Bags`;
    document.getElementById('cc-sand').textContent = `${sandTons.toFixed(1)} Tons (~${Math.round(sandCft)} cft)`;
    document.getElementById('cc-gravel').textContent = `${gravelTons.toFixed(1)} Tons (~${Math.round(gravelCft)} cft)`;
    document.getElementById('cc-output').style.display = 'flex';
    saveHistory(`Concrete ${cft} CFT (${grade})`, `${cementBags} Bags Cement`);

    const summary = `🧱 AgroCalc - Concrete Mix Material Estimator:\n` +
      `-----------------------------------\n` +
      `Concrete Volume: ${cft.toLocaleString()} CFT (${(cft/100).toFixed(1)} Brass)\n` +
      `Grade Mix: ${grade.toUpperCase()} (${cRatio}:${sRatio}:${gRatio})\n` +
      `👉 Cement Required: ${cementBags} Bags (50 KG each)\n` +
      `👉 Sand (Fine Aggregate): ${sandTons.toFixed(1)} Tons (~${Math.round(sandCft)} CFT)\n` +
      `👉 Gravel (Coarse Aggregate): ${gravelTons.toFixed(1)} Tons (~${Math.round(gravelCft)} CFT)\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('cc-copy').onclick = () => copyText(summary);
    document.getElementById('cc-share').onclick = () => shareWhatsApp(summary);
  });
}

// 9. PROFIT MARGIN, MARKUP & DISCOUNT PRICING SUITE
function renderMarginTool(container, isTe) {
  let mode = 'calc'; // 'calc', 'target', 'discount'

  const renderUI = () => {
    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${isTe ? '📈 ప్రాఫిట్ మార్జిన్, మార్కప్ & డిస్కౌంట్ కాలిక్యులేటర్' : '📈 Profit Margin & Markup Calculator'}</h3>
          <p>${isTe ? 'లాభం మొత్తం, ప్రాఫిట్ మార్జిన్ %, మార్కప్ %, ఆశించిన మార్జిన్ సెల్లింగ్ ప్రైస్ మరియు షాపింగ్ డిస్కౌంట్ ఆదా లెక్కలు.' : 'Calculate profit margin %, markup %, gross profit, target margin selling price, and retail sale discounts.'}</p>
        </div>

        <!-- Mode Tabs -->
        <div class="mode-tabs">
          <button type="button" class="mode-tab ${mode === 'calc' ? 'active' : ''}" id="tab-pm-calc">
            ${isTe ? 'మార్జిన్ & మార్కప్ (Margin)' : 'Margin & Markup'}
          </button>
          <button type="button" class="mode-tab ${mode === 'target' ? 'active' : ''}" id="tab-pm-target">
            ${isTe ? 'టార్గెట్ ధర (Target Price)' : 'Target Margin Pricing'}
          </button>
          <button type="button" class="mode-tab ${mode === 'discount' ? 'active' : ''}" id="tab-pm-discount">
            ${isTe ? 'డిస్కౌంట్ & MRP (Discount)' : 'Retail Discount & Sale'}
          </button>
        </div>

        ${mode === 'calc' ? `
          <div class="form-grid-2">
            <div class="form-group">
              <label>${isTe ? 'కొన్న ధర / ఖర్చు (Cost Price ₹):' : 'Cost Price (₹):'}</label>
              <input type="number" id="pm-cost" class="form-control" value="800">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('pm-cost', '200', this)">₹200</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-cost', '500', this)">₹500</button>
                <button type="button" class="preset-pill active" onclick="setPreset('pm-cost', '800', this)">₹800</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-cost', '2000', this)">₹2k</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-cost', '5000', this)">₹5k</button>
              </div>
            </div>
            <div class="form-group">
              <label>${isTe ? 'అమ్మిన ధర (Selling Price ₹):' : 'Selling Price (₹):'}</label>
              <input type="number" id="pm-sell" class="form-control" value="1200">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('pm-sell', '300', this)">₹300</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-sell', '750', this)">₹750</button>
                <button type="button" class="preset-pill active" onclick="setPreset('pm-sell', '1200', this)">₹1,200</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-sell', '3000', this)">₹3k</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-sell', '7500', this)">₹7.5k</button>
              </div>
            </div>
          </div>
        ` : mode === 'target' ? `
          <div class="form-grid-2">
            <div class="form-group">
              <label>${isTe ? 'కొన్న ధర / అసలు ఖర్చు (Cost Price ₹):' : 'Cost Price (₹):'}</label>
              <input type="number" id="pm-cost" class="form-control" value="1000">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('pm-cost', '500', this)">₹500</button>
                <button type="button" class="preset-pill active" onclick="setPreset('pm-cost', '1000', this)">₹1,000</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-cost', '2500', this)">₹2.5k</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-cost', '10000', this)">₹10k</button>
              </div>
            </div>
            <div class="form-group">
              <label>${isTe ? 'కోరుకున్న ప్రాఫిట్ మార్జిన్ (Desired Margin %):' : 'Desired Profit Margin (%):'}</label>
              <input type="number" id="pm-target-margin" class="form-control" value="25">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('pm-target-margin', '15', this)">15%</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-target-margin', '20', this)">20%</button>
                <button type="button" class="preset-pill active" onclick="setPreset('pm-target-margin', '25', this)">25%</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-target-margin', '35', this)">35%</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-target-margin', '50', this)">50%</button>
              </div>
            </div>
          </div>
        ` : `
          <div class="form-grid-2">
            <div class="form-group">
              <label>${isTe ? 'ముద్రిత ధర (MRP / Original Price ₹):' : 'MRP / Original Price (₹):'}</label>
              <input type="number" id="pm-mrp" class="form-control" value="2499">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('pm-mrp', '499', this)">₹499</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-mrp', '999', this)">₹999</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-mrp', '1999', this)">₹1,999</button>
                <button type="button" class="preset-pill active" onclick="setPreset('pm-mrp', '2499', this)">₹2,499</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-mrp', '4999', this)">₹4,999</button>
              </div>
            </div>
            <div class="form-group">
              <label>${isTe ? 'డిస్కౌంట్ శాతం (Discount %):' : 'Discount Percentage (%):'}</label>
              <input type="number" id="pm-disc-pct" class="form-control" value="30">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('pm-disc-pct', '10', this)">10%</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-disc-pct', '20', this)">20%</button>
                <button type="button" class="preset-pill active" onclick="setPreset('pm-disc-pct', '30', this)">30%</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-disc-pct', '50', this)">50% Flat</button>
                <button type="button" class="preset-pill" onclick="setPreset('pm-disc-pct', '70', this)">70% Off</button>
              </div>
            </div>
          </div>
        `}

        <button class="btn-calc-large" id="btn-run-pm">
          <span>⚡</span> ${mode === 'calc' ? (isTe ? 'లాభం & మార్జిన్ లెక్కించు' : 'Calculate Profit & Margin') : mode === 'target' ? (isTe ? 'టార్గెట్ అమ్మకపు ధర కనుగొను' : 'Find Target Selling Price') : (isTe ? 'డిస్కౌంట్ ధర లెక్కించు' : 'Calculate Sale Price')}
        </button>

        <div id="pm-output" style="margin-top:1.25rem;"></div>
      </div>
    `;

    document.getElementById('tab-pm-calc').onclick = () => { mode = 'calc'; renderUI(); };
    document.getElementById('tab-pm-target').onclick = () => { mode = 'target'; renderUI(); };
    document.getElementById('tab-pm-discount').onclick = () => { mode = 'discount'; renderUI(); };

    document.getElementById('btn-run-pm').onclick = runCalculation;

    // Attach live listeners
    const inputs = container.querySelectorAll('input');
    inputs.forEach(inp => {
      inp.addEventListener('input', runCalculation);
      inp.addEventListener('change', runCalculation);
    });

    runCalculation();
  };

  const runCalculation = () => {
    const outCard = document.getElementById('pm-output');
    if (!outCard) return;

    if (mode === 'calc') {
      const cost = parseFloat(document.getElementById('pm-cost')?.value) || 0;
      const sell = parseFloat(document.getElementById('pm-sell')?.value) || 0;

      const profit = sell - cost;
      const margin = sell > 0 ? (profit / sell) * 100 : 0;
      const markup = cost > 0 ? (profit / cost) * 100 : 0;
      const roi = markup;
      const multiplier = cost > 0 ? (sell / cost).toFixed(2) : '1.00';

      const summary = `📈 AgroCalc - Profit Margin & Markup Report:\n` +
        `-----------------------------------\n` +
        `Cost Price: ${formatCurrency(cost)}\n` +
        `Selling Price: ${formatCurrency(sell)}\n` +
        `👉 Net Profit: ${profit >= 0 ? '+' : ''}${formatCurrency(profit)}\n` +
        `👉 Profit Margin: ${margin.toFixed(2)}% (on Revenue)\n` +
        `👉 Markup: ${markup.toFixed(2)}% (on Cost)\n` +
        `Return on Investment (ROI): ${roi.toFixed(2)}%\n` +
        `Multiplier: ${multiplier}x\n` +
        `-----------------------------------\n` +
        `📲 Calculated on AgroCalc`;

      outCard.innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${profit >= 0 ? '+' : ''}${formatCurrency(profit)} ${isTe ? 'లాభం' : 'Profit'}</div>
          <div class="res-hero-sub">${isTe ? `ఖర్చు: ${formatCurrency(cost)} • అమ్మకం: ${formatCurrency(sell)} | మార్జిన్: ${margin.toFixed(2)}%` : `Cost: ${formatCurrency(cost)} • Selling: ${formatCurrency(sell)} | Margin: ${margin.toFixed(2)}%`}</div>
        </div>

        <div class="breakdown-table-card">
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'కొన్న ధర (Cost Price)' : 'Cost Price (₹)'}</span>
            <span class="breakdown-row-val">${formatCurrency(cost)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'అమ్మిన ధర (Selling Price)' : 'Selling Price (₹)'}</span>
            <span class="breakdown-row-val">${formatCurrency(sell)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'నికర లాభం (Net Profit)' : 'Net Profit Amount'}</span>
            <span class="breakdown-row-val" style="color:${profit >= 0 ? '#10b981' : '#ef4444'};">${profit >= 0 ? '+' : ''}${formatCurrency(profit)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'ప్రాఫిట్ మార్జిన్ (Profit Margin %)' : 'Profit Margin (on Revenue)'}</span>
            <span class="breakdown-row-val" style="color:var(--primary);">${margin.toFixed(2)}%</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'మార్కప్ శాతం (Markup %)' : 'Markup (on Cost Price)'}</span>
            <span class="breakdown-row-val" style="color:#10b981;">${markup.toFixed(2)}%</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'పెట్టుబడిపై రాబడి (ROI)' : 'Return on Investment (ROI)'}</span>
            <span class="breakdown-row-val">${roi.toFixed(2)}%</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'ధర గుణకం (Revenue Multiplier)' : 'Revenue Multiplier'}</span>
            <span class="breakdown-row-val">${multiplier}x</span>
          </div>
        </div>

        <div class="tool-action-trio">
          <button class="btn-action-save" id="pm-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
          <button class="btn-action-copy" id="pm-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
          <button class="btn-action-whatsapp" id="pm-btn-whatsapp">💬 WhatsApp</button>
        </div>
      `;

      document.getElementById('pm-btn-save').onclick = () => saveHistory(`Margin: ${cost} ➔ ${sell}`, `Profit: ${formatCurrency(profit)} (${margin.toFixed(1)}%)`);
      document.getElementById('pm-btn-copy').onclick = () => copyText(summary);
      document.getElementById('pm-btn-whatsapp').onclick = () => shareWhatsApp(summary);

    } else if (mode === 'target') {
      const cost = parseFloat(document.getElementById('pm-cost')?.value) || 0;
      const targetMargin = parseFloat(document.getElementById('pm-target-margin')?.value) || 0;

      const targetRatio = targetMargin / 100;
      if (!Number.isFinite(cost) || cost <= 0 || !Number.isFinite(targetRatio) || targetRatio >= 1 ||
          !Number.isFinite(cost / (1 - targetRatio))) {
        outCard.textContent = isTe ? 'ధనాత్మక ఖర్చు, 100% కంటే తక్కువ మార్జిన్ నమోదు చేయండి.' : 'Enter a positive cost and a target margin below 100%.';
        return;
      }
      const reqSellPrice = cost / (1 - targetRatio);
      const profit = reqSellPrice - cost;
      const markup = cost > 0 ? (profit / cost) * 100 : 0;

      const summary = `🎯 AgroCalc - Target Margin Strategy:\n` +
        `-----------------------------------\n` +
        `Base Cost Price: ${formatCurrency(cost)}\n` +
        `Target Profit Margin: ${targetMargin}%\n` +
        `👉 Recommended Selling Price: ${formatCurrency(reqSellPrice)}\n` +
        `👉 Expected Net Profit: +${formatCurrency(profit)}\n` +
        `Equivalent Markup: ${markup.toFixed(2)}%\n` +
        `-----------------------------------\n` +
        `📲 Calculated on AgroCalc`;

      outCard.innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${formatCurrency(reqSellPrice)}</div>
          <div class="res-hero-sub">${isTe ? `టార్గెట్ మార్జిన్: ${targetMargin}% • ఆశించిన లాభం: ${formatCurrency(profit)}` : `Target Margin: ${targetMargin}% • Expected Profit: +${formatCurrency(profit)}`}</div>
        </div>

        <div class="breakdown-table-card">
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'కొన్న ధర (Base Cost Price)' : 'Base Cost Price'}</span>
            <span class="breakdown-row-val">${formatCurrency(cost)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'కోరుకున్న మార్జిన్ (Target Margin)' : 'Target Profit Margin'}</span>
            <span class="breakdown-row-val" style="color:var(--primary);">${targetMargin.toFixed(2)}%</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'సిఫార్సు అమ్మకపు ధర (Selling Price)' : 'Recommended Selling Price'}</span>
            <span class="breakdown-row-val" style="color:#10b981;">${formatCurrency(reqSellPrice)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'లభించే లాభం (Gross Profit)' : 'Expected Profit Amount'}</span>
            <span class="breakdown-row-val" style="color:#10b981;">+${formatCurrency(profit)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'సమానమైన మార్కప్ శాతం' : 'Equivalent Markup on Cost'}</span>
            <span class="breakdown-row-val">${markup.toFixed(2)}%</span>
          </div>
        </div>

        <div class="tool-action-trio">
          <button class="btn-action-save" id="pmt-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
          <button class="btn-action-copy" id="pmt-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
          <button class="btn-action-whatsapp" id="pmt-btn-whatsapp">💬 WhatsApp</button>
        </div>
      `;

      document.getElementById('pmt-btn-save').onclick = () => saveHistory(`Target Margin: ${targetMargin}% on ${formatCurrency(cost)}`, `Sell @ ${formatCurrency(reqSellPrice)}`);
      document.getElementById('pmt-btn-copy').onclick = () => copyText(summary);
      document.getElementById('pmt-btn-whatsapp').onclick = () => shareWhatsApp(summary);

    } else {
      const mrp = parseFloat(document.getElementById('pm-mrp')?.value) || 0;
      const discPct = parseFloat(document.getElementById('pm-disc-pct')?.value) || 0;

      const discount = calculateDiscountPrice(mrp, discPct);
      if (!discount) {
        outCard.textContent = isTe ? 'ధర, 0% నుండి 100% వరకు తగ్గింపు నమోదు చేయండి.' : 'Enter a non-negative price and a discount from 0% to 100%.';
        return;
      }
      const { payable: finalPrice, saved: discountAmt } = discount;

      const summary = `🏷️ AgroCalc - Shopping Discount Breakdown:\n` +
        `-----------------------------------\n` +
        `Original MRP: ${formatCurrency(mrp)}\n` +
        `Discount: ${discPct}% Off (-${formatCurrency(discountAmt)})\n` +
        `👉 Final Price to Pay: ${formatCurrency(finalPrice)}\n` +
        `👉 Total Savings: ${formatCurrency(discountAmt)}\n` +
        `-----------------------------------\n` +
        `📲 Calculated on AgroCalc`;

      outCard.innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${formatCurrency(finalPrice)}</div>
          <div class="res-hero-sub">${isTe ? `అసలు ధర: ${formatCurrency(mrp)} • ఆదా: ${formatCurrency(discountAmt)} (${discPct}% Off)` : `Original: ${formatCurrency(mrp)} • Saved: ${formatCurrency(discountAmt)} (${discPct}% Off)`}</div>
        </div>

        <div class="breakdown-table-card">
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'అసలు ముద్రిత ధర (MRP)' : 'Original MRP Price'}</span>
            <span class="breakdown-row-val">${formatCurrency(mrp)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'డిస్కౌంట్ శాతం' : 'Discount Rate'}</span>
            <span class="breakdown-row-val" style="color:var(--primary);">${discPct}% Off</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'మీరు ఆదా చేసిన మొత్తం' : 'You Save (Discount)'}</span>
            <span class="breakdown-row-val" style="color:#10b981;">-${formatCurrency(discountAmt)}</span>
          </div>
          <div class="breakdown-table-row">
            <span class="breakdown-row-label">${isTe ? 'తుది చెల్లింపు ధర' : 'Final Amount to Pay'}</span>
            <span class="breakdown-row-val" style="color:#10b981;">${formatCurrency(finalPrice)}</span>
          </div>
        </div>

        <div class="tool-action-trio">
          <button class="btn-action-save" id="pmd-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
          <button class="btn-action-copy" id="pmd-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
          <button class="btn-action-whatsapp" id="pmd-btn-whatsapp">💬 WhatsApp</button>
        </div>
      `;

      document.getElementById('pmd-btn-save').onclick = () => saveHistory(`Discount: ${discPct}% on ${formatCurrency(mrp)}`, `Final: ${formatCurrency(finalPrice)}`);
      document.getElementById('pmd-btn-copy').onclick = () => copyText(summary);
      document.getElementById('pmd-btn-whatsapp').onclick = () => shareWhatsApp(summary);
    }
  };

  renderUI();
}

// New Tools: Speed & Velocity Suite, Digital Storage, Temperature Converter, Liquid & Volume Converter

// ===================================================================
// 10. SPEED & VELOCITY SUITE (UNIT CONVERTER + TRIP & PACE ENGINE)
// ===================================================================
function renderSpeedTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🚀 వేగం, దూరం, సమయం & పేస్ కాలిక్యులేటర్' : '🚀 Speed, Velocity, Distance & Pace Suite'}</h3>
        <p>${isTe ? 'KM/H, M/S, MPH, నాట్స్, Mach కొలతల మార్పిడి మరియు ప్రయాణ సమయం, దూరం, రన్నింగ్ పేస్ లెక్కింపు.' : 'Instant multi-unit speed & velocity converter, plus travel duration, required speed, distance, and running pace calculator.'}</p>
      </div>

      <!-- Mode Tabs -->
      <div class="mode-tabs-container" style="display:flex; gap:0.5rem; margin-bottom:1.25rem;">
        <button class="mode-tab-btn active" id="tab-sp-conv" style="flex:1; padding:0.6rem 1rem; border-radius:8px; border:1px solid var(--border-color); background:var(--primary-color); color:#fff; font-weight:600; cursor:pointer;">
          🏎️ ${isTe ? 'వేగం కొలతల మార్పిడి' : 'Speed Unit Converter'}
        </button>
        <button class="mode-tab-btn" id="tab-sp-trip" style="flex:1; padding:0.6rem 1rem; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-surface); color:var(--text-main); font-weight:600; cursor:pointer;">
          🧭 ${isTe ? 'ప్రయాణ సమయం & పేస్' : 'Travel Time & Pace'}
        </button>
      </div>

      <!-- SECTION 1: UNIT CONVERTER -->
      <div id="sp-conv-section">
        <div class="form-grid-2">
          <div class="form-group">
            <label>${isTe ? 'వేగం విలువ (Speed Value):' : 'Speed Value:'}</label>
            <input type="number" step="any" id="sp-val" class="form-control" value="60">
            <div class="preset-row">
              <button type="button" class="preset-pill" onclick="setPreset('sp-val', '5', this)">🚶 Walk (5)</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-val', '20', this)">🚲 Cycle (20)</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-val', '40', this)">🛵 City (40)</button>
              <button type="button" class="preset-pill active" onclick="setPreset('sp-val', '60', this)">🚗 Car (60)</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-val', '100', this)">🛣️ Highway (100)</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-val', '130', this)">🚄 Train (130)</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-val', '900', this)">✈️ Flight (900)</button>
            </div>
          </div>

          <div class="form-group">
            <label>${isTe ? 'యూనిట్ (Source Unit):' : 'Source Unit:'}</label>
            <select id="sp-unit" class="select-control">
              <option value="kmh" selected>km/h (Kilometers per Hour)</option>
              <option value="ms">m/s (Meters per Second)</option>
              <option value="mph">mph (Miles per Hour)</option>
              <option value="kn">knots (Nautical Miles / Knots)</option>
              <option value="fts">ft/s (Feet per Second)</option>
              <option value="mach">Mach (Speed of Sound - 1225 km/h)</option>
            </select>
          </div>
        </div>

        <button class="btn-calc-large" id="btn-sp-conv">
          <span>⚡</span> ${isTe ? 'అన్ని వేగ కొలతలు మార్చు' : 'Convert Across All Speed Units'}
        </button>

        <!-- Unit Converter Output Grid -->
        <div class="output-card" id="sp-conv-out" style="display:none; margin-top:1.25rem;">
          <div class="output-hero">
            <span class="output-hero-label" id="sp-conv-hero-label">${isTe ? 'కిలోమీటర్లు/గంట (Kilometers/Hour)' : 'Kilometers per Hour (km/h)'}</span>
            <span class="output-hero-val" id="sp-conv-hero-val">60.00 km/h</span>
          </div>

          <div class="output-breakdown-grid" id="sp-conv-grid">
            <!-- Dynamically populated -->
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="sp-conv-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="sp-conv-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          </div>
        </div>
      </div>

      <!-- SECTION 2: TRIP DISTANCE, DURATION & PACE -->
      <div id="sp-trip-section" style="display:none;">
        <div class="form-group">
          <label><strong>${isTe ? 'లెక్కింపు విధానం (Calculation Mode):' : 'Calculation Mode:'}</strong></label>
          <select id="sp-trip-mode" class="select-control">
            <option value="time" selected>${isTe ? 'సమయం కనుగొను (దూరం + వేగం ఇచ్చి)' : 'Find Travel Duration (given Distance & Speed)'}</option>
            <option value="speed">${isTe ? 'అవసరమైన వేగం కనుగొను (దూరం + సమయం ఇచ్చి)' : 'Find Required Speed (given Distance & Duration)'}</option>
            <option value="dist">${isTe ? 'దూరం కనుగొను (వేగం + సమయం ఇచ్చి)' : 'Find Distance (given Speed & Duration)'}</option>
          </select>
        </div>

        <div class="form-grid-3">
          <div class="form-group" id="grp-sp-dist">
            <label>${isTe ? 'దూరం (Distance - KM):' : 'Distance (KM):'}</label>
            <input type="number" step="any" id="sp-trip-dist" class="form-control" value="145">
            <div class="preset-row">
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-dist', '5', this)">5K Run</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-dist', '21.1', this)">Half Marathon</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-dist', '42.2', this)">Full Marathon</button>
              <button type="button" class="preset-pill active" onclick="setPreset('sp-trip-dist', '145', this)">HYD-WGL (145km)</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-dist', '275', this)">HYD-BZA (275km)</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-dist', '570', this)">HYD-BLR (570km)</button>
            </div>
          </div>

          <div class="form-group" id="grp-sp-speed">
            <label>${isTe ? 'వేగం (Speed - KM/H):' : 'Speed (KM/H):'}</label>
            <input type="number" step="any" id="sp-trip-speed" class="form-control" value="65">
            <div class="preset-row">
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-speed', '5', this)">Walk 5</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-speed', '12', this)">Run 12</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-speed', '40', this)">City 40</button>
              <button type="button" class="preset-pill active" onclick="setPreset('sp-trip-speed', '65', this)">Drive 65</button>
              <button type="button" class="preset-pill" onclick="setPreset('sp-trip-speed', '90', this)">Express 90</button>
            </div>
          </div>

          <div class="form-group" id="grp-sp-time" style="display:none;">
            <label>${isTe ? 'ప్రయాణ సమయం (గంటలు & నిమిషాలు):' : 'Duration (Hours & Minutes):'}</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" id="sp-trip-hours" class="form-control" placeholder="Hours" value="2">
              <input type="number" id="sp-trip-mins" class="form-control" placeholder="Mins" value="15">
            </div>
          </div>

          <div class="form-group" id="grp-sp-mileage">
            <label>${isTe ? 'మైలేజ్ (Mileage - KM/L, ఐచ్ఛికం):' : 'Vehicle Mileage (KM/L, Optional):'}</label>
            <input type="number" step="any" id="sp-trip-mileage" class="form-control" value="18">
          </div>
        </div>

        <button class="btn-calc-large" id="btn-sp-trip">
          <span>⚡</span> ${isTe ? 'ప్రయాణ వివరాలు లెక్కించు' : 'Calculate Travel & Pace Details'}
        </button>

        <!-- Trip Output Card -->
        <div class="output-card" id="sp-trip-out" style="display:none; margin-top:1.25rem;">
          <div class="output-hero">
            <span class="output-hero-label" id="sp-trip-hero-label">${isTe ? 'పట్టే సమయం (Travel Duration)' : 'Estimated Travel Duration'}</span>
            <span class="output-hero-val" id="sp-trip-hero-val">2 hrs 14 mins</span>
            <div style="font-size:0.95rem; font-weight:600; color:var(--text-muted); margin-top:0.35rem;" id="sp-trip-hero-sub">
              145 KM @ 65 KM/H
            </div>
          </div>

          <div class="output-breakdown-grid">
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'రన్నింగ్ పేస్ (Pace min/km)' : 'Pace (min/km)'}</span>
              <span class="breakdown-val" id="sp-trip-pace-km">0:55 min/km</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'రన్నింగ్ పేస్ (Pace min/mile)' : 'Pace (min/mile)'}</span>
              <span class="breakdown-val" id="sp-trip-pace-mi">1:29 min/mi</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'అంచనా ఇంధనం (Fuel Needed)' : 'Estimated Fuel Needed'}</span>
              <span class="breakdown-val" id="sp-trip-fuel">8.06 Liters</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'మైళ్ళు (Miles Covered)' : 'Miles Covered'}</span>
              <span class="breakdown-val" id="sp-trip-miles">90.1 Miles</span>
            </div>
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="sp-trip-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="sp-trip-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // Tab switching
  const tabConv = document.getElementById('tab-sp-conv');
  const tabTrip = document.getElementById('tab-sp-trip');
  const secConv = document.getElementById('sp-conv-section');
  const secTrip = document.getElementById('sp-trip-section');

  tabConv.addEventListener('click', () => {
    tabConv.style.background = 'var(--primary-color)';
    tabConv.style.color = '#fff';
    tabTrip.style.background = 'var(--bg-surface)';
    tabTrip.style.color = 'var(--text-main)';
    secConv.style.display = 'block';
    secTrip.style.display = 'none';
  });

  tabTrip.addEventListener('click', () => {
    tabTrip.style.background = 'var(--primary-color)';
    tabTrip.style.color = '#fff';
    tabConv.style.background = 'var(--bg-surface)';
    tabConv.style.color = 'var(--text-main)';
    secConv.style.display = 'none';
    secTrip.style.display = 'block';
  });

  // SECTION 1: UNIT CONVERSION LOGIC
  const runConv = () => {
    const val = parseFloat(document.getElementById('sp-val').value) || 0;
    const unit = document.getElementById('sp-unit').value;

    // Normalize to KM/H
    let kmh = 0;
    if (unit === 'kmh') kmh = val;
    else if (unit === 'ms') kmh = val * 3.6;
    else if (unit === 'mph') kmh = val / 0.621371;
    else if (unit === 'kn') kmh = val / 0.539957;
    else if (unit === 'fts') kmh = val / 0.911344;
    else if (unit === 'mach') kmh = val * 1225.044;

    const ms = kmh / 3.6;
    const mph = kmh * 0.621371;
    const kn = kmh * 0.539957;
    const fts = kmh * 0.911344;
    const mach = kmh / 1225.044;

    let paceKmStr = '—';
    let paceMiStr = '—';
    if (kmh > 0) {
      const pKmTotal = 60 / kmh;
      const pKmMin = Math.floor(pKmTotal);
      const pKmSec = Math.round((pKmTotal - pKmMin) * 60);
      paceKmStr = `${pKmMin}:${pKmSec < 10 ? '0' : ''}${pKmSec} min/km`;

      const pMiTotal = pKmTotal * 1.60934;
      const pMiMin = Math.floor(pMiTotal);
      const pMiSec = Math.round((pMiTotal - pMiMin) * 60);
      paceMiStr = `${pMiMin}:${pMiSec < 10 ? '0' : ''}${pMiSec} min/mile`;
    }

    document.getElementById('sp-conv-hero-val').textContent = `${kmh.toLocaleString('en-IN', { maximumFractionDigits: 2 })} km/h`;
    document.getElementById('sp-conv-hero-label').textContent = isTe ? 'కిలోమీటర్లు/గంట (Kilometers per Hour)' : 'Kilometers per Hour (km/h)';

    const grid = document.getElementById('sp-conv-grid');
    grid.innerHTML = `
      <div class="breakdown-item">
        <span class="breakdown-label">Meters per Second (m/s)</span>
        <span class="breakdown-val">${ms.toFixed(2)} m/s</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Miles per Hour (mph)</span>
        <span class="breakdown-val">${mph.toFixed(2)} mph</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Knots (kn / Nautical MPH)</span>
        <span class="breakdown-val">${kn.toFixed(2)} knots</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Feet per Second (ft/s)</span>
        <span class="breakdown-val">${fts.toFixed(2)} ft/s</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Mach (Speed of Sound)</span>
        <span class="breakdown-val">Mach ${mach.toFixed(4)}</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Running Pace (min/km)</span>
        <span class="breakdown-val">${paceKmStr}</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Running Pace (min/mile)</span>
        <span class="breakdown-val">${paceMiStr}</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">100m Dash Sprint Time</span>
        <span class="breakdown-val">${ms > 0 ? (100 / ms).toFixed(2) + ' sec' : '—'}</span>
      </div>
    `;

    document.getElementById('sp-conv-out').style.display = 'block';

    const slip = `🚀 AgroCalc - Speed & Velocity Conversion:\n` +
      `-----------------------------------\n` +
      `Input: ${val} ${unit}\n` +
      `👉 km/h: ${kmh.toFixed(2)} km/h\n` +
      `👉 m/s: ${ms.toFixed(2)} m/s\n` +
      `👉 mph: ${mph.toFixed(2)} mph\n` +
      `👉 Knots: ${kn.toFixed(2)} kn\n` +
      `👉 Feet/sec: ${fts.toFixed(2)} ft/s\n` +
      `👉 Mach: ${mach.toFixed(4)}\n` +
      `👉 Pace: ${paceKmStr} | ${paceMiStr}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('sp-conv-copy').onclick = () => copyText(slip);
    document.getElementById('sp-conv-share').onclick = () => shareWhatsApp(slip);
  };

  document.getElementById('btn-sp-conv').addEventListener('click', runConv);
  document.getElementById('sp-val').addEventListener('input', runConv);
  document.getElementById('sp-unit').addEventListener('change', runConv);

  // SECTION 2: TRIP LOGIC
  const tripModeSelect = document.getElementById('sp-trip-mode');
  const grpDist = document.getElementById('grp-sp-dist');
  const grpSpeed = document.getElementById('grp-sp-speed');
  const grpTime = document.getElementById('grp-sp-time');

  tripModeSelect.addEventListener('change', () => {
    const m = tripModeSelect.value;
    if (m === 'time') {
      grpDist.style.display = 'block';
      grpSpeed.style.display = 'block';
      grpTime.style.display = 'none';
    } else if (m === 'speed') {
      grpDist.style.display = 'block';
      grpSpeed.style.display = 'none';
      grpTime.style.display = 'block';
    } else if (m === 'dist') {
      grpDist.style.display = 'none';
      grpSpeed.style.display = 'block';
      grpTime.style.display = 'block';
    }
  });

  const runTrip = () => {
    const mode = tripModeSelect.value;
    const mileage = parseFloat(document.getElementById('sp-trip-mileage').value) || 0;

    let dist = parseFloat(document.getElementById('sp-trip-dist').value) || 0;
    let speed = parseFloat(document.getElementById('sp-trip-speed').value) || 0;
    const inH = parseFloat(document.getElementById('sp-trip-hours').value) || 0;
    const inM = parseFloat(document.getElementById('sp-trip-mins').value) || 0;
    let totalHours = inH + (inM / 60);

    if (mode === 'time') {
      totalHours = speed > 0 ? (dist / speed) : 0;
    } else if (mode === 'speed') {
      speed = totalHours > 0 ? (dist / totalHours) : 0;
    } else if (mode === 'dist') {
      dist = speed * totalHours;
    }

    const h = Math.floor(totalHours);
    const m = Math.round((totalHours - h) * 60);
    const paceMin = speed > 0 ? (60 / speed) : 0;
    const paceMinTotal = Math.floor(paceMin);
    const paceSecTotal = Math.round((paceMin - paceMinTotal) * 60);
    const paceMi = paceMin * 1.60934;
    const paceMiMin = Math.floor(paceMi);
    const paceMiSec = Math.round((paceMi - paceMiMin) * 60);

    const fuelLiters = (mileage > 0 && dist > 0) ? (dist / mileage) : 0;
    const miles = dist * 0.621371;

    const heroLabel = document.getElementById('sp-trip-hero-label');
    const heroVal = document.getElementById('sp-trip-hero-val');
    const heroSub = document.getElementById('sp-trip-hero-sub');

    if (mode === 'time') {
      heroLabel.textContent = isTe ? 'పట్టే సమయం (Travel Duration)' : 'Estimated Travel Duration';
      heroVal.textContent = `${h} hrs ${m} mins`;
      heroSub.textContent = `${dist.toLocaleString('en-IN')} KM @ ${speed.toFixed(1)} KM/H`;
    } else if (mode === 'speed') {
      heroLabel.textContent = isTe ? 'అవసరమైన సగటు వేగం (Required Speed)' : 'Required Average Speed';
      heroVal.textContent = `${speed.toFixed(1)} KM/H`;
      heroSub.textContent = `${dist.toLocaleString('en-IN')} KM in ${inH}h ${inM}m (${(speed * 0.621371).toFixed(1)} mph)`;
    } else {
      heroLabel.textContent = isTe ? 'పూర్తయ్యే దూరం (Distance Covered)' : 'Distance Covered';
      heroVal.textContent = `${dist.toFixed(1)} KM`;
      heroSub.textContent = `${speed.toFixed(1)} KM/H for ${inH}h ${inM}m (${miles.toFixed(1)} Miles)`;
    }

    document.getElementById('sp-trip-pace-km').textContent = `${paceMinTotal}:${paceSecTotal < 10 ? '0' : ''}${paceSecTotal} min/km`;
    document.getElementById('sp-trip-pace-mi').textContent = `${paceMiMin}:${paceMiSec < 10 ? '0' : ''}${paceMiSec} min/mi`;
    document.getElementById('sp-trip-fuel').textContent = fuelLiters > 0 ? `${fuelLiters.toFixed(2)} Liters` : '—';
    document.getElementById('sp-trip-miles').textContent = `${miles.toFixed(1)} Miles`;

    document.getElementById('sp-trip-out').style.display = 'block';

    const slip = `🧭 AgroCalc - Trip, Travel Time & Pace:\n` +
      `-----------------------------------\n` +
      `Distance: ${dist.toFixed(1)} KM (${miles.toFixed(1)} Miles)\n` +
      `Speed: ${speed.toFixed(1)} KM/H\n` +
      `👉 Duration: ${h} Hours ${m} Minutes\n` +
      `Pace: ${paceMinTotal}:${paceSecTotal < 10 ? '0' : ''}${paceSecTotal} min/km (${paceMiMin}:${paceMiSec < 10 ? '0' : ''}${paceMiSec} min/mi)\n` +
      (fuelLiters > 0 ? `Fuel Required (@ ${mileage} km/l): ${fuelLiters.toFixed(2)} Liters\n` : '') +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('sp-trip-copy').onclick = () => copyText(slip);
    document.getElementById('sp-trip-share').onclick = () => shareWhatsApp(slip);
  };

  document.getElementById('btn-sp-trip').addEventListener('click', runTrip);
  runConv();
}

// ===================================================================
// 10A. DIGITAL STORAGE (DATA) CONVERTER & DOWNLOAD TIME SUITE
// ===================================================================
function renderStorageTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🔄 డిజిటల్ స్టోరేజ్ & డేటా కన్వర్టర్' : '🔄 Digital Storage & Data Converter'}</h3>
        <p>${isTe ? 'Bits, Bytes, KB, MB, GB, TB, PB (డెసిమల్ vs బైనరీ 1024), ఇంటర్నెట్ డౌన్‌లోడ్ సమయం మరియు డైలీ డేటా ప్యాక్ బడ్జెట్.' : 'Convert standard data units with high-precision Decimal (SI 1000) & Binary (IEC 1024) standards, download/upload time estimator, and daily telecom data pack tracker.'}</p>
      </div>

      <!-- Mode Tabs -->
      <div class="mode-tabs-container" style="display:flex; gap:0.5rem; margin-bottom:1.25rem;">
        <button class="mode-tab-btn active" id="tab-st-conv" style="flex:1; padding:0.6rem 0.5rem; border-radius:8px; border:1px solid var(--border-color); background:var(--primary-color); color:#fff; font-weight:600; font-size:0.85rem; cursor:pointer;">
          💾 ${isTe ? 'డేటా యూనిట్ మార్పిడి' : 'Storage Converter'}
        </button>
        <button class="mode-tab-btn" id="tab-st-down" style="flex:1; padding:0.6rem 0.5rem; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-surface); color:var(--text-main); font-weight:600; font-size:0.85rem; cursor:pointer;">
          ⚡ ${isTe ? 'డౌన్‌లోడ్ సమయం' : 'Download Time'}
        </button>
        <button class="mode-tab-btn" id="tab-st-pack" style="flex:1; padding:0.6rem 0.5rem; border-radius:8px; border:1px solid var(--border-color); background:var(--bg-surface); color:var(--text-main); font-weight:600; font-size:0.85rem; cursor:pointer;">
          📱 ${isTe ? 'డైలీ డేటా ప్యాక్' : 'Daily Data Pack'}
        </button>
      </div>

      <!-- SECTION 1: STORAGE CONVERTER -->
      <div id="st-conv-sec">
        <!-- Standard Toggle (Decimal 1000 vs Binary 1024) -->
        <div class="surface-subtle" style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.5rem; margin-bottom:1rem; padding:0.5rem 0.75rem;">
          <span style="font-weight:600; font-size:0.85rem;">
            ${isTe ? 'లెక్కించే ప్రమాణం (Standard System):' : 'Calculation Standard:'}
          </span>
          <div style="display:flex; gap:0.35rem;">
            <button type="button" id="btn-st-dec" class="preset-pill active" style="font-weight:600;">Decimal (1000 SI)</button>
            <button type="button" id="btn-st-bin" class="preset-pill" style="font-weight:600;">Binary (1024 IEC)</button>
          </div>
        </div>

        <div class="form-grid-2">
          <div class="form-group">
            <label>${isTe ? 'డేటా విలువ (Storage Amount):' : 'Storage Amount:'}</label>
            <input type="number" step="any" id="st-val" class="form-control" value="64">
            <div class="preset-row">
              <button type="button" class="preset-pill" onclick="setPreset('st-val', '5', this)">5 MB Photo</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-val', '1.5', this)">1.5 GB Movie</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-val', '8', this)">8 GB RAM</button>
              <button type="button" class="preset-pill active" onclick="setPreset('st-val', '64', this)">64 GB Phone</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-val', '512', this)">512 GB SSD</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-val', '1', this)">1 TB HDD</button>
            </div>
          </div>

          <div class="form-group">
            <label>${isTe ? 'యూనిట్ (Unit):' : 'Source Unit:'}</label>
            <select id="st-unit" class="select-control">
              <option value="b">Bits (b)</option>
              <option value="B">Bytes (B)</option>
              <option value="KB">Kilobytes (KB / KiB)</option>
              <option value="MB">Megabytes (MB / MiB)</option>
              <option value="GB" selected>Gigabytes (GB / GiB)</option>
              <option value="TB">Terabytes (TB / TiB)</option>
              <option value="PB">Petabytes (PB / PiB)</option>
            </select>
          </div>
        </div>

        <button class="btn-calc-large" id="btn-st-conv">
          <span>⚡</span> ${isTe ? 'అన్ని స్టోరేజ్ యూనిట్లలోకి మార్చు' : 'Convert Digital Storage Units'}
        </button>

        <!-- Storage Output -->
        <div class="output-card" id="st-conv-out" style="display:none; margin-top:1.25rem;">
          <div class="output-hero">
            <span class="output-hero-label" id="st-hero-label">Gigabytes (GB)</span>
            <span class="output-hero-val" id="st-hero-val">64 GB</span>
            <div style="font-size:0.9rem; color:var(--text-muted); margin-top:0.35rem;" id="st-hero-sub">
              64,000,000,000 Bytes (Decimal SI)
            </div>
          </div>

          <div class="output-breakdown-grid" id="st-conv-grid">
            <!-- Dynamically populated -->
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="st-conv-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="st-conv-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          </div>
        </div>
      </div>

      <!-- SECTION 2: DOWNLOAD & UPLOAD TIME -->
      <div id="st-down-sec" style="display:none;">
        <div class="form-grid-2">
          <div class="form-group">
            <label>${isTe ? 'ఫైల్ పరిమాణం (File Size):' : 'File Size:'}</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" step="any" id="st-down-size" class="form-control" value="5">
              <select id="st-down-size-unit" class="select-control" style="max-width:90px;">
                <option value="MB">MB</option>
                <option value="GB" selected>GB</option>
                <option value="TB">TB</option>
              </select>
            </div>
            <div class="preset-row">
              <button type="button" class="preset-pill" onclick="setPreset('st-down-size', '100', this)">100 MB App</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-down-size', '1.5', this)">1.5 GB 1080p</button>
              <button type="button" class="preset-pill active" onclick="setPreset('st-down-size', '5', this)">5 GB HD Game</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-down-size', '25', this)">25 GB 4K</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-down-size', '70', this)">70 GB GTA V</button>
            </div>
          </div>

          <div class="form-group">
            <label>${isTe ? 'ఇంటర్నెట్ వేగం (Connection Speed):' : 'Internet Connection Speed:'}</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" step="any" id="st-down-speed" class="form-control" value="100">
              <select id="st-down-speed-unit" class="select-control" style="max-width:110px;">
                <option value="Mbps" selected>Mbps</option>
                <option value="Gbps">Gbps</option>
                <option value="MBps">MB/s</option>
                <option value="Kbps">Kbps</option>
              </select>
            </div>
            <div class="preset-row">
              <button type="button" class="preset-pill" onclick="setPreset('st-down-speed', '25', this)">4G (25 Mbps)</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-down-speed', '40', this)">Broadband (40)</button>
              <button type="button" class="preset-pill active" onclick="setPreset('st-down-speed', '100', this)">Fiber (100)</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-down-speed', '150', this)">5G (150 Mbps)</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-down-speed', '300', this)">Fiber (300)</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-down-speed', '1000', this)">1 Gbps</button>
            </div>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:0.5rem; margin-top:0.5rem; margin-bottom:1rem;">
          <input type="checkbox" id="st-down-overhead" checked style="width:18px; height:18px; cursor:pointer;">
          <label for="st-down-overhead" style="font-size:0.85rem; cursor:pointer; margin-bottom:0;">
            ${isTe ? 'నిజమైన ఇంటర్నెట్ ఓవర్‌హెడ్ (10% TCP/IP Overhead) కలపండి' : 'Apply realistic network transmission overhead (~10%)'}
          </label>
        </div>

        <button class="btn-calc-large" id="btn-st-down">
          <span>⚡</span> ${isTe ? 'డౌన్‌లోడ్ & అప్‌లోడ్ సమయం లెక్కించు' : 'Calculate Download & Upload Time'}
        </button>

        <div class="output-card" id="st-down-out" style="display:none; margin-top:1.25rem;">
          <div class="output-hero">
            <span class="output-hero-label">${isTe ? 'పట్టే సమయం (Estimated Download Time)' : 'Estimated Download Time'}</span>
            <span class="output-hero-val" id="st-down-hero-val">7 mins 24 secs</span>
            <div style="font-size:0.9rem; color:var(--text-muted); margin-top:0.35rem;" id="st-down-hero-sub">
              5 GB @ 100 Mbps (Effective ~11.25 MB/s)
            </div>
          </div>

          <div class="output-breakdown-grid">
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'నిజమైన డౌన్‌లోడ్ వేగం (Real Speed)' : 'Actual Transfer Rate'}</span>
              <span class="breakdown-val" id="st-down-mbs">11.25 MB/sec</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'మొత్తం బదిలీ బిట్స్ (Total Bits)' : 'Total File Bits'}</span>
              <span class="breakdown-val" id="st-down-bits">40,000 Megabits</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'సమాన అప్‌లోడ్ సమయం (Upload Time)' : 'Estimated Upload Time'}</span>
              <span class="breakdown-val" id="st-down-upload">7 mins 24 secs</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'నెట్‌వర్క్ సామర్థ్యం (Efficiency)' : 'Efficiency Profile'}</span>
              <span class="breakdown-val">90% Real-World TCP</span>
            </div>
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="st-down-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="st-down-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          </div>
        </div>
      </div>

      <!-- SECTION 3: DAILY DATA PACK BUDGET -->
      <div id="st-pack-sec" style="display:none;">
        <div class="form-grid-2">
          <div class="form-group">
            <label>${isTe ? 'రోజువారీ డేటా ప్యాక్ (Daily Allowance):' : 'Daily Data Allowance:'}</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" step="any" id="st-pack-allow" class="form-control" value="2.0">
              <select id="st-pack-allow-unit" class="select-control" style="max-width:90px;">
                <option value="GB" selected>GB</option>
                <option value="MB">MB</option>
              </select>
            </div>
            <div class="preset-row">
              <button type="button" class="preset-pill" onclick="setPreset('st-pack-allow', '1.0', this)">1.0 GB</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-pack-allow', '1.5', this)">1.5 GB</button>
              <button type="button" class="preset-pill active" onclick="setPreset('st-pack-allow', '2.0', this)">2.0 GB</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-pack-allow', '2.5', this)">2.5 GB</button>
              <button type="button" class="preset-pill" onclick="setPreset('st-pack-allow', '3.0', this)">3.0 GB</button>
            </div>
          </div>

          <div class="form-group">
            <label>${isTe ? 'ఇప్పటివరకు వాడిన డేటా (Used So Far):' : 'Data Consumed So Far Today:'}</label>
            <div style="display:flex; gap:0.5rem;">
              <input type="number" step="any" id="st-pack-used" class="form-control" value="850">
              <select id="st-pack-used-unit" class="select-control" style="max-width:90px;">
                <option value="MB" selected>MB</option>
                <option value="GB">GB</option>
              </select>
            </div>
          </div>
        </div>

        <button class="btn-calc-large" id="btn-st-pack">
          <span>⚡</span> ${isTe ? 'మిగిలిన డేటా & గంటల బడ్జెట్ లెక్కించు' : 'Calculate Remaining Data & Safe Hourly Limit'}
        </button>

        <div class="output-card" id="st-pack-out" style="display:none; margin-top:1.25rem;">
          <div class="output-hero">
            <span class="output-hero-label">${isTe ? 'మిగిలిన డేటా (Remaining Data Today)' : 'Remaining Data Today'}</span>
            <span class="output-hero-val" id="st-pack-rem-val">1.15 GB</span>
            <div style="font-size:0.9rem; color:var(--text-muted); margin-top:0.35rem;" id="st-pack-rem-sub">
              1,150 MB left until 12:00 AM Midnight Reset
            </div>
          </div>

          <div class="output-breakdown-grid">
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'మిడ్‌నైట్ వరకు మిగిలిన సమయం' : 'Hours Left Until Reset'}</span>
              <span class="breakdown-val" id="st-pack-hours">11 hrs 15 mins</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'గంటకు సురక్షిత వాడకం (Safe Hourly Limit)' : 'Recommended Hourly Rate'}</span>
              <span class="breakdown-val" id="st-pack-rate">102 MB/hour</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'యూట్యూబ్ 720p HD వీడియో సమయం' : 'YouTube 720p HD Streaming'}</span>
              <span class="breakdown-val" id="st-pack-yt">~1 hr 10 mins</span>
            </div>
            <div class="breakdown-item">
              <span class="breakdown-label">${isTe ? 'ఇన్‌స్టా రీల్స్ / షార్ట్స్ సమయం' : 'Instagram Reels / Shorts'}</span>
              <span class="breakdown-val" id="st-pack-reels">~1 hr 55 mins</span>
            </div>
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="st-pack-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="st-pack-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  // Tab switching
  let isDecimal = true;
  const tabConv = document.getElementById('tab-st-conv');
  const tabDown = document.getElementById('tab-st-down');
  const tabPack = document.getElementById('tab-st-pack');
  const secConv = document.getElementById('st-conv-sec');
  const secDown = document.getElementById('st-down-sec');
  const secPack = document.getElementById('st-pack-sec');

  const setTab = (activeTab, activeSec) => {
    [tabConv, tabDown, tabPack].forEach(t => {
      t.style.background = 'var(--bg-surface)';
      t.style.color = 'var(--text-main)';
    });
    [secConv, secDown, secPack].forEach(s => s.style.display = 'none');
    activeTab.style.background = 'var(--primary-color)';
    activeTab.style.color = '#fff';
    activeSec.style.display = 'block';
  };

  tabConv.onclick = () => setTab(tabConv, secConv);
  tabDown.onclick = () => setTab(tabDown, secDown);
  tabPack.onclick = () => setTab(tabPack, secPack);

  // Decimal vs Binary
  const btnDec = document.getElementById('btn-st-dec');
  const btnBin = document.getElementById('btn-st-bin');

  btnDec.onclick = () => {
    isDecimal = true;
    btnDec.classList.add('active');
    btnBin.classList.remove('active');
    runStorageConv();
  };
  btnBin.onclick = () => {
    isDecimal = false;
    btnBin.classList.add('active');
    btnDec.classList.remove('active');
    runStorageConv();
  };

  const runStorageConv = () => {
    const val = parseFloat(document.getElementById('st-val').value) || 0;
    const unit = document.getElementById('st-unit').value;
    const base = isDecimal ? 1000 : 1024;

    // Convert input to Bytes
    let bytes = 0;
    if (unit === 'b') bytes = val / 8;
    else if (unit === 'B') bytes = val;
    else if (unit === 'KB') bytes = val * base;
    else if (unit === 'MB') bytes = val * Math.pow(base, 2);
    else if (unit === 'GB') bytes = val * Math.pow(base, 3);
    else if (unit === 'TB') bytes = val * Math.pow(base, 4);
    else if (unit === 'PB') bytes = val * Math.pow(base, 5);

    const bits = bytes * 8;
    const kb = bytes / base;
    const mb = bytes / Math.pow(base, 2);
    const gb = bytes / Math.pow(base, 3);
    const tb = bytes / Math.pow(base, 4);
    const pb = bytes / Math.pow(base, 5);

    const prefix = isDecimal ? '' : 'i';
    document.getElementById('st-hero-label').textContent = `${unit} (${isDecimal ? 'Decimal SI' : 'Binary IEC'})`;
    document.getElementById('st-hero-val').textContent = `${gb.toLocaleString('en-IN', { maximumFractionDigits: 4 })} G${prefix}B`;
    document.getElementById('st-hero-sub').textContent = `${bytes.toLocaleString('en-IN', { maximumFractionDigits: 0 })} Bytes (${isDecimal ? '1 KB = 1,000 B' : '1 KiB = 1,024 B'})`;

    const grid = document.getElementById('st-conv-grid');
    grid.innerHTML = `
      <div class="breakdown-item">
        <span class="breakdown-label">Bits (b)</span>
        <span class="breakdown-val">${bits.toLocaleString('en-IN', { maximumFractionDigits: 0 })} b</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Bytes (B)</span>
        <span class="breakdown-val">${bytes.toLocaleString('en-IN', { maximumFractionDigits: 0 })} B</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Kilobytes (K${prefix}B)</span>
        <span class="breakdown-val">${kb.toLocaleString('en-IN', { maximumFractionDigits: 2 })} K${prefix}B</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Megabytes (M${prefix}B)</span>
        <span class="breakdown-val">${mb.toLocaleString('en-IN', { maximumFractionDigits: 2 })} M${prefix}B</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Gigabytes (G${prefix}B)</span>
        <span class="breakdown-val">${gb.toLocaleString('en-IN', { maximumFractionDigits: 4 })} G${prefix}B</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Terabytes (T${prefix}B)</span>
        <span class="breakdown-val">${tb.toLocaleString('en-IN', { maximumFractionDigits: 6 })} T${prefix}B</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Petabytes (P${prefix}B)</span>
        <span class="breakdown-val">${pb.toLocaleString('en-IN', { maximumFractionDigits: 8 })} P${prefix}B</span>
      </div>
      <div class="breakdown-item">
        <span class="breakdown-label">Equivalent 4K Photos (~5MB)</span>
        <span class="breakdown-val">~${Math.floor(mb / 5).toLocaleString('en-IN')} Photos</span>
      </div>
    `;

    document.getElementById('st-conv-out').style.display = 'block';

    const slip = `💾 AgroCalc - Digital Storage Conversion (${isDecimal ? 'Decimal SI 1000' : 'Binary IEC 1024'}):\n` +
      `-----------------------------------\n` +
      `Input: ${val} ${unit}\n` +
      `👉 Bytes: ${bytes.toLocaleString('en-IN')} B\n` +
      `👉 Kilobytes: ${kb.toFixed(2)} K${prefix}B\n` +
      `👉 Megabytes: ${mb.toFixed(2)} M${prefix}B\n` +
      `👉 Gigabytes: ${gb.toFixed(4)} G${prefix}B\n` +
      `👉 Terabytes: ${tb.toFixed(6)} T${prefix}B\n` +
      `👉 Bits: ${bits.toLocaleString('en-IN')} bits\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('st-conv-copy').onclick = () => copyText(slip);
    document.getElementById('st-conv-share').onclick = () => shareWhatsApp(slip);
  };

  document.getElementById('btn-st-conv').onclick = runStorageConv;
  document.getElementById('st-val').oninput = runStorageConv;
  document.getElementById('st-unit').onchange = runStorageConv;

  // SECTION 2: DOWNLOAD LOGIC
  const runDownload = () => {
    const sizeVal = parseFloat(document.getElementById('st-down-size').value) || 0;
    const sizeUnit = document.getElementById('st-down-size-unit').value;
    const speedVal = parseFloat(document.getElementById('st-down-speed').value) || 0;
    const speedUnit = document.getElementById('st-down-speed-unit').value;
    const hasOverhead = document.getElementById('st-down-overhead').checked;

    // Convert file size to Megabits (Mb)
    let sizeMb = 0;
    if (sizeUnit === 'MB') sizeMb = sizeVal * 8;
    else if (sizeUnit === 'GB') sizeMb = sizeVal * 8 * 1000;
    else if (sizeUnit === 'TB') sizeMb = sizeVal * 8 * 1000000;

    // Convert speed to Mbps
    let speedMbps = 0;
    if (speedUnit === 'Mbps') speedMbps = speedVal;
    else if (speedUnit === 'Gbps') speedMbps = speedVal * 1000;
    else if (speedUnit === 'MBps') speedMbps = speedVal * 8;
    else if (speedUnit === 'Kbps') speedMbps = speedVal / 1000;

    const effectiveMbps = hasOverhead ? (speedMbps * 0.9) : speedMbps;
    const totalSecs = effectiveMbps > 0 ? (sizeMb / effectiveMbps) : 0;

    const days = Math.floor(totalSecs / 86400);
    const hrs = Math.floor((totalSecs % 86400) / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    const secs = Math.round(totalSecs % 60);

    let timeStr = '';
    if (days > 0) timeStr += `${days}d `;
    if (hrs > 0 || days > 0) timeStr += `${hrs} hrs `;
    timeStr += `${mins} mins ${secs} secs`;

    const realMBps = effectiveMbps / 8;

    document.getElementById('st-down-hero-val').textContent = timeStr;
    document.getElementById('st-down-hero-sub').textContent = `${sizeVal} ${sizeUnit} @ ${speedVal} ${speedUnit} (Effective ~${realMBps.toFixed(2)} MB/s)`;
    document.getElementById('st-down-mbs').textContent = `${realMBps.toFixed(2)} MB/sec`;
    document.getElementById('st-down-bits').textContent = `${sizeMb.toLocaleString('en-IN')} Megabits`;
    document.getElementById('st-down-upload').textContent = timeStr;

    document.getElementById('st-down-out').style.display = 'block';

    const slip = `⚡ AgroCalc - Download & Upload Time Estimator:\n` +
      `-----------------------------------\n` +
      `File Size: ${sizeVal} ${sizeUnit}\n` +
      `Speed: ${speedVal} ${speedUnit} (${hasOverhead ? '10% TCP Overhead applied' : 'Ideal 100% bandwidth'})\n` +
      `👉 Estimated Download Time: ${timeStr}\n` +
      `Actual Transfer Rate: ${realMBps.toFixed(2)} MB/sec\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('st-down-copy').onclick = () => copyText(slip);
    document.getElementById('st-down-share').onclick = () => shareWhatsApp(slip);
  };

  document.getElementById('btn-st-down').onclick = runDownload;

  // SECTION 3: DAILY PACK LOGIC
  const runPack = () => {
    const allowVal = parseFloat(document.getElementById('st-pack-allow').value) || 0;
    const allowUnit = document.getElementById('st-pack-allow-unit').value;
    const usedVal = parseFloat(document.getElementById('st-pack-used').value) || 0;
    const usedUnit = document.getElementById('st-pack-used-unit').value;

    const allowMB = allowUnit === 'GB' ? allowVal * 1024 : allowVal;
    const usedMB = usedUnit === 'GB' ? usedVal * 1024 : usedVal;
    const remMB = Math.max(0, allowMB - usedMB);
    const remGB = remMB / 1024;

    // Hours left until midnight
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
    const diffMs = midnight - now;
    const hoursLeft = Math.max(0.1, diffMs / (1000 * 60 * 60));
    const hLeft = Math.floor(hoursLeft);
    const mLeft = Math.round((hoursLeft - hLeft) * 60);

    const safeRateMBhr = hoursLeft > 0 ? (remMB / hoursLeft) : 0;
    const ytMins = Math.round((remMB / 1200) * 60);
    const reelsMins = Math.round((remMB / 600) * 60);

    document.getElementById('st-pack-rem-val').textContent = `${remGB.toFixed(2)} GB`;
    document.getElementById('st-pack-rem-sub').textContent = `${Math.round(remMB).toLocaleString('en-IN')} MB left until 12:00 AM Midnight Reset`;
    document.getElementById('st-pack-hours').textContent = `${hLeft} hrs ${mLeft} mins`;
    document.getElementById('st-pack-rate').textContent = `${Math.round(safeRateMBhr)} MB/hour`;
    document.getElementById('st-pack-yt').textContent = `~${Math.floor(ytMins / 60)} hrs ${ytMins % 60} mins`;
    document.getElementById('st-pack-reels').textContent = `~${Math.floor(reelsMins / 60)} hrs ${reelsMins % 60} mins`;

    document.getElementById('st-pack-out').style.display = 'block';

    const slip = `📱 AgroCalc - Daily Telecom Data Pack Budget:\n` +
      `-----------------------------------\n` +
      `Daily Allowance: ${allowVal} ${allowUnit} | Consumed: ${usedVal} ${usedUnit}\n` +
      `👉 Data Remaining: ${remGB.toFixed(2)} GB (${Math.round(remMB)} MB)\n` +
      `Time Until Midnight Reset: ${hLeft} hrs ${mLeft} mins\n` +
      `Safe Hourly Consumption: ${Math.round(safeRateMBhr)} MB/hour\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('st-pack-copy').onclick = () => copyText(slip);
    document.getElementById('st-pack-share').onclick = () => shareWhatsApp(slip);
  };

  document.getElementById('btn-st-pack').onclick = runPack;
  runStorageConv();
}

// ===================================================================
// 10B. TEMPERATURE CONVERTER & CLINICAL FEVER GAUGE
// ===================================================================
function renderTempTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🌡️ ఉష్ణోగ్రత మార్పిడి & క్లినికల్ థర్మామీటర్' : '🌡️ Temperature Converter & Clinical Gauge'}</h3>
        <p>${isTe ? 'సెల్సియస్ (°C), ఫారెన్‌హీట్ (°F), కెల్విన్ (K) మరియు రాంకైన్ (°R) మధ్య తక్షణ మార్పిడి, ఇంటరాక్టివ్ థర్మామీటర్ మరియు జ్వరం స్థాయి పరిశీలన.' : 'Instant conversion across Celsius (°C), Fahrenheit (°F), Kelvin (K), Rankine (°R), with visual thermometer gauge and human clinical fever benchmarks.'}</p>
      </div>

      <!-- Temperature Input Card -->
      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'ఉష్ణోగ్రత విలువ (Temperature Value):' : 'Temperature Value:'}</label>
          <input type="number" step="0.1" id="tm-val" class="form-control" value="37.0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('tm-val', '0', this)">🧊 0°C Freezing</button>
            <button type="button" class="preset-pill" onclick="setPreset('tm-val', '22', this)">🛋️ 22°C Room</button>
            <button type="button" class="preset-pill active" onclick="setPreset('tm-val', '37', this)">🧑 37°C Body</button>
            <button type="button" class="preset-pill" onclick="setPreset('tm-val', '38.5', this)">🤒 38.5°C Fever</button>
            <button type="button" class="preset-pill" onclick="setPreset('tm-val', '43', this)">☀️ 43°C HYD Heat</button>
            <button type="button" class="preset-pill" onclick="setPreset('tm-val', '100', this)">♨️ 100°C Boil</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'స్కేల్ / యూనిట్ (Unit Scale):' : 'Unit Scale:'}</label>
          <select id="tm-unit" class="select-control">
            <option value="C" selected>Celsius (°C)</option>
            <option value="F">Fahrenheit (°F)</option>
            <option value="K">Kelvin (K)</option>
            <option value="R">Rankine (°R)</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-tm-calc">
        <span>⚡</span> ${isTe ? 'అన్ని స్కేళ్ళలోకి లెక్కించు' : 'Convert Across All Temperature Scales'}
      </button>

      <!-- Visual Thermometer Gauge Bar -->
      <div style="margin-top:1.5rem; padding:1rem; background:rgba(0,0,0,0.02); border:1px solid var(--border-color); border-radius:12px;">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.5rem;">
          <span style="font-weight:600; font-size:0.85rem;">${isTe ? 'విజువల్ థర్మామీటర్ సూచిక (Visual Gauge):' : 'Visual Thermometer Bar:'}</span>
          <span id="tm-status-badge" style="padding:0.2rem 0.6rem; border-radius:12px; font-size:0.75rem; font-weight:700; background:#10b981; color:#fff;">🟢 Normal Body Temp</span>
        </div>
        <div style="height:14px; background:#e2e8f0; border-radius:7px; overflow:hidden; position:relative;">
          <div id="tm-bar" style="height:100%; width:37%; background:linear-gradient(90deg, #3b82f6, #10b981, #f59e0b, #ef4444); transition:width 0.4s ease;"></div>
        </div>
        <div style="display:flex; justify-content:space-between; font-size:0.75rem; color:var(--text-muted); margin-top:0.35rem;">
          <span>-20°C (Freeze)</span>
          <span>0°C (Ice)</span>
          <span>37°C (Body)</span>
          <span>50°C (Extreme)</span>
          <span>100°C (Boil)</span>
        </div>
      </div>

      <!-- Results Output Card -->
      <div class="output-card" id="tm-output" style="display:none; margin-top:1.25rem;">
        <div class="output-hero">
          <span class="output-hero-label" id="tm-hero-label">Fahrenheit (°F)</span>
          <span class="output-hero-val" id="tm-hero-val">98.60 °F</span>
          <div style="font-size:0.95rem; font-weight:600; color:var(--text-muted); margin-top:0.35rem;" id="tm-hero-sub">
            37.0 °C = 98.6 °F = 310.15 K
          </div>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">Celsius (°C)</span>
            <span class="breakdown-val" id="tm-c">37.00 °C</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">Fahrenheit (°F)</span>
            <span class="breakdown-val" id="tm-f">98.60 °F</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">Kelvin (K)</span>
            <span class="breakdown-val" id="tm-k">310.15 K</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">Rankine (°R)</span>
            <span class="breakdown-val" id="tm-r">558.27 °R</span>
          </div>
        </div>

        <!-- Clinical Assessment Card -->
        <div id="tm-clinical-box" style="padding:0.75rem 1rem; border-radius:8px; border:1px solid #10b981; background:rgba(16, 185, 129, 0.08); margin-top:0.5rem;">
          <strong id="tm-clinical-title" style="color:#059669; font-size:0.9rem;">🟢 Normal Human Body Temperature (ఆరోగ్యకరమైన ఉష్ణోగ్రత)</strong>
          <p id="tm-clinical-desc" style="font-size:0.8rem; margin:0.35rem 0 0; color:var(--text-muted);">
            Standard average human oral body temperature ranges from 36.5°C to 37.5°C (97.7°F to 99.5°F).
          </p>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="tm-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="tm-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const runTemp = () => {
    const val = parseFloat(document.getElementById('tm-val').value) || 0;
    const unit = document.getElementById('tm-unit').value;

    let c = 0;
    if (unit === 'C') c = val;
    else if (unit === 'F') c = (val - 32) * (5 / 9);
    else if (unit === 'K') c = val - 273.15;
    else if (unit === 'R') c = (val - 491.67) * (5 / 9);

    const f = (c * 9 / 5) + 32;
    const k = c + 273.15;
    const r = (c + 273.15) * 1.8;

    document.getElementById('tm-c').textContent = `${c.toFixed(2)} °C`;
    document.getElementById('tm-f').textContent = `${f.toFixed(2)} °F`;
    document.getElementById('tm-k').textContent = `${k.toFixed(2)} K`;
    document.getElementById('tm-r').textContent = `${r.toFixed(2)} °R`;

    if (unit === 'C') {
      document.getElementById('tm-hero-label').textContent = 'Fahrenheit (°F)';
      document.getElementById('tm-hero-val').textContent = `${f.toFixed(2)} °F`;
    } else {
      document.getElementById('tm-hero-label').textContent = 'Celsius (°C)';
      document.getElementById('tm-hero-val').textContent = `${c.toFixed(2)} °C`;
    }
    document.getElementById('tm-hero-sub').textContent = `${c.toFixed(1)} °C = ${f.toFixed(1)} °F = ${k.toFixed(2)} K`;

    // Thermometer Gauge Width (-20°C to 100°C mapped to 0% - 100%)
    const pct = Math.max(0, Math.min(100, ((c + 20) / 120) * 100));
    const bar = document.getElementById('tm-bar');
    const badge = document.getElementById('tm-status-badge');
    const clinicBox = document.getElementById('tm-clinical-box');
    const clinicTitle = document.getElementById('tm-clinical-title');
    const clinicDesc = document.getElementById('tm-clinical-desc');

    bar.style.width = `${pct}%`;

    // Clinical Evaluation
    if (c < 35.0) {
      badge.textContent = '❄️ Hypothermia';
      badge.style.background = '#3b82f6';
      clinicBox.style.borderColor = '#3b82f6';
      clinicBox.style.background = 'rgba(59, 130, 246, 0.08)';
      clinicTitle.style.color = '#2563eb';
      clinicTitle.textContent = isTe ? '❄️ అల్ప ఉష్ణోగ్రత / హైపోథెర్మియా (Hypothermia Warning)' : '❄️ Hypothermia Risk (< 35.0°C / < 95.0°F)';
      clinicDesc.textContent = isTe ? 'శరీర ఉష్ణోగ్రత సాధారణం కంటే బాగా తగ్గింది. వెచ్చదనం మరియు తక్షణ శ్రద్ధ అవసరం.' : 'Core body temperature is below safe normal levels. Immediate re-warming is recommended.';
    } else if (c <= 37.5) {
      badge.textContent = '🟢 Normal';
      badge.style.background = '#10b981';
      clinicBox.style.borderColor = '#10b981';
      clinicBox.style.background = 'rgba(16, 185, 129, 0.08)';
      clinicTitle.style.color = '#059669';
      clinicTitle.textContent = isTe ? '🟢 సాధారణ శరీర ఉష్ణోగ్రత (Normal Body Temperature)' : '🟢 Normal Body Temperature (36.5°C - 37.5°C / 97.7°F - 99.5°F)';
      clinicDesc.textContent = isTe ? 'శరీర ఉష్ణోగ్రత ఆరోగ్యకరమైన సరైన స్థాయిలో ఉంది.' : 'Standard optimal human core temperature range.';
    } else if (c <= 38.3) {
      badge.textContent = '🟡 Low Fever';
      badge.style.background = '#f59e0b';
      clinicBox.style.borderColor = '#f59e0b';
      clinicBox.style.background = 'rgba(245, 158, 11, 0.08)';
      clinicTitle.style.color = '#d97706';
      clinicTitle.textContent = isTe ? '🟡 స్వల్ప జ్వరం (Low-Grade Fever)' : '🟡 Low-Grade Fever (37.6°C - 38.3°C / 99.7°F - 100.9°F)';
      clinicDesc.textContent = isTe ? 'శరీరంలో స్వల్ప వేడి లేదా ఇన్ఫెక్షన్ ప్రారంభ దశ సూచిస్తుంది.' : 'Mild elevation indicating immune system response to infection.';
    } else if (c < 40.0) {
      badge.textContent = '🔴 High Fever';
      badge.style.background = '#ef4444';
      clinicBox.style.borderColor = '#ef4444';
      clinicBox.style.background = 'rgba(239, 68, 68, 0.08)';
      clinicTitle.style.color = '#dc2626';
      clinicTitle.textContent = isTe ? '🔴 తీవ్ర జ్వరం (High Fever Alert)' : '🔴 High Fever (38.4°C - 39.9°C / 101.1°F - 103.8°F)';
      clinicDesc.textContent = isTe ? 'తీవ్రమైన జ్వరం. వెంటనే వైద్యుల సంప్రదింపులు మరియు పారాసిటమాల్/శీతలీకరణ అవసరం.' : 'High fever requiring medical consultation and antipyretic care.';
    } else {
      badge.textContent = '🚨 Hyperpyrexia';
      badge.style.background = '#991b1b';
      clinicBox.style.borderColor = '#991b1b';
      clinicBox.style.background = 'rgba(153, 27, 27, 0.12)';
      clinicTitle.style.color = '#991b1b';
      clinicTitle.textContent = isTe ? '🚨 అత్యవసర వైద్య పరిస్థితి (Medical Emergency - Hyperpyrexia)' : '🚨 Hyperpyrexia / Medical Emergency (≥ 40.0°C / ≥ 104.0°F)';
      clinicDesc.textContent = isTe ? 'అత్యంత ప్రమాదకరమైన ఉష్ణోగ్రత. వెంటనే సమీపంలోని ఆసుపత్రికి వెళ్ళండి.' : 'Extremely critical core temperature requiring immediate emergency medical care.';
    }

    document.getElementById('tm-output').style.display = 'block';

    const slip = `🌡️ AgroCalc - Temperature Conversion & Clinical Status:\n` +
      `-----------------------------------\n` +
      `Input: ${val} °${unit}\n` +
      `👉 Celsius: ${c.toFixed(2)} °C\n` +
      `👉 Fahrenheit: ${f.toFixed(2)} °F\n` +
      `👉 Kelvin: ${k.toFixed(2)} K\n` +
      `👉 Rankine: ${r.toFixed(2)} °R\n` +
      `Status: ${badge.textContent}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('tm-copy').onclick = () => copyText(slip);
    document.getElementById('tm-share').onclick = () => shareWhatsApp(slip);
  };

  document.getElementById('btn-tm-calc').onclick = runTemp;
  document.getElementById('tm-val').oninput = runTemp;
  document.getElementById('tm-unit').onchange = runTemp;
  runTemp();
}

// ===================================================================
// 10C. LIQUID & VOLUME CONVERTER & TANK CAPACITY SUITE
// ===================================================================
function renderVolumeTool(container, isTe, defaultTab = 'conv') {
  let activeTab = defaultTab === 'tank' ? 'tank' : 'conv'; // 'conv' or 'tank'

  const volumeUnits = [
    { id: 'ml', name: 'ml', label: 'Milliliters (ml)', factor: 0.001 },
    { id: 'litre', name: 'litre', label: 'Litres (litre / L)', factor: 1 },
    { id: 'm3', name: 'cubic metre (m³)', label: 'Cubic Metre (m³)', factor: 1000 },
    { id: 'cft', name: 'cubic feet (cu.ft)', label: 'Cubic Feet (cu.ft)', factor: 28.3168466 },
    { id: 'gal_us', name: 'US gallon', label: 'US Liquid Gallon', factor: 3.785411784 },
    { id: 'gal_uk', name: 'UK gallon', label: 'UK Imperial Gallon', factor: 4.54609 }
  ];

  function formatUnitVal(v) {
    if (Math.abs(v) < 1e-7) return '0';
    if (Number.isInteger(v)) return v.toLocaleString('en-IN');
    let s = v.toFixed(4);
    s = s.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
    return s;
  }

  const renderUI = () => {
    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
            <h3 style="margin:0;">${isTe ? '🔄 ద్రవ పరిమాణం & వాల్యూమ్' : '🔄 Liquid & Volume'}</h3>
            <span class="tool-tag-pill badge-info" style="padding:4px 10px; border-radius:999px; font-size:0.75rem; font-weight:700;">Converters</span>
          </div>
          <p>${isTe ? 'భారతీయ మరియు అంతర్జాతీయ ప్రామాణిక యూనిట్లతో ద్రవ పరిమాణాలు, CFT, మరియు వాటర్ ట్యాంక్ కెపాసిటీ లెక్కించండి.' : 'Convert between standard units with high-precision Indian and metric standards.'}</p>
        </div>

        <!-- Mode Tabs -->
        <div class="mode-tabs" style="margin-top:1rem;">
          <button type="button" class="mode-tab ${activeTab === 'conv' ? 'active' : ''}" id="tab-vl-conv">
            🔄 ${isTe ? 'వాల్యూమ్ మార్పిడి' : 'Liquid & Volume Units'}
          </button>
          <button type="button" class="mode-tab ${activeTab === 'tank' ? 'active' : ''}" id="tab-vl-tank">
            🚰 ${isTe ? 'వాటర్ ట్యాంక్ కెపాసిటీ & పంప్' : 'Tank Capacity & Pump'}
          </button>
        </div>

        ${activeTab === 'conv' ? `
          <div class="form-group" style="margin-top:1rem;">
            <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'మార్చవలసిన పరిమాణం (VALUE TO CONVERT):' : 'VALUE TO CONVERT'}</label>
            <input type="number" step="any" id="vl-val" class="form-control" value="100" style="font-size:1.15rem; font-weight:600;">
            <div class="preset-row" style="margin-top:6px;">
              <button type="button" class="preset-pill" onclick="document.getElementById('vl-val').value='1'; document.getElementById('vl-val').dispatchEvent(new Event('input'));">1</button>
              <button type="button" class="preset-pill active" onclick="document.getElementById('vl-val').value='100'; document.getElementById('vl-val').dispatchEvent(new Event('input'));">100</button>
              <button type="button" class="preset-pill" onclick="document.getElementById('vl-val').value='1000'; document.getElementById('vl-val').dispatchEvent(new Event('input'));">1,000</button>
              <button type="button" class="preset-pill" onclick="document.getElementById('vl-val').value='5000'; document.getElementById('vl-val').dispatchEvent(new Event('input'));">5,000</button>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ప్రస్తుత యూనిట్ (FROM UNIT):' : 'FROM UNIT'}</label>
              <select id="vl-from" class="select-control">
                ${volumeUnits.map(u => `<option value="${u.id}" ${u.id === 'ml' ? 'selected' : ''}>${u.name}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'లక్ష్య యూనిట్ (TO UNIT):' : 'TO UNIT'}</label>
              <select id="vl-to" class="select-control">
                ${volumeUnits.map(u => `<option value="${u.id}" ${u.id === 'litre' ? 'selected' : ''}>${u.name}</option>`).join('')}
              </select>
            </div>
          </div>

          <div id="vl-output" style="margin-top:1.25rem;"></div>
        ` : `
          <!-- Tank Capacity Estimator -->
          <div class="form-group" style="margin-top:1rem;">
            <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ట్యాంక్ ఆకారం (TANK SHAPE):' : 'TANK SHAPE'}</label>
            <select id="vl-tank-shape" class="select-control">
              <option value="rect" selected>${isTe ? 'దీర్ఘచతురస్రాకార సంప్ / ట్యాంక్ (Rectangular Sump)' : 'Rectangular Underground Sump / Overhead Tank'}</option>
              <option value="cyl">${isTe ? 'సిలిండ్రికల్ ట్యాంక్ / సింటెక్స్ (Cylindrical Sintex)' : 'Cylindrical / Circular Tank (Sintex)'}</option>
            </select>
          </div>

          <div id="grp-tank-rect" class="form-grid-3">
            <div class="form-group">
              <label>${isTe ? 'పొడవు (Length Feet):' : 'Length (Feet):'}</label>
              <input type="number" step="any" id="tank-l" class="form-control" value="6">
            </div>
            <div class="form-group">
              <label>${isTe ? 'వెడల్పు (Width Feet):' : 'Width (Feet):'}</label>
              <input type="number" step="any" id="tank-w" class="form-control" value="4">
            </div>
            <div class="form-group">
              <label>${isTe ? 'ఎత్తు / లోతు (Height Feet):' : 'Height / Depth (Feet):'}</label>
              <input type="number" step="any" id="tank-h" class="form-control" value="5">
            </div>
          </div>

          <div id="grp-tank-cyl" class="form-grid-2" style="display:none;">
            <div class="form-group">
              <label>${isTe ? 'వ్యాసం (Diameter Feet):' : 'Diameter (Feet):'}</label>
              <input type="number" step="any" id="tank-d" class="form-control" value="4">
            </div>
            <div class="form-group">
              <label>${isTe ? 'ఎత్తు (Height Feet):' : 'Height (Feet):'}</label>
              <input type="number" step="any" id="tank-cyl-h" class="form-control" value="5">
            </div>
          </div>

          <div class="form-group">
            <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'మోటార్ పంప్ ఫ్లో రేటు (MOTOR PUMP FLOW RATE):' : 'MOTOR PUMP FLOW RATE'}</label>
            <select id="tank-pump" class="select-control">
              <option value="30">0.5 HP Submersible (~30 L/min)</option>
              <option value="60" selected>1.0 HP Motor (~60 L/min)</option>
              <option value="90">1.5 HP Motor (~90 L/min)</option>
              <option value="120">2.0 HP Agri Motor (~120 L/min)</option>
              <option value="250">3.0 HP High Discharge (~250 L/min)</option>
            </select>
          </div>

          <div id="vl-tank-out" style="margin-top:1.25rem;"></div>
        `}
      </div>
    `;

    document.getElementById('tab-vl-conv').onclick = () => { activeTab = 'conv'; renderUI(); };
    document.getElementById('tab-vl-tank').onclick = () => { activeTab = 'tank'; renderUI(); };

    if (activeTab === 'conv') {
      const runVolumeConv = () => {
        const val = parseFloat(document.getElementById('vl-val')?.value) || 0;
        const fromId = document.getElementById('vl-from')?.value;
        const toId = document.getElementById('vl-to')?.value;
        const outCard = document.getElementById('vl-output');
        if (!outCard) return;

        const fromUnit = volumeUnits.find(u => u.id === fromId) || volumeUnits[0];
        const toUnit = volumeUnits.find(u => u.id === toId) || volumeUnits[1];

        // Convert to base Liters
        const baseLiters = val * fromUnit.factor;
        // Convert to Target
        const convertedVal = baseLiters / toUnit.factor;
        const heroMain = `${formatUnitVal(convertedVal)} ${toUnit.name}`;
        const heroSub = `${val} ${fromUnit.name} = ${formatUnitVal(convertedVal)} ${toUnit.name}`;

        // Build all-units table
        let tableRowsHtml = '';
        let allUnitsSlip = '';
        volumeUnits.forEach(u => {
          const eqVal = baseLiters / u.factor;
          const fmtVal = formatUnitVal(eqVal);
          tableRowsHtml += `
            <div class="breakdown-table-row">
              <span class="breakdown-row-label">${u.name}</span>
              <span class="breakdown-row-val">${fmtVal}</span>
            </div>
          `;
          allUnitsSlip += `${u.name}: ${fmtVal}\n`;
        });

        outCard.innerHTML = `
          <div class="res-hero-box">
            <div class="res-hero-main">${heroMain}</div>
            <div class="res-hero-sub">${heroSub}</div>
          </div>

          <div class="breakdown-table-card">
            <div class="breakdown-table-header" style="padding:0.75rem 1rem; font-weight:750; font-size:0.95rem; border-bottom:1px solid var(--border-color); color:var(--text-main);">
              Equivalent in All Units:
            </div>
            ${tableRowsHtml}
          </div>

          <div class="tool-action-trio">
            <button class="btn-action-save" id="vl-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
            <button class="btn-action-copy" id="vl-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
            <button class="btn-action-whatsapp" id="vl-btn-whatsapp">💬 WhatsApp</button>
          </div>
        `;

        const summary = `💧 AgroCalc - Liquid & Volume Conversion:\n` +
          `-----------------------------------\n` +
          `Input: ${val} ${fromUnit.name}\n` +
          `👉 Converted: ${formatUnitVal(convertedVal)} ${toUnit.name}\n` +
          `-----------------------------------\n` +
          `Equivalent in All Units:\n` +
          allUnitsSlip +
          `-----------------------------------\n` +
          `📲 Calculated on AgroCalc`;

        document.getElementById('vl-btn-save').onclick = () => saveHistory(`Volume: ${val} ${fromUnit.name}`, `${formatUnitVal(convertedVal)} ${toUnit.name}`);
        document.getElementById('vl-btn-copy').onclick = () => copyText(summary);
        document.getElementById('vl-btn-whatsapp').onclick = () => shareWhatsApp(summary);
      };

      const inps = container.querySelectorAll('input, select');
      inps.forEach(el => {
        el.addEventListener('input', runVolumeConv);
        el.addEventListener('change', runVolumeConv);
      });
      runVolumeConv();

    } else {
      // Tank Tab
      const tankShapeSelect = document.getElementById('vl-tank-shape');
      const grpRect = document.getElementById('grp-tank-rect');
      const grpCyl = document.getElementById('grp-tank-cyl');

      tankShapeSelect.onchange = () => {
        const isRect = tankShapeSelect.value === 'rect';
        grpRect.style.display = isRect ? 'grid' : 'none';
        grpCyl.style.display = isRect ? 'none' : 'grid';
        runTankCalc();
      };

      const runTankCalc = () => {
        const shape = tankShapeSelect.value;
        const pumpFlow = parseFloat(document.getElementById('tank-pump')?.value) || 60;
        const outCard = document.getElementById('vl-tank-out');
        if (!outCard) return;
        const fields = shape === 'rect' ? ['tank-l', 'tank-w', 'tank-h'] : ['tank-d', 'tank-cyl-h'];
        const [a, b, c] = fields.map(id => document.getElementById(id).valueAsNumber);
        const cft = shape === 'rect' ? a * b * c : Math.PI * (a / 2) ** 2 * b;
        const liters = Math.round(cft * 28.3168466);
        const valid = a > 0 && b > 0 && (shape !== 'rect' || c > 0) && Number.isSafeInteger(liters);
        outCard.dataset.resultValid = String(valid);
        if (!valid) {
          outCard.innerHTML = `<p class="worksheet-validation" role="status">${isTe ? 'సున్నా కంటే ఎక్కువగా, సరైన కొలతలను నమోదు చేయండి.' : 'Enter positive tank dimensions within range.'}</p>`;
          return;
        }
        const gallonsUs = Math.round(liters * 0.264172);
        const m3 = (liters / 1000).toFixed(2);
        const fillMinutes = Math.round(liters / pumpFlow);
        const fH = Math.floor(fillMinutes / 60);
        const fM = fillMinutes % 60;
        const fillTimeStr = fH > 0 ? `${fH} hrs ${fM} mins` : `${fM} mins`;

        outCard.innerHTML = `
          <div class="res-hero-box">
            <div class="res-hero-main">${liters.toLocaleString('en-IN')} Liters</div>
            <div class="res-hero-sub">${cft.toFixed(1)} CFT (~${gallonsUs.toLocaleString('en-IN')} US Gallons)</div>
          </div>

          <div class="breakdown-table-card">
            <div class="breakdown-table-row">
              <span class="breakdown-row-label">Total Water Capacity</span>
              <span class="breakdown-row-val">${liters.toLocaleString('en-IN')} Litres</span>
            </div>
            <div class="breakdown-table-row">
              <span class="breakdown-row-label">Cubic Feet (CFT)</span>
              <span class="breakdown-row-val">${cft.toFixed(2)} CFT</span>
            </div>
            <div class="breakdown-table-row">
              <span class="breakdown-row-label">Cubic Metres (m³)</span>
              <span class="breakdown-row-val">${m3} m³</span>
            </div>
            <div class="breakdown-table-row">
              <span class="breakdown-row-label">US Liquid Gallons</span>
              <span class="breakdown-row-val">${gallonsUs.toLocaleString('en-IN')} Gal</span>
            </div>
            <div class="breakdown-table-row">
              <span class="breakdown-row-label">Pump Filling Time (@ ${pumpFlow} L/min)</span>
              <span class="breakdown-row-val" style="color:#10b981; font-weight:800;">${fillTimeStr}</span>
            </div>
            <div class="breakdown-table-row">
              <span class="breakdown-row-label">Total Water Weight</span>
              <span class="breakdown-row-val">${liters.toLocaleString('en-IN')} kg (${(liters / 1000).toFixed(2)} Tonnes)</span>
            </div>
          </div>

          <div class="tool-action-trio">
            <button class="btn-action-save" id="tank-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
            <button class="btn-action-copy" id="tank-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
            <button class="btn-action-whatsapp" id="tank-btn-whatsapp">💬 WhatsApp</button>
          </div>
        `;

        const summary = `🚰 AgroCalc - Water Tank Capacity & Pump Time:\n` +
          `-----------------------------------\n` +
          `Capacity: ${liters.toLocaleString('en-IN')} Liters\n` +
          `Volume: ${cft.toFixed(2)} CFT (${m3} m³)\n` +
          `US Gallons: ${gallonsUs.toLocaleString('en-IN')} Gal\n` +
          `Water Weight: ${liters.toLocaleString('en-IN')} kg\n` +
          `👉 Motor Filling Time: ${fillTimeStr}\n` +
          `-----------------------------------\n` +
          `📲 Calculated on AgroCalc`;

        document.getElementById('tank-btn-save').onclick = () => saveHistory(`Tank: ${cft.toFixed(1)} CFT`, `${liters.toLocaleString('en-IN')} L (${fillTimeStr})`);
        document.getElementById('tank-btn-copy').onclick = () => copyText(summary);
        document.getElementById('tank-btn-whatsapp').onclick = () => shareWhatsApp(summary);
      };

      const inps = container.querySelectorAll('input, select');
      inps.forEach(el => {
        el.addEventListener('input', runTankCalc);
        el.addEventListener('change', runTankCalc);
      });
      runTankCalc();
    }
  };

  renderUI();
}

// ===================================================================
// 10D. WEIGHT & MASS CONVERTER SUITE (MATCHING calulatorabhi.netlify.app)
// ===================================================================
function renderWeightTool(container, isTe) {
  const weightUnits = [
    { id: 'gram', name: 'gram', label: 'Gram (g)', factor: 1 },
    { id: 'kg', name: 'kg', label: 'Kilogram (kg)', factor: 1000 },
    { id: 'quintal', name: 'quintal', label: 'Quintal (100 kg)', factor: 100000 },
    { id: 'tonne', name: 'tonne', label: 'Metric Tonne (1,000 kg)', factor: 1000000 },
    { id: 'tola', name: 'tola', label: 'Tola (11.6638 g)', factor: 11.6638038 },
    { id: 'sovereign', name: 'sovereign', label: 'Sovereign / Pavan (8 g)', factor: 8 },
    { id: 'pav', name: 'pav', label: 'Pav (Quarter kg / 250 g)', factor: 250 },
    { id: 'ounce', name: 'ounce', label: 'Ounce (oz = 28.3495 g)', factor: 28.349523 },
    { id: 'pound', name: 'pound', label: 'Pound (lb = 453.592 g)', factor: 453.59237 }
  ];

  function formatUnitVal(v) {
    if (Math.abs(v) < 1e-7) return '0';
    if (Number.isInteger(v)) return v.toLocaleString('en-IN');
    let s = v.toFixed(4);
    s = s.replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, '');
    return s;
  }

  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <h3 style="margin:0;">${isTe ? '🔄 బరువు & ద్రవ్యరాశి' : '🔄 Weight & Mass'}</h3>
          <span class="tool-tag-pill" style="background:#e0e7ff; color:#4338ca; padding:4px 10px; border-radius:999px; font-size:0.75rem; font-weight:700;">Converters</span>
        </div>
        <p>${isTe ? 'గ్రాములు, కిలోలు, క్వింటాళ్లు, టన్నులు, తులం, సవరన్, పావు, ఔన్సులు మరియు పౌండ్ల మధ్య ఖచ్చితమైన మార్పిడి.' : 'Convert between standard units with high-precision Indian and metric standards.'}</p>
      </div>

      <div class="form-group" style="margin-top:1rem;">
        <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'మార్చవలసిన బరువు (VALUE TO CONVERT):' : 'VALUE TO CONVERT'}</label>
        <input type="number" step="any" id="wt-val" class="form-control" value="100" style="font-size:1.15rem; font-weight:600;">
        <div class="preset-row" style="margin-top:6px;">
          <button type="button" class="preset-pill" onclick="document.getElementById('wt-val').value='1'; document.getElementById('wt-val').dispatchEvent(new Event('input'));">1</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('wt-val').value='10'; document.getElementById('wt-val').dispatchEvent(new Event('input'));">10</button>
          <button type="button" class="preset-pill active" onclick="document.getElementById('wt-val').value='100'; document.getElementById('wt-val').dispatchEvent(new Event('input'));">100</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('wt-val').value='250'; document.getElementById('wt-val').dispatchEvent(new Event('input'));">250 (Paavu)</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('wt-val').value='1000'; document.getElementById('wt-val').dispatchEvent(new Event('input'));">1,000</button>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'ప్రస్తుత యూనిట్ (FROM UNIT):' : 'FROM UNIT'}</label>
          <select id="wt-from" class="select-control">
            ${weightUnits.map(u => `<option value="${u.id}" ${u.id === 'gram' ? 'selected' : ''}>${u.name}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'లక్ష్య యూనిట్ (TO UNIT):' : 'TO UNIT'}</label>
          <select id="wt-to" class="select-control">
            ${weightUnits.map(u => `<option value="${u.id}" ${u.id === 'kg' ? 'selected' : ''}>${u.name}</option>`).join('')}
          </select>
        </div>
      </div>

      <div id="wt-output" style="margin-top:1.25rem;"></div>
    </div>
  `;

  function update() {
    const val = parseFloat(document.getElementById('wt-val')?.value) || 0;
    const fromId = document.getElementById('wt-from')?.value;
    const toId = document.getElementById('wt-to')?.value;
    const outCard = document.getElementById('wt-output');
    if (!outCard) return;

    const fromUnit = weightUnits.find(u => u.id === fromId) || weightUnits[0];
    const toUnit = weightUnits.find(u => u.id === toId) || weightUnits[1];

    // Normalize to base Grams
    const baseGrams = val * fromUnit.factor;
    // Convert to target
    const targetVal = baseGrams / toUnit.factor;

    const heroMain = `${formatUnitVal(targetVal)} ${toUnit.name}`;
    const heroSub = `${val} ${fromUnit.name} = ${formatUnitVal(targetVal)} ${toUnit.name}`;

    let tableRowsHtml = '';
    let allUnitsSlip = '';
    weightUnits.forEach(u => {
      const eqVal = baseGrams / u.factor;
      const fmtVal = formatUnitVal(eqVal);
      tableRowsHtml += `
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${u.name}</span>
          <span class="breakdown-row-val">${fmtVal}</span>
        </div>
      `;
      allUnitsSlip += `${u.name}: ${fmtVal}\n`;
    });

    outCard.innerHTML = `
      <div class="res-hero-box">
        <div class="res-hero-main">${heroMain}</div>
        <div class="res-hero-sub">${heroSub}</div>
      </div>

      <div class="breakdown-table-card">
        <div class="breakdown-table-header" style="padding:0.75rem 1rem; font-weight:750; font-size:0.95rem; border-bottom:1px solid var(--border-color); color:var(--text-main);">
          Equivalent in All Units:
        </div>
        ${tableRowsHtml}
      </div>

      <div class="tool-action-trio">
        <button class="btn-action-save" id="wt-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
        <button class="btn-action-copy" id="wt-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
        <button class="btn-action-whatsapp" id="wt-btn-whatsapp">💬 WhatsApp</button>
      </div>
    `;

    const summary = `⚖️ AgroCalc - Weight & Mass Conversion:\n` +
      `-----------------------------------\n` +
      `Input: ${val} ${fromUnit.name}\n` +
      `👉 Converted: ${formatUnitVal(targetVal)} ${toUnit.name}\n` +
      `-----------------------------------\n` +
      `Equivalent in All Units:\n` +
      allUnitsSlip +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('wt-btn-save').onclick = () => saveHistory(`Weight: ${val} ${fromUnit.name}`, `${formatUnitVal(targetVal)} ${toUnit.name}`);
    document.getElementById('wt-btn-copy').onclick = () => copyText(summary);
    document.getElementById('wt-btn-whatsapp').onclick = () => shareWhatsApp(summary);
  }

  const allInputs = container.querySelectorAll('input, select');
  allInputs.forEach(el => {
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });

  update();
}


// ===================================================================
// 11A. TIME DIFFERENCE & CLOCK DURATION
// ===================================================================
function renderTimeDiffTool(container, isTe) {
  container.innerHTML = `
    <div class="calc-card">
      <div class="calc-section-title">${isTe ? '⏱️ సమయ వ్యత్యాసం & గంటల లెక్కింపు (Time Difference)' : '⏱️ Time Difference & Clock Hours Calculator'}</div>
      <p class="calc-desc">${isTe ? 'రెండు సమయాల మధ్య ఖచ్చితమైన గంటలు, నిమిషాలు, సెకన్లు, రాత్రి షిఫ్ట్‌లు, డెసిమల్ గంటలు లేదా సమయాన్ని కలపడం/తీసివేయడం.' : 'Calculate exact hours, minutes, seconds between two times, night shifts across midnight, decimal hours for payroll/billing, or add/subtract time.'}</p>

      <div class="mode-tabs">
        <button class="mode-tab active" id="btn-tab-diff">${isTe ? '⏱️ సమయాల వ్యత్యాసం (Difference)' : '⏱️ Time Difference'}</button>
        <button class="mode-tab" id="btn-tab-add">${isTe ? '➕ సమయం కూడిక / తీసివేత (Add/Sub)' : '➕ Add / Subtract Time'}</button>
      </div>

      <!-- TAB 1: TIME DIFFERENCE -->
      <div id="pane-time-diff">
        <div class="input-grid">
          <div class="input-group">
            <label>${isTe ? 'ప్రారంభ సమయం (Start Time)' : 'Start Time'}</label>
            <input type="time" id="td-stime" value="09:00" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'ముగింపు సమయం (End Time)' : 'End Time'}</label>
            <input type="time" id="td-etime" value="17:30" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'లంచ్ / బ్రేక్ మినహాయింపు (నిమిషాలు)' : 'Break / Rest Deduction (Minutes)'}</label>
            <input type="number" id="td-break" value="30" min="0" step="5">
          </div>

          <div class="input-group" style="display:flex; align-items:center; padding-top:1.5rem;">
            <label style="cursor:pointer; display:flex; align-items:center; gap:0.5rem; font-weight:600;">
              <input type="checkbox" id="td-overnight">
              <span>${isTe ? '🌙 రాత్రి షిఫ్ట్ (Spans midnight / Next day)' : '🌙 Overnight shift (Next day)'}</span>
            </label>
          </div>
        </div>

        <button class="btn-calc-large" id="btn-run-td-diff">⏱️ ${isTe ? 'సమయ వ్యత్యాసం లెక్కించు' : 'Calculate Time Difference'}</button>

        <div class="output-card" id="td-diff-output" style="display:none;">
          <div class="output-hero">
            <span class="output-hero-label">${isTe ? 'నికర పని కాలం (Net Time Duration)' : 'Net Elapsed Time Duration'}</span>
            <span class="output-hero-val" id="td-net-time">0h 0m</span>
          </div>

          <div class="output-breakdown-grid">
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'డెసిమల్ గంటలు (Decimal Hours)' : 'Decimal Hours (Billing)'}</span><span class="breakdown-val" id="td-dec-hours">0.00 hrs</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం నిమిషాలు (Total Minutes)' : 'Total Minutes'}</span><span class="breakdown-val" id="td-total-mins">0 mins</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం సెకన్లు (Total Seconds)' : 'Total Seconds'}</span><span class="breakdown-val" id="td-total-secs">0 secs</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'బ్రేక్‌కు ముందు స్థూల సమయం' : 'Gross Duration (Before Break)'}</span><span class="breakdown-val" id="td-gross-time">0h 0m</span></div>
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="td-diff-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="td-diff-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
            <button class="btn-print" id="td-diff-print">🖨️ ${isTe ? 'ప్రింట్ / PDF' : 'Print Slip'}</button>
          </div>
        </div>
      </div>

      <!-- TAB 2: ADD / SUBTRACT TIME -->
      <div id="pane-time-add" style="display:none;">
        <div class="input-grid">
          <div class="input-group">
            <label>${isTe ? 'ఆధార సమయం (Base Time)' : 'Base Time'}</label>
            <input type="time" id="td-btime" value="10:15" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'ఆపరేషన్ (Operation)' : 'Operation'}</label>
            <select id="td-op">
              <option value="add" selected>${isTe ? '+ సమయాన్ని కలుపు (Add Time)' : '+ Add Time'}</option>
              <option value="sub">${isTe ? '- సమయాన్ని తీసివేయి (Subtract Time)' : '- Subtract Time'}</option>
            </select>
          </div>

          <div class="input-group">
            <label>${isTe ? 'కలపాల్సిన / తీయాల్సిన గంటలు' : 'Hours'}</label>
            <input type="number" id="td-add-h" value="4" min="0" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'నిమిషాలు (Minutes)' : 'Minutes'}</label>
            <input type="number" id="td-add-m" value="45" min="0" max="59" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'సెకన్లు (Seconds)' : 'Seconds'}</label>
            <input type="number" id="td-add-s" value="0" min="0" max="59" step="1">
          </div>
        </div>

        <button class="btn-calc-large" id="btn-run-td-add">➕ ${isTe ? 'సమయాన్ని లెక్కించు' : 'Calculate Target Time'}</button>

        <div class="output-card" id="td-add-output" style="display:none;">
          <div class="output-hero">
            <span class="output-hero-label">${isTe ? 'వచ్చే తుది సమయం (Target Clock Time)' : 'Target Clock Time'}</span>
            <span class="output-hero-val" id="td-add-hero">00:00:00</span>
          </div>

          <div class="output-breakdown-grid">
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? '12-గంటల ఫార్మాట్ (AM/PM)' : '12-Hour Clock (AM/PM)'}</span><span class="breakdown-val" id="td-add-12h">--</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? '24-గంటల ఫార్మాట్' : '24-Hour Military Time'}</span><span class="breakdown-val" id="td-add-24h">--</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'రోజు మార్పు (Day Transition)' : 'Day Shift'}</span><span class="breakdown-val" id="td-add-day">Same Day</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం మార్పు' : 'Total Adjustment'}</span><span class="breakdown-val" id="td-add-shift">0h 0m</span></div>
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="td-add-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="td-add-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
            <button class="btn-print" id="td-add-print">🖨️ ${isTe ? 'ప్రింట్ / PDF' : 'Print Slip'}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const tabDiff = document.getElementById('btn-tab-diff');
  const tabAdd = document.getElementById('btn-tab-add');
  const paneDiff = document.getElementById('pane-time-diff');
  const paneAdd = document.getElementById('pane-time-add');

  tabDiff.onclick = () => {
    tabDiff.classList.add('active');
    tabAdd.classList.remove('active');
    paneDiff.style.display = 'block';
    paneAdd.style.display = 'none';
  };

  tabAdd.onclick = () => {
    tabAdd.classList.add('active');
    tabDiff.classList.remove('active');
    paneDiff.style.display = 'none';
    paneAdd.style.display = 'block';
  };

  function parseTimeToSec(tStr) {
    if (!tStr) return 0;
    const parts = tStr.split(':').map(Number);
    const h = parts[0] || 0;
    const m = parts[1] || 0;
    const s = parts[2] || 0;
    return (h * 3600) + (m * 60) + s;
  }

  function formatSecToHMS(totalSec) {
    const isNeg = totalSec < 0;
    let s = Math.abs(totalSec);
    const h = Math.floor(s / 3600);
    s %= 3600;
    const m = Math.floor(s / 60);
    const sec = s % 60;
    let res = `${h}h ${m}m`;
    if (sec > 0 || (h === 0 && m === 0)) res += ` ${sec}s`;
    return (isNeg ? '-' : '') + res;
  }

  function format12h(h24, m, s) {
    const period = h24 >= 12 ? 'PM' : 'AM';
    let h12 = h24 % 12;
    if (h12 === 0) h12 = 12;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(h12)}:${pad(m)}:${pad(s)} ${period}`;
  }

  // Calculate Tab 1 (Time Difference)
  document.getElementById('btn-run-td-diff').onclick = () => {
    const sTime = document.getElementById('td-stime').value || '09:00';
    const eTime = document.getElementById('td-etime').value || '17:30';
    const breakMins = parseFloat(document.getElementById('td-break').value) || 0;
    const isOvernight = document.getElementById('td-overnight').checked;

    let sSec = parseTimeToSec(sTime);
    let eSec = parseTimeToSec(eTime);

    if (eSec < sSec || isOvernight) {
      eSec += 24 * 3600;
    }

    const grossSec = Math.max(0, eSec - sSec);
    const breakSec = breakMins * 60;
    const netSec = Math.max(0, grossSec - breakSec);

    const netHours = Math.floor(netSec / 3600);
    const netMins = Math.floor((netSec % 3600) / 60);
    const netSeconds = netSec % 60;

    const decHours = (netSec / 3600).toFixed(2);
    const totalMinutes = Math.floor(netSec / 60);

    const heroStr = `${netHours} Hours ${netMins} Minutes${netSeconds > 0 ? ` ${netSeconds}s` : ''}`;
    document.getElementById('td-net-time').textContent = heroStr;
    document.getElementById('td-dec-hours').textContent = `${decHours} Hours`;
    document.getElementById('td-total-mins').textContent = `${totalMinutes.toLocaleString()} mins`;
    document.getElementById('td-total-secs').textContent = `${netSec.toLocaleString()} secs`;
    document.getElementById('td-gross-time').textContent = `${formatSecToHMS(grossSec)} (${breakMins}m break)`;
    document.getElementById('td-diff-output').style.display = 'flex';

    saveHistory(`Time Diff: ${sTime} to ${eTime}`, `${heroStr} (${decHours} hrs)`);

    const summary = `⏱️ AgroCalc - Time Difference:\n` +
      `Start: ${sTime} | End: ${eTime} ${isOvernight ? '(Overnight Next Day)' : ''}\n` +
      `Break Deducted: ${breakMins} Minutes\n` +
      `👉 Net Duration: ${heroStr}\n` +
      `👉 Decimal Hours: ${decHours} Hours\n` +
      `👉 Total Minutes: ${totalMinutes.toLocaleString()} mins (${netSec.toLocaleString()} secs)\n` +
      `Gross Duration: ${formatSecToHMS(grossSec)}\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('td-diff-copy').onclick = () => copyText(summary);
    document.getElementById('td-diff-share').onclick = () => shareWhatsApp(summary);
    document.getElementById('td-diff-print').onclick = () => window.print();
  };

  // Calculate Tab 2 (Add / Subtract Time)
  document.getElementById('btn-run-td-add').onclick = () => {
    const bTime = document.getElementById('td-btime').value || '10:00';
    const op = document.getElementById('td-op').value;
    const addH = parseInt(document.getElementById('td-add-h').value) || 0;
    const addM = parseInt(document.getElementById('td-add-m').value) || 0;
    const addS = parseInt(document.getElementById('td-add-s').value) || 0;

    const baseSec = parseTimeToSec(bTime);
    const deltaSec = (addH * 3600) + (addM * 60) + addS;

    let targetSec = op === 'add' ? (baseSec + deltaSec) : (baseSec - deltaSec);
    const daySec = 24 * 3600;

    let dayShift = 0;
    if (targetSec >= daySec) {
      dayShift = Math.floor(targetSec / daySec);
      targetSec = targetSec % daySec;
    } else if (targetSec < 0) {
      dayShift = Math.floor(targetSec / daySec);
      targetSec = ((targetSec % daySec) + daySec) % daySec;
    }

    const resH = Math.floor(targetSec / 3600);
    const resM = Math.floor((targetSec % 3600) / 60);
    const resS = targetSec % 60;

    const pad = (n) => String(n).padStart(2, '0');
    const time24 = `${pad(resH)}:${pad(resM)}:${pad(resS)}`;
    const time12 = format12h(resH, resM, resS);

    let dayLabel = isTe ? 'అదే రోజు (Same Day)' : 'Same Day';
    if (dayShift > 0) dayLabel = isTe ? `+${dayShift} రోజులు (Next Day)` : `+${dayShift} Day(s) Ahead`;
    if (dayShift < 0) dayLabel = isTe ? `${dayShift} రోజులు (Previous Day)` : `${dayShift} Day(s) Ago`;

    document.getElementById('td-add-hero').textContent = time12;
    document.getElementById('td-add-12h').textContent = time12;
    document.getElementById('td-add-24h').textContent = time24;
    document.getElementById('td-add-day').textContent = dayLabel;
    document.getElementById('td-add-shift').textContent = `${op === 'add' ? '+' : '-'}${addH}h ${addM}m ${addS}s`;
    document.getElementById('td-add-output').style.display = 'flex';

    saveHistory(`Time Math: ${bTime} ${op === 'add' ? '+' : '-'} ${addH}h ${addM}m`, `${time12} (${dayLabel})`);

    const summary = `⏱️ AgroCalc - Time Calculator:\n` +
      `Base Time: ${bTime}\n` +
      `Operation: ${op === 'add' ? '+ Add' : '- Subtract'} ${addH}h ${addM}m ${addS}s\n` +
      `👉 Target Time: ${time12} (${time24})\n` +
      `Day Shift: ${dayLabel}\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('td-add-copy').onclick = () => copyText(summary);
    document.getElementById('td-add-share').onclick = () => shareWhatsApp(summary);
    document.getElementById('td-add-print').onclick = () => window.print();
  };
}

// ===================================================================
// 11B. DATE DURATION & AGE CALCULATOR
// ===================================================================
function renderDateCalcTool(container, isTe) {
  const todayStr = new Date().toISOString().slice(0, 10);

  container.innerHTML = `
    <div class="calc-card">
      <div class="calc-section-title">${isTe ? '📅 తేదీల వ్యవధి & వయస్సు లెక్కింపు (Date Duration & Age)' : '📅 Date Duration, Age & Calendar Calculator'}</div>
      <p class="calc-desc">${isTe ? 'రెండు తేదీల మధ్య సంవత్సరాలు, నెలలు, రోజులు, వయస్సు, వర్కింగ్ డేస్ (వారాంతాలు మినహాయించి) లేదా తేదీకి రోజులు కలపడం.' : 'Calculate exact years, months, days, age, business working days vs weekends, next birthday countdown, or add/subtract days from a date.'}</p>

      <div class="mode-tabs">
        <button class="mode-tab active" id="btn-dtab-diff">${isTe ? '📅 తేదీల మధ్య కాలం & వయస్సు' : '📅 Date Difference & Age'}</button>
        <button class="mode-tab" id="btn-dtab-add">${isTe ? '➕ తేదీకి రోజులు కలపడం / తీయడం' : '➕ Add / Subtract Days'}</button>
      </div>

      <!-- TAB 1: DATE DIFFERENCE & AGE -->
      <div id="pane-date-diff">
        <div class="input-grid">
          <div class="input-group">
            <label>${isTe ? 'ప్రారంభ తేదీ (Start Date / Date of Birth)' : 'Start Date (or Date of Birth)'}</label>
            <input type="date" id="dd-sdate" value="2000-01-01">
          </div>

          <div class="input-group">
            <label>${isTe ? 'ముగింపు తేదీ (End Date / As of Date)' : 'End Date (As of Date)'}</label>
            <input type="date" id="dd-edate" value="${todayStr}">
          </div>

          <div class="input-group" style="display:flex; align-items:center; padding-top:1.5rem;">
            <label style="cursor:pointer; display:flex; align-items:center; gap:0.5rem; font-weight:600;">
              <input type="checkbox" id="dd-inclusive">
              <span>${isTe ? 'చివరి రోజును కూడా లెక్కించు (+1 రోజు)' : 'Include end day (inclusive +1 day)'}</span>
            </label>
          </div>
        </div>

        <button class="btn-calc-large" id="btn-run-dd-diff">📅 ${isTe ? 'తేదీల వ్యవధి & వయస్సు లెక్కించు' : 'Calculate Duration & Age'}</button>

        <div class="output-card" id="dd-diff-output" style="display:none;">
          <div class="output-hero">
            <span class="output-hero-label">${isTe ? 'మొత్తం కాలవ్యవధి / వయస్సు (Exact Age / Duration)' : 'Exact Duration / Age'}</span>
            <span class="output-hero-val" id="dd-hero-age">0 Years</span>
          </div>

          <div class="output-breakdown-grid">
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం రోజులు (Total Days)' : 'Total Days'}</span><span class="breakdown-val" id="dd-total-days">0 Days</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'వారాలు & రోజులు' : 'Weeks & Days'}</span><span class="breakdown-val" id="dd-weeks-days">0 Weeks 0 Days</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'పనిదినాలు (సోమ-శుక్ర Business Days)' : 'Working / Business Days'}</span><span class="breakdown-val" id="dd-work-days" style="color:var(--success);">0 Days</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'వారాంతాలు (శని-ఆది Weekend Days)' : 'Weekend Days (Sat/Sun)'}</span><span class="breakdown-val" id="dd-weekend-days">0 Days</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం గంటలు (Hours)' : 'Total Hours'}</span><span class="breakdown-val" id="dd-total-hours">0 Hours</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'వచ్చే పుట్టినరోజు / వార్షికోత్సవం' : 'Next Birthday / Anniversary'}</span><span class="breakdown-val" id="dd-next-bday" style="color:var(--primary);">--</span></div>
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="dd-diff-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="dd-diff-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
            <button class="btn-print" id="dd-diff-print">🖨️ ${isTe ? 'ప్రింట్ / PDF' : 'Print Slip'}</button>
          </div>
        </div>
      </div>

      <!-- TAB 2: ADD / SUBTRACT TO DATE -->
      <div id="pane-date-add" style="display:none;">
        <div class="input-grid">
          <div class="input-group">
            <label>${isTe ? 'ప్రారంభ / ఆధార తేదీ (Base Date)' : 'Base Date'}</label>
            <input type="date" id="dd-bdate" value="${todayStr}">
          </div>

          <div class="input-group">
            <label>${isTe ? 'ఆపరేషన్ (Operation)' : 'Operation'}</label>
            <select id="dd-op">
              <option value="add" selected>${isTe ? '+ తేదీకి కలుపు (Add to Date)' : '+ Add to Date'}</option>
              <option value="sub">${isTe ? '- తేదీ నుంచి తీసివేయి (Subtract from Date)' : '- Subtract from Date'}</option>
            </select>
          </div>

          <div class="input-group">
            <label>${isTe ? 'సంవత్సరాలు (Years)' : 'Years'}</label>
            <input type="number" id="dd-add-y" value="0" min="0" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'నెలలు (Months)' : 'Months'}</label>
            <input type="number" id="dd-add-m" value="3" min="0" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'వారాలు (Weeks)' : 'Weeks'}</label>
            <input type="number" id="dd-add-w" value="0" min="0" step="1">
          </div>

          <div class="input-group">
            <label>${isTe ? 'రోజులు (Days)' : 'Days'}</label>
            <input type="number" id="dd-add-d" value="15" min="0" step="1">
          </div>
        </div>

        <button class="btn-calc-large" id="btn-run-dd-add">➕ ${isTe ? 'తుది తేదీని లెక్కించు' : 'Calculate Target Date'}</button>

        <div class="output-card" id="dd-add-output" style="display:none;">
          <div class="output-hero">
            <span class="output-hero-label">${isTe ? 'వచ్చే తుది తేదీ (Calculated Target Date)' : 'Calculated Target Date'}</span>
            <span class="output-hero-val" id="dd-add-hero">--</span>
          </div>

          <div class="output-breakdown-grid">
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'క్యాలెండర్ తేదీ (YYYY-MM-DD)' : 'Date String'}</span><span class="breakdown-val" id="dd-add-iso">--</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'వారం రోజు (Day of Week)' : 'Day of the Week'}</span><span class="breakdown-val" id="dd-add-weekday">--</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం మార్చిన రోజులు' : 'Total Days Shifted'}</span><span class="breakdown-val" id="dd-add-shift-days">0 Days</span></div>
            <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'రోజు రకం' : 'Day Category'}</span><span class="breakdown-val" id="dd-add-daycat">Weekday</span></div>
          </div>

          <div class="output-actions-row">
            <button class="btn-copy" id="dd-add-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
            <button class="btn-share" id="dd-add-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
            <button class="btn-print" id="dd-add-print">🖨️ ${isTe ? 'ప్రింట్ / PDF' : 'Print Slip'}</button>
          </div>
        </div>
      </div>
    </div>
  `;

  const tabDiff = document.getElementById('btn-dtab-diff');
  const tabAdd = document.getElementById('btn-dtab-add');
  const paneDiff = document.getElementById('pane-date-diff');
  const paneAdd = document.getElementById('pane-date-add');

  tabDiff.onclick = () => {
    tabDiff.classList.add('active');
    tabAdd.classList.remove('active');
    paneDiff.style.display = 'block';
    paneAdd.style.display = 'none';
  };

  tabAdd.onclick = () => {
    tabAdd.classList.add('active');
    tabDiff.classList.remove('active');
    paneDiff.style.display = 'none';
    paneAdd.style.display = 'block';
  };

  const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const WEEKDAYS_TE = ['ఆదివారం', 'సోమవారం', 'మంగళవారం', 'బుధవారం', 'గురువారం', 'శుక్రవారం', 'శనివారం'];

  // Calculate Tab 1 (Date Difference & Age)
  document.getElementById('btn-run-dd-diff').onclick = () => {
    const sStr = document.getElementById('dd-sdate').value;
    const eStr = document.getElementById('dd-edate').value;
    const inclusive = document.getElementById('dd-inclusive').checked;

    if (!sStr || !eStr) return;
    let d1 = new Date(sStr + 'T00:00:00');
    let d2 = new Date(eStr + 'T00:00:00');

    if (d2 < d1) {
      const temp = d1; d1 = d2; d2 = temp;
    }

    let y = d2.getFullYear() - d1.getFullYear();
    let m = d2.getMonth() - d1.getMonth();
    let d = d2.getDate() - d1.getDate();

    if (inclusive) d += 1;

    if (d < 0) {
      m -= 1;
      const prevMonthLastDay = new Date(d2.getFullYear(), d2.getMonth(), 0).getDate();
      d += prevMonthLastDay;
    }
    if (m < 0) {
      y -= 1;
      m += 12;
    }

    const diffMs = (d2 - d1) + (inclusive ? 86400000 : 0);
    const totalDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    const weeks = Math.floor(totalDays / 7);
    const remDays = totalDays % 7;

    let weekendDays = weeks * 2;
    const firstDay = d1.getDay();
    for (let offset = 0; offset < remDays; offset++) {
      const day = (firstDay + offset) % 7;
      if (day === 0 || day === 6) weekendDays++;
    }
    const workDays = totalDays - weekendDays;

    const today = new Date();
    today.setHours(0,0,0,0);
    let nextBday = new Date(today.getFullYear(), d1.getMonth(), d1.getDate());
    if (nextBday < today) {
      nextBday.setFullYear(today.getFullYear() + 1);
    }
    const daysToBday = Math.round((nextBday - today) / (1000 * 60 * 60 * 24));
    const nextBdayWeekday = (isTe ? WEEKDAYS_TE : WEEKDAYS_EN)[nextBday.getDay()];

    const heroStr = `${y} Years, ${m} Months, ${d} Days`;
    document.getElementById('dd-hero-age').textContent = heroStr;
    document.getElementById('dd-total-days').textContent = `${totalDays.toLocaleString()} Days`;
    document.getElementById('dd-weeks-days').textContent = `${weeks.toLocaleString()} Weeks ${remDays} Days`;
    document.getElementById('dd-work-days').textContent = `${workDays.toLocaleString()} Days (Mon-Fri)`;
    document.getElementById('dd-weekend-days').textContent = `${weekendDays.toLocaleString()} Days (Sat-Sun)`;
    document.getElementById('dd-total-hours').textContent = `${(totalDays * 24).toLocaleString()} Hours`;
    document.getElementById('dd-next-bday').textContent = daysToBday === 0 ? (isTe ? '🎉 ఈరోజే పుట్టినరోజు!' : '🎉 Today is the day!') : `${daysToBday} Days remaining (${nextBdayWeekday})`;
    document.getElementById('dd-diff-output').style.display = 'flex';

    saveHistory(`Date Diff: ${sStr} to ${eStr}`, `${heroStr} (${totalDays}d)`);

    const summary = `📅 AgroCalc - Date Duration & Age:\n` +
      `From: ${sStr} | To: ${eStr} ${inclusive ? '(Inclusive)' : ''}\n` +
      `👉 Exact Age / Duration: ${heroStr}\n` +
      `👉 Total Days: ${totalDays.toLocaleString()} Days\n` +
      `👉 Working Days (Mon-Fri): ${workDays.toLocaleString()} Days\n` +
      `👉 Weekend Days (Sat-Sun): ${weekendDays.toLocaleString()} Days\n` +
      `Weeks: ${weeks} Weeks ${remDays} Days\n` +
      `Next Birthday / Anniversary: in ${daysToBday} Days (${nextBdayWeekday})\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('dd-diff-copy').onclick = () => copyText(summary);
    document.getElementById('dd-diff-share').onclick = () => shareWhatsApp(summary);
    document.getElementById('dd-diff-print').onclick = () => window.print();
  };

  // Calculate Tab 2 (Add / Subtract to Date)
  document.getElementById('btn-run-dd-add').onclick = () => {
    const bStr = document.getElementById('dd-bdate').value;
    const op = document.getElementById('dd-op').value;
    const y = parseInt(document.getElementById('dd-add-y').value) || 0;
    const m = parseInt(document.getElementById('dd-add-m').value) || 0;
    const w = parseInt(document.getElementById('dd-add-w').value) || 0;
    const d = parseInt(document.getElementById('dd-add-d').value) || 0;

    if (!bStr) return;
    const date = new Date(bStr + 'T00:00:00');
    const factor = op === 'add' ? 1 : -1;

    date.setFullYear(date.getFullYear() + (factor * y));
    date.setMonth(date.getMonth() + (factor * m));
    date.setDate(date.getDate() + (factor * (w * 7 + d)));

    const daysShifted = Math.round(Math.abs(date - new Date(bStr + 'T00:00:00')) / (1000 * 60 * 60 * 24));
    const dayOfWeek = (isTe ? WEEKDAYS_TE : WEEKDAYS_EN)[date.getDay()];
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;

    const pad = (n) => String(n).padStart(2, '0');
    const isoStr = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const heroStr = `${dayOfWeek}, ${date.getDate()} ${date.toLocaleString('en-US', { month: 'short' })} ${date.getFullYear()}`;

    document.getElementById('dd-add-hero').textContent = heroStr;
    document.getElementById('dd-add-iso').textContent = isoStr;
    document.getElementById('dd-add-weekday').textContent = dayOfWeek;
    document.getElementById('dd-add-shift-days').textContent = `${op === 'add' ? '+' : '-'}${daysShifted} Days`;
    document.getElementById('dd-add-daycat').textContent = isWeekend ? (isTe ? 'వారాంతం (Weekend)' : 'Weekend') : (isTe ? 'పనిదినం (Working Day)' : 'Working Day');
    document.getElementById('dd-add-output').style.display = 'flex';

    saveHistory(`Date Math: ${bStr} ${op === 'add' ? '+' : '-'} ${daysShifted}d`, `${heroStr}`);

    const summary = `📅 AgroCalc - Date Calculator:\n` +
      `Base Date: ${bStr}\n` +
      `Operation: ${op === 'add' ? '+ Add' : '- Subtract'} ${y}y ${m}m ${w}w ${d}d\n` +
      `👉 Result Date: ${heroStr} (${isoStr})\n` +
      `Day of Week: ${dayOfWeek} (${isWeekend ? 'Weekend' : 'Working Day'})\n` +
      `Total Days Shifted: ${op === 'add' ? '+' : '-'}${daysShifted} Days\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('dd-add-copy').onclick = () => copyText(summary);
    document.getElementById('dd-add-share').onclick = () => shareWhatsApp(summary);
    document.getElementById('dd-add-print').onclick = () => window.print();
  };
}

// 12. UTILITY RENDERERS FOR REMAINING TOOLS
function renderPlotToolExtended(container, isTe) { renderPlotTool(container, isTe); }
function renderSurveyTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🗺️ సమగ్ర భూమి కొలతలు & సర్వే (Land Survey)' : '🗺️ Land Survey & Plot Shape Calculations'}</h3>
        <p>${isTe ? '4 భుజాలు, కర్ణం (Diagonal AC), 3 భుజాల త్రిభుజం మరియు రోడ్డు వాకిలి స్థలాల ఖచ్చితమైన కొలతలు.' : 'Accurate land survey for 4-sided plots, diagonal Heron\'s triangulation, 3-sided triangles, and trapezoids.'}</p>
      </div>

      <div class="form-group" style="margin-bottom:1rem;">
        <label>${isTe ? 'ప్లాట్ ఆకారం / సర్వే పద్ధతి:' : 'Plot Shape / Survey Method:'}</label>
        <select id="sv-mode" class="select-control">
          <option value="4_diag" selected>${isTe ? '4 భుజాలు + కర్ణం (Exact Heron\'s Diagonal AC)' : '4 Sides + Diagonal AC (Exact Triangulation)'}</option>
          <option value="4_avg">${isTe ? '4 భుజాలు - సగటు పద్ధతి (Traditional Average)' : '4 Sides - Traditional Average Method'}</option>
          <option value="triangle">${isTe ? '3 భుజాల త్రిభుజం (3-Sided Triangle Plot)' : '3-Sided Triangle Plot (Heron\'s Formula)'}</option>
          <option value="trapezoid">${isTe ? 'రోడ్డు ముఖభాగం ట్రాపెజాయిడ్ (Road Facing Trapezoid)' : 'Road-Facing Trapezoid (Front & Back width)'}</option>
          <option value="l_shape">${isTe ? 'L-ఆకార / మూల ప్లాట్ (L-Shaped Stepped Plot)' : 'L-Shaped / Stepped Corner Plot'}</option>
        </select>
      </div>

      <!-- Mode: 4 Sides + Diagonal -->
      <div id="sv-panel-diag">
        <div class="form-grid-3">
          <div class="form-group"><label>Side AB (Feet):</label><input type="number" id="sv-d-ab" class="form-control" value="60"></div>
          <div class="form-group"><label>Side BC (Feet):</label><input type="number" id="sv-d-bc" class="form-control" value="40"></div>
          <div class="form-group"><label>Diagonal AC (Feet):</label><input type="number" id="sv-d-ac" class="form-control" value="70"></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label>Side CD (Feet):</label><input type="number" id="sv-d-cd" class="form-control" value="55"></div>
          <div class="form-group"><label>Side DA (Feet):</label><input type="number" id="sv-d-da" class="form-control" value="42"></div>
        </div>
      </div>

      <!-- Mode: 4 Sides Average -->
      <div id="sv-panel-avg" style="display:none;">
        <div class="form-grid-2">
          <div class="form-group"><label>North Side (Feet):</label><input type="number" id="sv-n" class="form-control" value="60"></div>
          <div class="form-group"><label>South Side (Feet):</label><input type="number" id="sv-s" class="form-control" value="55"></div>
          <div class="form-group"><label>East Side (Feet):</label><input type="number" id="sv-e" class="form-control" value="40"></div>
          <div class="form-group"><label>West Side (Feet):</label><input type="number" id="sv-w" class="form-control" value="42"></div>
        </div>
      </div>

      <!-- Mode: Triangle -->
      <div id="sv-panel-tri" style="display:none;">
        <div class="form-grid-3">
          <div class="form-group"><label>Side A (Feet):</label><input type="number" id="sv-t-a" class="form-control" value="50"></div>
          <div class="form-group"><label>Side B (Feet):</label><input type="number" id="sv-t-b" class="form-control" value="60"></div>
          <div class="form-group"><label>Side C (Feet):</label><input type="number" id="sv-t-c" class="form-control" value="70"></div>
        </div>
      </div>

      <!-- Mode: Trapezoid -->
      <div id="sv-panel-trap" style="display:none;">
        <div class="form-grid-3">
          <div class="form-group"><label>Front Road Width (Feet):</label><input type="number" id="sv-tr-f" class="form-control" value="40"></div>
          <div class="form-group"><label>Back Width (Feet):</label><input type="number" id="sv-tr-b" class="form-control" value="60"></div>
          <div class="form-group"><label>Depth / Length (Feet):</label><input type="number" id="sv-tr-h" class="form-control" value="50"></div>
        </div>
      </div>

      <!-- Mode: L-Shaped -->
      <div id="sv-panel-lshape" style="display:none;">
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:0.75rem;">
          ${isTe ? 'ప్లాట్‌ను 2 దీర్ఘచతురస్రాలుగా (భాగం 1 మరియు భాగం 2) విభజించి కొలతలు వేయండి:' : 'Divide the L-shape into 2 regular rectangular blocks:'}
        </p>
        <div class="form-grid-2">
          <div class="form-group"><label>${isTe ? 'భాగం 1 పొడవు (Feet):' : 'Part 1 Length (Feet):'}</label><input type="number" id="sv-l1" class="form-control" value="50"></div>
          <div class="form-group"><label>${isTe ? 'భాగం 1 వెడల్పు (Feet):' : 'Part 1 Width (Feet):'}</label><input type="number" id="sv-w1" class="form-control" value="30"></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label>${isTe ? 'భాగం 2 పొడవు (Feet):' : 'Part 2 Length (Feet):'}</label><input type="number" id="sv-l2" class="form-control" value="30"></div>
          <div class="form-group"><label>${isTe ? 'భాగం 2 వెడల్పు (Feet):' : 'Part 2 Width (Feet):'}</label><input type="number" id="sv-w2" class="form-control" value="20"></div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-sv">
        <span>⚡</span> ${isTe ? 'భూమి వైశాల్యం లెక్కించు' : 'Calculate Exact Land Area'}
      </button>

      <div class="output-card" id="sv-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం గజాలు (Sq. Yards)' : 'Total Area in Gajalu'}</span>
          <span class="output-hero-val" id="sv-gaj">0 Gajalu</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Square Feet</span><span class="breakdown-val" id="sv-sqft">0 Sq Ft</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Gunthas</span><span class="breakdown-val" id="sv-gun">0 Gunthas</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Acres</span><span class="breakdown-val" id="sv-ac">0 Acres</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Cents</span><span class="breakdown-val" id="sv-cents">0 Cents</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Ankanam</span><span class="breakdown-val" id="sv-ank">0 Ankanam</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="sv-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="sv-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('sv-mode').addEventListener('change', (e) => {
    const m = e.target.value;
    document.getElementById('sv-panel-diag').style.display = m === '4_diag' ? 'block' : 'none';
    document.getElementById('sv-panel-avg').style.display = m === '4_avg' ? 'block' : 'none';
    document.getElementById('sv-panel-tri').style.display = m === 'triangle' ? 'block' : 'none';
    document.getElementById('sv-panel-trap').style.display = m === 'trapezoid' ? 'block' : 'none';
    document.getElementById('sv-panel-lshape').style.display = m === 'l_shape' ? 'block' : 'none';
  });

  function heronArea(a, b, c) {
    if (a + b <= c || a + c <= b || b + c <= a) return 0;
    const s = (a + b + c) / 2;
    return Math.sqrt(Math.max(0, s * (s - a) * (s - b) * (s - c)));
  }

  document.getElementById('btn-run-sv').addEventListener('click', () => {
    const mode = document.getElementById('sv-mode').value;
    let sqft = 0;

    if (mode === '4_diag') {
      const ab = parseFloat(document.getElementById('sv-d-ab').value) || 0;
      const bc = parseFloat(document.getElementById('sv-d-bc').value) || 0;
      const ac = parseFloat(document.getElementById('sv-d-ac').value) || 0;
      const cd = parseFloat(document.getElementById('sv-d-cd').value) || 0;
      const da = parseFloat(document.getElementById('sv-d-da').value) || 0;

      const tri1 = heronArea(ab, bc, ac);
      const tri2 = heronArea(cd, da, ac);
      sqft = tri1 + tri2;
    } else if (mode === '4_avg') {
      const N = parseFloat(document.getElementById('sv-n').value) || 0;
      const S = parseFloat(document.getElementById('sv-s').value) || 0;
      const E = parseFloat(document.getElementById('sv-e').value) || 0;
      const W = parseFloat(document.getElementById('sv-w').value) || 0;
      sqft = ((N + S) / 2) * ((E + W) / 2);
    } else if (mode === 'triangle') {
      const a = parseFloat(document.getElementById('sv-t-a').value) || 0;
      const b = parseFloat(document.getElementById('sv-t-b').value) || 0;
      const c = parseFloat(document.getElementById('sv-t-c').value) || 0;
      sqft = heronArea(a, b, c);
    } else if (mode === 'trapezoid') {
      const f = parseFloat(document.getElementById('sv-tr-f').value) || 0;
      const b = parseFloat(document.getElementById('sv-tr-b').value) || 0;
      const h = parseFloat(document.getElementById('sv-tr-h').value) || 0;
      sqft = ((f + b) / 2) * h;
    } else if (mode === 'l_shape') {
      const l1 = parseFloat(document.getElementById('sv-l1').value) || 0;
      const w1 = parseFloat(document.getElementById('sv-w1').value) || 0;
      const l2 = parseFloat(document.getElementById('sv-l2').value) || 0;
      const w2 = parseFloat(document.getElementById('sv-w2').value) || 0;
      sqft = (l1 * w1) + (l2 * w2);
    }

    const gajalu = sqft / 9;
    const gunthas = gajalu / 121;
    const acres = gunthas / 40;
    const cents = gajalu / 48.4;
    const ankanam = gajalu / 8;

    document.getElementById('sv-gaj').textContent = `${gajalu.toLocaleString('en-IN', { maximumFractionDigits: 1 })} Gajalu`;
    document.getElementById('sv-sqft').textContent = `${Math.round(sqft).toLocaleString()} Sq Ft`;
    document.getElementById('sv-gun').textContent = `${gunthas.toFixed(2)} Gunthas`;
    document.getElementById('sv-ac').textContent = `${acres.toFixed(3)} Acres`;
    document.getElementById('sv-cents').textContent = `${cents.toFixed(2)} Cents`;
    document.getElementById('sv-ank').textContent = `${ankanam.toFixed(2)} Ankanam`;
    document.getElementById('sv-output').style.display = 'flex';

    saveHistory(`Land Survey (${mode})`, `${gajalu.toFixed(1)} Gajalu (${gunthas.toFixed(2)} Guntas, ${acres.toFixed(3)}A)`);

    const summary = `🗺️ Land Survey Area:\nMethod: ${mode}\nArea: ${gajalu.toFixed(1)} Gajalu (Sq. Yards)\n= ${Math.round(sqft).toLocaleString()} Sq. Feet\n= ${gunthas.toFixed(2)} Gunthas\n= ${acres.toFixed(3)} Acres\n= ${cents.toFixed(2)} Cents`;
    document.getElementById('sv-copy').onclick = () => copyText(summary);
    document.getElementById('sv-share').onclick = () => shareWhatsApp(summary);
  });
}

function renderDairyTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🥛 నెల పాల డైరీ బిల్లు' : '🥛 Monthly Milk Dairy Bill'}</h3>
        <p>${isTe ? 'ఉదయం/సాయంత్రం పోసిన పాలు, రేటు మరియు సెలవు రోజుల మినహాయింపు.' : 'Calculate morning/evening liters, rate per liter, and skipped days.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label>Morning Liters:</label><input type="number" step="0.5" id="dr-m" class="form-control" value="1.5"></div>
        <div class="form-group"><label>Evening Liters:</label><input type="number" step="0.5" id="dr-e" class="form-control" value="1.0"></div>
        <div class="form-group"><label>Rate (₹/L):</label><input type="number" id="dr-r" class="form-control" value="70"></div>
      </div>
      <div class="form-grid-2">
        <div class="form-group"><label>Month Days:</label><input type="number" id="dr-d" class="form-control" value="30"></div>
        <div class="form-group"><label>Absent Days:</label><input type="number" id="dr-a" class="form-control" value="2"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-dr"><span>⚡</span> Calculate Milk Bill</button>
      <div class="output-card" id="dr-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Total Monthly Bill</span><span class="output-hero-val" id="dr-bill">₹0</span></div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Total Liters</span><span class="breakdown-val" id="dr-lit">0 L</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="dr-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="dr-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-dr').addEventListener('click', () => {
    const m = parseFloat(document.getElementById('dr-m').value) || 0;
    const e = parseFloat(document.getElementById('dr-e').value) || 0;
    const r = parseFloat(document.getElementById('dr-r').value) || 0;
    const d = parseFloat(document.getElementById('dr-d').value) || 30;
    const a = parseFloat(document.getElementById('dr-a').value) || 0;

    const active = Math.max(0, d - a);
    const liters = (m + e) * active;
    const total = liters * r;

    document.getElementById('dr-bill').textContent = formatCurrency(total);
    document.getElementById('dr-lit').textContent = `${liters.toFixed(1)} Liters (${active} days)`;
    document.getElementById('dr-output').style.display = 'flex';
    saveHistory(`Milk Bill: ${liters.toFixed(1)}L`, formatCurrency(total));

    const summary = `🥛 AgroCalc - Monthly Milk Dairy Settlement:\n` +
      `-----------------------------------\n` +
      `Daily Supply: Morning ${m}L + Evening ${e}L = ${(m+e).toFixed(1)} L/day\n` +
      `Active Days: ${active} Days (${d} total - ${a} absent)\n` +
      `Total Milk: ${liters.toFixed(1)} Liters\n` +
      `Rate: ₹${r.toLocaleString()} / Liter\n` +
      `👉 Total Monthly Milk Bill: ${formatCurrency(total)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('dr-copy').onclick = () => copyText(summary);
    document.getElementById('dr-share').onclick = () => shareWhatsApp(summary);
  });
}

function renderGoldTool(container, isTe) {
  const isBullionVerified = LIVE_RATES.bullionStatus === 'verified' || LIVE_RATES.bullionStatus === 'live';
  const isBullionCached = LIVE_RATES.bullionStatus === 'cached' && Boolean(LIVE_RATES.gold_24k_10g);
  const hasBullionRates = isBullionVerified || isBullionCached;
  const cur22k = LIVE_RATES.gold_22k_10g || 126150;
  const cur24k = LIVE_RATES.gold_24k_10g || 137620;
  const cur18k = LIVE_RATES.gold_18k_10g || 103220;
  const curSilver = LIVE_RATES.silver_1kg || 110000;

  const p1g_24k = Math.round(cur24k / 10);
  const p1g_22k = Math.round(cur22k / 10);
  const p1g_18k = Math.round(cur18k / 10);

  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '✨ బంగారం & వెండి కొనుగోలు బిల్లు' : '✨ Gold & Silver Jewellery Billing'}</h3>
        <p>${isTe ? '22K/24K/18K బంగారం, తరుగు (VA%), కూలీ, 3% జీఎస్టీ మరియు పాత బంగారం ఎక్స్ఛేంజ్. అధికారిక IBJA రేట్ల కోసం IBJA పేజీ చూడండి.' : 'Calculate gold & silver jewellery with wastage/VA%, making charges, 3% GST, and old gold exchange. Use verified IBJA rates or enter your local jeweller quote.'}</p>
      </div>

      <!-- Bullion Rate Reference / IBJA Link Banner -->
      <div class="gold-hyd-tracker-banner">
        <div class="hyd-tracker-header">
          <div class="hyd-title-group">
            <span class="hyd-pulse-dot" id="hyd-pulse-dot">${hasBullionRates ? '🟢' : '🟡'}</span>
            <div>
              <h4 class="hyd-tracker-title">
                ${isTe ? '🪙 బంగారం & వెండి రేటు సూచన (IBJA / మాన్యువల్)' : '🪙 Gold & Silver Rate Reference (IBJA / Local Quote)'}
              </h4>
              <p class="hyd-tracker-sub" id="hyd-tracker-sub">
                ${isBullionVerified
                  ? (isTe ? 'ధృవీకరించబడిన IBJA / API రేట్లు లోడ్ అయ్యాయి.' : 'Verified IBJA benchmark rates loaded. Tap any purity card to apply.')
                  : isBullionCached
                    ? (isTe ? 'చివరి పనిదినం యొక్క ధృవీకరించబడిన IBJA రేట్లు లోడ్ అయ్యాయి.' : `Last verified IBJA benchmark loaded (${LIVE_RATES.bullionSource || 'IBJA'}). Tap any purity card to apply.`)
                    : (isTe ? 'లైవ్ బులియన్ API కీ సెట్ చేయబడలేదు — క్రింది ఇన్‌పుట్‌లో మీ స్థానిక రేటును నమోదు చేయండి లేదా IBJA పేజీ చూడండి.' : 'Live IBJA/Bullion verification pending — values below are editable reference figures, not live quotes.')}
              </p>
            </div>
          </div>
          <div class="hyd-actions-group">
            <button type="button" class="btn-hyd-refresh" id="btn-hyd-refresh" title="${isTe ? 'ధర రీఫ్రెష్ చేయండి' : 'Refresh Price Now'}">
              <span class="refresh-icon">🔄</span> <span id="txt-hyd-refresh">${isTe ? 'ధర రీఫ్రెష్' : 'Sync Rates'}</span>
            </button>
            <a href="./gold-silver-rates.html" class="btn-groww-link" title="Open Official IBJA Gold & Silver Rates Page">
              <span>🪙 IBJA Rates & Charts ↗</span>
            </a>
          </div>
        </div>

        <div id="hyd-refresh-msg" style="display:none; padding:0.4rem 0.75rem; margin-bottom:0.75rem; background:rgba(34,197,94,0.15); border:1px solid #16a34a; border-radius:6px; color:#15803d; font-size:0.8rem; font-weight:600;">
          ✓ ${isTe ? 'రేట్లు అప్‌డేట్ చేయబడ్డాయి.' : 'Rates sync completed.'}
        </div>

        <!-- 4 Editable Reference Cards -->
        <div class="hyd-rates-grid">
          <div class="hyd-rate-card hyd-24k" id="hyd-card-24k" title="Click to apply 24K reference rate">
            <span class="rate-badge">24 Karat (999)</span>
            <span class="rate-main-val" id="hyd-rate-24k">₹${p1g_24k.toLocaleString('en-IN')}</span>
            <span class="rate-sub-text" id="hyd-sub-24k">₹${cur24k.toLocaleString('en-IN')} / 10gm</span>
            <div class="hyd-card-badge" style="font-size:0.72rem; color:${hasBullionRates ? 'var(--status-gain)' : 'var(--status-warn)'}; font-weight:700; margin-top:0.25rem;">${isBullionVerified ? 'Verified Rate' : isBullionCached ? 'Last Verified IBJA' : 'Reference (Editable)'}</div>
            <span class="btn-apply-rate">${isTe ? '24K వర్తింపజేయి' : 'Tap to Apply 24K'}</span>
          </div>

          <div class="hyd-rate-card hyd-22k" id="hyd-card-22k" title="Click to apply 22K reference rate" style="border:2px solid var(--primary-color, #10b981);">
            <span class="rate-badge">22 Karat (916)</span>
            <span class="rate-main-val" id="hyd-rate-22k">₹${p1g_22k.toLocaleString('en-IN')}</span>
            <span class="rate-sub-text" id="hyd-sub-22k">₹${cur22k.toLocaleString('en-IN')} / 10gm</span>
            <div class="hyd-card-badge" style="font-size:0.72rem; color:${hasBullionRates ? 'var(--status-gain)' : 'var(--status-warn)'}; font-weight:700; margin-top:0.25rem;">${isBullionVerified ? 'Verified Rate' : isBullionCached ? 'Last Verified IBJA' : 'Reference (Editable)'}</div>
            <span class="btn-apply-rate">${isTe ? '22K వర్తింపజేయి' : 'Tap to Apply 22K'}</span>
          </div>

          <div class="hyd-rate-card hyd-18k" id="hyd-card-18k" title="Click to apply 18K reference rate">
            <span class="rate-badge">18 Karat (750)</span>
            <span class="rate-main-val" id="hyd-rate-18k">₹${p1g_18k.toLocaleString('en-IN')}</span>
            <span class="rate-sub-text" id="hyd-sub-18k">₹${cur18k.toLocaleString('en-IN')} / 10gm</span>
            <div class="hyd-card-badge" style="font-size:0.72rem; color:${hasBullionRates ? 'var(--status-gain)' : 'var(--status-warn)'}; font-weight:700; margin-top:0.25rem;">${isBullionVerified ? 'Verified Rate' : isBullionCached ? 'Last Verified IBJA' : 'Reference (Editable)'}</div>
            <span class="btn-apply-rate">${isTe ? '18K వర్తింపజేయి' : 'Tap to Apply 18K'}</span>
          </div>

          <div class="hyd-rate-card hyd-silver">
            <span class="rate-badge">Silver (999)</span>
            <span class="rate-main-val" id="hyd-rate-silver">₹${Math.round(curSilver / 1000).toLocaleString('en-IN')}</span>
            <span class="rate-sub-text" id="hyd-sub-silver">₹${curSilver.toLocaleString('en-IN')} / 1 KG</span>
            <span class="rate-info-pill">${isBullionVerified ? 'Verified Spot' : isBullionCached ? 'Last Verified IBJA' : 'Reference Only'}</span>
          </div>
        </div>

        <!-- Price Per Gram Table -->
        <div class="hyd-table-wrapper">
          <div class="hyd-table-title-bar">
            <span>📊 ${isTe ? 'గ్రాముల వారీగా అంచనా పట్టిక' : 'Gold Price Per Gram Breakdown'}</span>
            <span class="groww-tag">${isBullionVerified ? (LIVE_RATES.bullionSource || 'Provider quote') : 'Editable Reference'}</span>
          </div>
          <div style="overflow-x:auto;">
            <table class="hyd-rate-table">
              <thead>
                <tr>
                  <th>GRAM / బరువు</th>
                  <th>24K GOLD</th>
                  <th>22K GOLD</th>
                  <th>18K GOLD</th>
                </tr>
              </thead>
              <tbody>
                <tr class="row-gold-wt" data-wt="1" title="Click to calculate for 1 Gram">
                  <td><strong>1 Gram</strong></td>
                  <td>₹${(1 * p1g_24k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(1 * p1g_22k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(1 * p1g_18k).toLocaleString('en-IN')}.00</td>
                </tr>
                <tr class="row-gold-wt" data-wt="8" title="Click to calculate for 8 Grams (1 Savaran / Pavan)">
                  <td><strong>8 Gram (1 Savaran)</strong></td>
                  <td>₹${(8 * p1g_24k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(8 * p1g_22k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(8 * p1g_18k).toLocaleString('en-IN')}.00</td>
                </tr>
                <tr class="row-gold-wt" data-wt="10" title="Click to calculate for 10 Grams">
                  <td><strong>10 Gram</strong></td>
                  <td>₹${(10 * p1g_24k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(10 * p1g_22k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(10 * p1g_18k).toLocaleString('en-IN')}.00</td>
                </tr>
                <tr class="row-gold-wt" data-wt="12" title="Click to calculate for 12 Grams (1 Tola Market)">
                  <td><strong>12 Gram (1 Tola)</strong></td>
                  <td>₹${(12 * p1g_24k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(12 * p1g_22k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(12 * p1g_18k).toLocaleString('en-IN')}.00</td>
                </tr>
                <tr class="row-gold-wt" data-wt="100" title="Click to calculate for 100 Grams (Biscuits/Bars)">
                  <td><strong>100 Gram</strong></td>
                  <td>₹${(100 * p1g_24k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(100 * p1g_22k).toLocaleString('en-IN')}.00</td>
                  <td>₹${(100 * p1g_18k).toLocaleString('en-IN')}.00</td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div class="hyd-tracker-footer">
          <span class="hyd-updated-text">
            🕒 ${isTe ? 'ధర మూలం:' : 'Source:'} <strong id="hyd-rate-updated">${isBullionVerified || isBullionCached ? (LIVE_RATES.bullionSource || 'Provider quote') : 'Manual / Reference (See /gold-silver-rates for IBJA)'}</strong>
          </span>
          <span class="hyd-status-tag" id="hyd-status-tag">
            ${isBullionVerified ? '🟢 Verified API Rate' : isBullionCached ? '🟢 Last Verified IBJA' : '🟡 Reference Rate — Edit Below'}
          </span>
        </div>
      </div>

      <!-- Calculation Inputs -->
      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'బంగారం రకం (Purity):' : 'Gold Purity:'}</label>
          <select id="gd-pur" class="select-control">
            <option value="22" selected>22 Karat (916 KDM - ₹${p1g_22k.toLocaleString('en-IN')}/g)</option>
            <option value="24">24 Karat (999 Pure - ₹${p1g_24k.toLocaleString('en-IN')}/g)</option>
            <option value="18">18 Karat (750 - ₹${p1g_18k.toLocaleString('en-IN')}/g)</option>
            <option value="14">14 Karat (585 - ₹${Math.round((cur24k * 0.585) / 10).toLocaleString('en-IN')}/g)</option>
          </select>
        </div>

        <div class="form-group">
          <label>${isTe ? 'రేటు (₹ per 10g / తులం):' : 'Rate (₹ per 10g / Tola):'}</label>
          <input type="number" id="gd-r" class="form-control" value="${cur22k}">
          <div class="preset-row">
            <button type="button" class="preset-pill active" id="pill-r-22k">22K (₹${cur22k.toLocaleString('en-IN')})</button>
            <button type="button" class="preset-pill" id="pill-r-24k">24K (₹${cur24k.toLocaleString('en-IN')})</button>
            <button type="button" class="preset-pill" id="pill-r-18k">18K (₹${cur18k.toLocaleString('en-IN')})</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'నగల బరువు (Weight Grams):' : 'Ornament Weight (Grams):'}</label>
          <input type="number" step="0.01" id="gd-w" class="form-control" value="11.66">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '1', this)">1g</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '4', this)">4g</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '8', this)">8g (1 Savaran)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '10', this)">10g</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gd-w', '11.66', this)">11.66g (1 Tola)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '12', this)">12g (1 Tola Market)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '20', this)">20g</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '50', this)">50g</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-w', '100', this)">100g</button>
          </div>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'తరుగు శాతం (Wastage / VA %):' : 'Wastage (VA %):'}</label>
          <input type="number" step="0.5" id="gd-va" class="form-control" value="10">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gd-va', '6', this)">6%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-va', '8', this)">8%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gd-va', '10', this)">10%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-va', '12', this)">12%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-va', '14', this)">14%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-va', '16', this)">16%</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'కూలీ (Making Charges ₹/gram):' : 'Making Charges (₹/gram):'}</label>
          <input type="number" id="gd-mk" class="form-control" value="250">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gd-mk', '150', this)">₹150/g</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gd-mk', '250', this)">₹250/g</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-mk', '350', this)">₹350/g</button>
            <button type="button" class="preset-pill" onclick="setPreset('gd-mk', '500', this)">₹500/g</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'పాత బంగారం మినహాయింపు (Old Gold ₹):' : 'Old Gold Exchange (₹):'}</label>
          <input type="number" id="gd-old" class="form-control" value="0">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-gd"><span>⚡</span> ${isTe ? 'బంగారం బిల్లు లెక్కించు' : 'Calculate Gold Bill'}</button>

      <!-- Live Calculation Output Card -->
      <div class="output-card" id="gd-output" style="display:flex; flex-direction:column; gap:1rem; margin-top:1.25rem;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం చెల్లించాల్సిన నగదు (Net Payable)' : 'Net Payable Amount'}</span>
          <span class="output-hero-val" id="gd-net">₹0</span>
          <div style="font-size:0.95rem; font-weight:600; color:var(--text-muted); margin-top:0.35rem;" id="gd-hero-sub">
            Including 3% GST & Making Charges
          </div>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'బంగారం స్వచ్ఛమైన విలువ' : 'Base Gold Value'}</span>
            <span class="breakdown-val" id="gd-metal">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'తరుగు & కూలీ ఖర్చులు' : 'VA + Making Charges'}</span>
            <span class="breakdown-val" id="gd-chg">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'జీఎస్టీ పన్ను (3% GST)' : 'GST (3%)'}</span>
            <span class="breakdown-val" id="gd-tax">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'గ్రాముకు సగటు ఖర్చు' : 'Effective Rate / Gram'}</span>
            <span class="breakdown-val" id="gd-eff-gram">₹0 / g</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="gd-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="gd-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  // Attach card click handlers for 1-tap rate applying
  const card24 = document.getElementById('hyd-card-24k');
  const card22 = document.getElementById('hyd-card-22k');
  const card18 = document.getElementById('hyd-card-18k');
  const purSelect = document.getElementById('gd-pur');
  const rInput = document.getElementById('gd-r');

  const recalculate = (shouldSave = false) => {
    const rate10g = parseFloat(document.getElementById('gd-r').value) || 0;
    const wt = parseFloat(document.getElementById('gd-w').value) || 0;
    const va = parseFloat(document.getElementById('gd-va').value) || 0;
    const mk = parseFloat(document.getElementById('gd-mk').value) || 0;
    const oldDeduct = parseFloat(document.getElementById('gd-old').value) || 0;

    const metal = wt * (rate10g / 10);
    const vaCost = (metal * va) / 100;
    const mkCost = wt * mk;
    const subtotal = metal + vaCost + mkCost;
    const gst = subtotal * 0.03;
    const net = Math.max(0, subtotal + gst - oldDeduct);
    const effRatePerGram = wt > 0 ? (net / wt) : 0;

    document.getElementById('gd-net').textContent = formatCurrency(net);
    document.getElementById('gd-metal').textContent = formatCurrency(metal);
    document.getElementById('gd-chg').textContent = formatCurrency(vaCost + mkCost);
    document.getElementById('gd-tax').textContent = formatCurrency(gst);
    document.getElementById('gd-eff-gram').textContent = `₹${Math.round(effRatePerGram).toLocaleString('en-IN')} / g`;
    document.getElementById('gd-output').style.display = 'flex';

    const purText = (purSelect && purSelect.options && purSelect.options[purSelect.selectedIndex]) ? purSelect.options[purSelect.selectedIndex].text : '';
    if (shouldSave === true) {
      saveHistory(`Gold Jewellery (${wt}g @ ₹${rate10g.toLocaleString('en-IN')}/10g)`, `Net: ${formatCurrency(net)}`);
    }

    const summary = `✨ AgroCalc - Gold Jewellery Bill (Hyderabad Live Rates):\n` +
      `-----------------------------------\n` +
      `Purity: ${purText}\n` +
      `Weight: ${wt} Grams | Rate: ₹${rate10g.toLocaleString('en-IN')} per 10g (₹${Math.round(rate10g / 10).toLocaleString('en-IN')}/g)\n` +
      `Base Gold Value: ${formatCurrency(metal)}\n` +
      `Wastage / VA (${va}%) & Making: ${formatCurrency(vaCost + mkCost)}\n` +
      `GST (3%): ${formatCurrency(gst)}\n` +
      (oldDeduct > 0 ? `Old Gold Deducted: -${formatCurrency(oldDeduct)}\n` : '') +
      `👉 Net Payable Amount: ${formatCurrency(net)}\n` +
      `Effective Rate per Gram: ₹${Math.round(effRatePerGram).toLocaleString('en-IN')}/g\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc (IBJA Verified Benchmark)`;
    document.getElementById('gd-copy').onclick = () => copyText(summary);
    document.getElementById('gd-share').onclick = () => shareWhatsApp(summary);
  };

  const syncRatePillActive = (purity) => {
    ['24', '22', '18'].forEach((k) => {
      const pill = document.getElementById(`pill-r-${k}k`);
      if (pill) pill.classList.toggle('active', k === purity);
    });
  };

  if (card24) {
    card24.addEventListener('click', () => {
      purSelect.value = '24';
      rInput.value = LIVE_RATES.gold_24k_10g || 137620;
      syncRatePillActive('24');
      recalculate();
    });
  }
  if (card22) {
    card22.addEventListener('click', () => {
      purSelect.value = '22';
      rInput.value = LIVE_RATES.gold_22k_10g || 126150;
      syncRatePillActive('22');
      recalculate();
    });
  }
  if (card18) {
    card18.addEventListener('click', () => {
      purSelect.value = '18';
      rInput.value = LIVE_RATES.gold_18k_10g || 103220;
      syncRatePillActive('18');
      recalculate();
    });
  }

  ['24', '22', '18'].forEach((k) => {
    const pill = document.getElementById(`pill-r-${k}k`);
    if (pill) {
      pill.addEventListener('click', () => {
        purSelect.value = k;
        if (k === '24') rInput.value = LIVE_RATES.gold_24k_10g || 137620;
        else if (k === '22') rInput.value = LIVE_RATES.gold_22k_10g || 126150;
        else if (k === '18') rInput.value = LIVE_RATES.gold_18k_10g || 103220;
        rInput.dataset.userEdited = '0';
        syncRatePillActive(k);
        recalculate();
      });
    }
  });

  // Refresh rate button in banner
  const bannerRefreshBtn = document.getElementById('btn-hyd-refresh');
  if (bannerRefreshBtn) {
    bannerRefreshBtn.addEventListener('click', async () => {
      await fetchLiveRates(true);
      const verified = LIVE_RATES.bullionStatus === 'verified' || LIVE_RATES.bullionStatus === 'live';
      const cached = LIVE_RATES.bullionStatus === 'cached' && Boolean(LIVE_RATES.gold_24k_10g);
      const hasRates = verified || cached;
      const dot = document.getElementById('hyd-pulse-dot');
      const sub = document.getElementById('hyd-tracker-sub');
      const tag = document.getElementById('hyd-status-tag');
      const upd = document.getElementById('hyd-rate-updated');
      if (dot) dot.textContent = hasRates ? '🟢' : '🟡';
      if (sub) {
        sub.textContent = verified
          ? (isTe ? 'ధృవీకరించబడిన IBJA / API రేట్లు లోడ్ అయ్యాయి.' : 'Verified IBJA benchmark rates loaded. Tap any purity card to apply.')
          : cached
            ? (isTe ? 'చివరి పనిదినం యొక్క ధృవీకరించబడిన IBJA రేట్లు లోడ్ అయ్యాయి.' : `Last verified IBJA benchmark loaded (${LIVE_RATES.bullionSource || 'IBJA'}). Tap any purity card to apply.`)
            : (isTe ? 'లైవ్ బులియన్ API కీ సెట్ చేయబడలేదు — క్రింది ఇన్‌పుట్‌లో మీ స్థానిక రేటును నమోదు చేయండి లేదా IBJA పేజీ చూడండి.' : 'Live IBJA/Bullion verification pending — values below are editable reference figures, not live quotes.');
      }
      if (tag) tag.textContent = verified ? '🟢 Verified API Rate' : cached ? '🟢 Last Verified IBJA' : '🟡 Reference Rate — Edit Below';
      if (upd) upd.textContent = verified || cached ? (LIVE_RATES.bullionSource || 'Provider quote') : 'Manual / Reference (See /gold-silver-rates for IBJA)';
      document.querySelectorAll('.hyd-card-badge').forEach((el) => {
        el.style.color = hasRates ? 'var(--status-gain)' : 'var(--status-warn)';
        el.textContent = verified ? 'Verified Rate' : cached ? 'Last Verified IBJA' : 'Reference (Editable)';
      });
    });
  }

  // Purity dropdown change
  purSelect.addEventListener('change', (e) => {
    const p = e.target.value;
    const base24 = LIVE_RATES.gold_24k_10g || 137620;
    if (p === '24') rInput.value = base24;
    else if (p === '22') rInput.value = LIVE_RATES.gold_22k_10g || 126150;
    else if (p === '18') rInput.value = LIVE_RATES.gold_18k_10g || 103220;
    else if (p === '14') rInput.value = Math.round(base24 * 0.585);
    rInput.dataset.userEdited = '0';
    syncRatePillActive(p);
    recalculate();
  });

  // Table row click to apply weight
  document.querySelectorAll('.row-gold-wt').forEach(row => {
    row.addEventListener('click', () => {
      const wt = row.getAttribute('data-wt');
      const wInput = document.getElementById('gd-w');
      if (wInput && wt) {
        wInput.value = wt;
        recalculate();
      }
    });
  });

  // Reactive inputs
  document.getElementById('gd-r').addEventListener('input', (e) => {
    if (e.isTrusted) e.target.dataset.userEdited = '1';
    recalculate(false);
  });
  document.getElementById('gd-w').addEventListener('input', () => recalculate(false));
  document.getElementById('gd-va').addEventListener('input', () => recalculate(false));
  document.getElementById('gd-mk').addEventListener('input', () => recalculate(false));
  document.getElementById('gd-old').addEventListener('input', () => recalculate(false));
  document.getElementById('btn-run-gd').addEventListener('click', () => recalculate(true));

  // Initial calculation on load (without polluting history)
  recalculate(false);
}

function renderChitTool(container, isTe) {
  let mode = 'member'; // 'member' or 'funder'

  const renderUI = () => {
    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${isTe ? '💰 సంపూర్ణ చీటీ కాలిక్యులేటర్ (సభ్యులు & ఆర్గనైజర్)' : '💰 Complete Chit Funds Calculator (Members & Funder)'}</h3>
          <p>${isTe ? 'చీటీ సభ్యులకు (పాట మొత్తం, నెలవారీ డివిడెండ్, నికర వాయిదా) మరియు చీటీ ఫండర్/ఆర్గనైజర్‌కు (5% ఫోర్‌మన్ కమీషన్, టర్నోవర్, లాభం).' : 'Complete chit fund analysis for Members (bid prize money, monthly dividend, net installment) and Funder/Foreman (5% commission, turnover, net profit).'}</p>
        </div>

        <!-- Mode Switcher Tabs -->
        <div class="mode-tabs">
          <button type="button" class="mode-tab ${mode === 'member' ? 'active' : ''}" id="tab-cf-member">
            👥 ${isTe ? 'చీటీ సభ్యుని లెక్క (Member View)' : 'Chit Member View'}
          </button>
          <button type="button" class="mode-tab ${mode === 'funder' ? 'active' : ''}" id="tab-cf-funder">
            💼 ${isTe ? 'ఆర్గనైజర్ / ఫోర్‌మన్ లాభం (Funder View)' : 'Funder / Foreman View'}
          </button>
        </div>

        ${mode === 'member' ? `
          <!-- Member Mode Inputs -->
          <div class="form-grid-3">
            <div class="form-group">
              <label>${isTe ? 'చీటీ విలువ (Chit Value ₹):' : 'Chit Value (₹):'}</label>
              <input type="number" id="cf-v" class="form-control" value="500000">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('cf-v', '100000', this)">₹1L</button>
                <button type="button" class="preset-pill" onclick="setPreset('cf-v', '200000', this)">₹2L</button>
                <button type="button" class="preset-pill active" onclick="setPreset('cf-v', '500000', this)">₹5L</button>
                <button type="button" class="preset-pill" onclick="setPreset('cf-v', '1000000', this)">₹10L</button>
                <button type="button" class="preset-pill" onclick="setPreset('cf-v', '2500000', this)">₹25L</button>
              </div>
            </div>

            <div class="form-group">
              <label>${isTe ? 'మొత్తం నెలలు / సభ్యులు:' : 'Total Months / Members:'}</label>
              <input type="number" id="cf-m" class="form-control" value="25">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('cf-m', '10', this)">10m</button>
                <button type="button" class="preset-pill" onclick="setPreset('cf-m', '20', this)">20m</button>
                <button type="button" class="preset-pill active" onclick="setPreset('cf-m', '25', this)">25m</button>
                <button type="button" class="preset-pill" onclick="setPreset('cf-m', '30', this)">30m</button>
                <button type="button" class="preset-pill" onclick="setPreset('cf-m', '50', this)">50m</button>
              </div>
            </div>

            <div class="form-group">
              <label>${isTe ? 'వేలం పాట తగ్గింపు (Bid Discount ₹):' : 'Auction Bid Discount (₹):'}</label>
              <input type="number" id="cf-b" class="form-control" value="100000">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="applyBidPct(15, this)">15%</button>
                <button type="button" class="preset-pill active" onclick="applyBidPct(20, this)">20% (₹1L)</button>
                <button type="button" class="preset-pill" onclick="applyBidPct(25, this)">25%</button>
                <button type="button" class="preset-pill" onclick="applyBidPct(30, this)">30%</button>
                <button type="button" class="preset-pill" onclick="applyBidPct(40, this)">40% (Max)</button>
              </div>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label>${isTe ? 'పాట పాడిన నెల (Month of Bidding):' : 'Month of Bidding (1 to N):'}</label>
              <input type="number" id="cf-bid-month" class="form-control" value="5">
              <small class="text-muted">${isTe ? 'ఏ నెలలో పాట పాడుకున్నారు? (వడ్డీ రేటు లెక్కింపు కోసం)' : 'Which month did you win the auction? (Used for APR %)'}</small>
            </div>
            <div class="form-group">
              <label>${isTe ? 'ఫోర్‌మన్ కమీషన్ శాతం (Foreman Comm %):' : 'Foreman Commission (%):'}</label>
              <input type="number" step="0.5" id="cf-comm-pct" class="form-control" value="5" readonly style="background:var(--bg-surface-elevated);">
              <small class="text-muted">${isTe ? 'చీటీ ఫండ్ చట్టం 1982 ప్రకారం 5% చట్టబద్ధం' : 'Standard 5% ceiling under Chit Fund Act 1982'}</small>
            </div>
          </div>
        ` : `
          <!-- Funder / Organizer Mode Inputs -->
          <div class="form-grid-3">
            <div class="form-group">
              <label>${isTe ? 'చీటీ గ్రూప్ విలువ (Chit Group Value ₹):' : 'Chit Group Value (₹):'}</label>
              <input type="number" id="cfo-v" class="form-control" value="500000">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('cfo-v', '100000', this)">₹1L</button>
                <button type="button" class="preset-pill" onclick="setPreset('cfo-v', '200000', this)">₹2L</button>
                <button type="button" class="preset-pill active" onclick="setPreset('cfo-v', '500000', this)">₹5L</button>
                <button type="button" class="preset-pill" onclick="setPreset('cfo-v', '1000000', this)">₹10L</button>
              </div>
            </div>

            <div class="form-group">
              <label>${isTe ? 'కాలపరిమితి (Tenure Months):' : 'Scheme Months / Members:'}</label>
              <input type="number" id="cfo-m" class="form-control" value="25">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('cfo-m', '20', this)">20m</button>
                <button type="button" class="preset-pill active" onclick="setPreset('cfo-m', '25', this)">25m</button>
                <button type="button" class="preset-pill" onclick="setPreset('cfo-m', '40', this)">40m</button>
                <button type="button" class="preset-pill" onclick="setPreset('cfo-m', '50', this)">50m</button>
              </div>
            </div>

            <div class="form-group">
              <label>${isTe ? 'నడుపుతున్న గ్రూపుల సంఖ్య (Active Groups):' : 'Number of Running Groups:'}</label>
              <input type="number" id="cfo-groups" class="form-control" value="2">
              <div class="preset-row">
                <button type="button" class="preset-pill" onclick="setPreset('cfo-groups', '1', this)">1 Group</button>
                <button type="button" class="preset-pill active" onclick="setPreset('cfo-groups', '2', this)">2 Groups</button>
                <button type="button" class="preset-pill" onclick="setPreset('cfo-groups', '5', this)">5 Groups</button>
                <button type="button" class="preset-pill" onclick="setPreset('cfo-groups', '10', this)">10 Groups</button>
              </div>
            </div>
          </div>

          <div class="form-grid-2">
            <div class="form-group">
              <label>${isTe ? 'డిఫాల్ట్ రిస్క్ బఫర్ (Default Risk Buffer %):' : 'Risk Reserve Buffer (%):'}</label>
              <input type="number" step="0.5" id="cfo-risk" class="form-control" value="2.0">
              <small class="text-muted">${isTe ? 'సభ్యులు ఆలస్యంగా చెల్లించే రిస్క్ కోసం కేటాయింపు' : 'Provision for member delays & collection expenses'}</small>
            </div>
            <div class="form-group">
              <label>${isTe ? '1వ నెల ఫుల్ చీటీ తీసుకుంటారా? (1st Month Chit):' : 'Take 1st Month Full Chit (₹):'}</label>
              <select id="cfo-first-month" class="select-control">
                <option value="yes" selected>${isTe ? 'అవును (చట్టబద్ధంగా ఫోర్‌మన్ తీసుకుంటారు)' : 'Yes (Foreman takes full value interest-free)'}</option>
                <option value="no">${isTe ? 'కాదు (సాధారణ పాట మాత్రమే)' : 'No (Foreman takes commission only)'}</option>
              </select>
            </div>
          </div>
        `}

        <button class="btn-calc-large" id="btn-run-cf">
          <span>⚡</span> ${mode === 'member' ? (isTe ? 'చీటీ సభ్యుని లెక్కించు' : 'Calculate Member Chit Details') : (isTe ? 'ఆర్గనైజర్ లాభం లెక్కించు' : 'Calculate Funder Turnover & Profit')}
        </button>

        <div class="output-card" id="cf-output" style="display:none;"></div>
      </div>
    `;

    // Tab bindings
    document.getElementById('tab-cf-member').onclick = () => { mode = 'member'; renderUI(); };
    document.getElementById('tab-cf-funder').onclick = () => { mode = 'funder'; renderUI(); };

    // Member helper
    window.applyBidPct = (pct, btn) => {
      const v = parseFloat(document.getElementById('cf-v').value) || 0;
      const bidVal = Math.round(v * (pct / 100));
      setPreset('cf-b', String(bidVal), btn);
    };

    document.getElementById('btn-run-cf').onclick = runCalculation;
  };

  const runCalculation = () => {
    const outCard = document.getElementById('cf-output');

    if (mode === 'member') {
      const val = parseFloat(document.getElementById('cf-v').value) || 0;
      const m = parseInt(document.getElementById('cf-m').value, 10) || 25;
      const bid = parseFloat(document.getElementById('cf-b').value) || 0;
      const bidMonth = parseInt(document.getElementById('cf-bid-month').value, 10) || 5;

      const comm = val * 0.05;
      const pool = Math.max(0, bid - comm);
      const div = pool / m;
      const baseInst = val / m;
      const netInst = Math.max(0, baseInst - div);
      const prizeMoney = val - bid;

      // Effective Borrowing Cost (APR) for winning in month K
      // Remaining installments after winning: (m - bidMonth)
      const remainingMonths = Math.max(1, m - bidMonth);
      const totalPaidAfterBid = remainingMonths * netInst;
      const extraCost = Math.max(0, (totalPaidAfterBid + (bidMonth * netInst)) - prizeMoney);
      const effectiveApr = prizeMoney > 0 ? ((extraCost / prizeMoney) * (12 / m)) * 100 : 0;

      // If saving till end (non-prized member profit)
      const avgMonthlyDividend = div;
      const totalDividendsEarned = avgMonthlyDividend * m;
      const totalActuallyPaid = (baseInst * m) - totalDividendsEarned;
      const saverGain = val - totalActuallyPaid;
      const saverReturnPct = totalActuallyPaid > 0 ? (saverGain / totalActuallyPaid) * 100 : 0;

      outCard.innerHTML = `
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'విజేత చేతికొచ్చే నగదు (Winner Prize Money)' : 'Winner Hand Cash (Prize Money)'}</span>
          <span class="output-hero-val">${formatCurrency(prizeMoney)}</span>
          <div style="font-size:0.9rem; margin-top:4px; opacity:0.85;">
            ${isTe ? `చీటీ మొత్తం: ${formatCurrency(val)} - పాట తగ్గింపు: ${formatCurrency(bid)}` : `Chit: ${formatCurrency(val)} - Auction Discount: ${formatCurrency(bid)}`}
          </div>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నెలవారీ నికర వాయిదా' : 'Net Monthly Installment'}</span>
            <span class="breakdown-val" style="color:var(--primary); font-size:1.15rem;">${formatCurrency(netInst)}</span>
            <small style="color:var(--text-muted); font-size:0.75rem;">(Base: ${formatCurrency(baseInst)} - Div: ${formatCurrency(div)})</small>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'సభ్యునికి వచ్చే డివిడెండ్' : 'Member Monthly Dividend'}</span>
            <span class="breakdown-val" style="color:var(--success); font-size:1.15rem;">+${formatCurrency(div)}</span>
            <small style="color:var(--text-muted); font-size:0.75rem;">(Pool: ${formatCurrency(pool)} / ${m})</small>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ఫోర్‌మన్ కమీషన్ (5%)' : 'Foreman Commission (5%)'}</span>
            <span class="breakdown-val">${formatCurrency(comm)}</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'డివిడెండ్ మొత్తం పూల్' : 'Total Dividend Pool'}</span>
            <span class="breakdown-val">${formatCurrency(pool)}</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'అప్పు ఖర్చు (Effective APR)' : 'Borrowing Cost (APR %)'}</span>
            <span class="breakdown-val" style="color:var(--warning);">${effectiveApr.toFixed(2)}% p.a.</span>
            <small style="color:var(--text-muted); font-size:0.75rem;">(${bidMonth}వ నెలలో పాట పాడితే)</small>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'పొదుపుదారుని లాభం (Saver Gain)' : 'Saver Net Profit'}</span>
            <span class="breakdown-val" style="color:var(--success);">+${formatCurrency(saverGain)} (${saverReturnPct.toFixed(1)}%)</span>
            <small style="color:var(--text-muted); font-size:0.75rem;">(చివరి వరకు ఉంటే)</small>
          </div>
        </div>

        <details class="surface-subtle" style="padding:10px 12px; margin-bottom:10px;">
          <summary style="cursor:pointer; font-weight:700; font-size:0.86rem;">📅 ${isTe ? `నెలవారీ వేలం షెడ్యూల్ (${m} నెలలు)` : `Month-by-Month Auction Schedule (${m} Months)`}</summary>
          <div style="overflow-x:auto; max-height:260px; margin-top:8px;">
            <table class="agro-table">
              <thead><tr><th>Mo</th><th>Est. Bid</th><th>Comm (5%)</th><th>Dividend</th><th>Net Inst.</th><th>Cumulative</th></tr></thead>
              <tbody>
                ${(() => {
                  const rows = [];
                  let cum = 0;
                  for (let mo = 1; mo <= Math.min(m, 60); mo++) {
                    const taper = m > 1 ? Math.max(0, 1 - (mo - 1) / (m - 1)) : 0;
                    const moBid = mo === m ? comm : Math.max(comm, Math.round(bid * taper));
                    const moPool = Math.max(0, moBid - comm);
                    const moDiv = moPool / m;
                    const moNet = Math.max(0, baseInst - moDiv);
                    cum += moNet;
                    rows.push(`<tr><td>${mo}</td><td>${formatCurrency(moBid)}</td><td>${formatCurrency(comm)}</td><td>+${formatCurrency(moDiv)}</td><td><strong>${formatCurrency(moNet)}</strong></td><td>${formatCurrency(cum)}</td></tr>`);
                  }
                  return rows.join('');
                })()}
              </tbody>
            </table>
          </div>
        </details>

        <div class="output-actions-row">
          <button class="btn-copy" id="cf-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="cf-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      `;

      outCard.style.display = 'flex';
      saveHistory(`Chit Member: ${formatCurrency(val)}`, `Prize: ${formatCurrency(prizeMoney)} | Net Inst: ${formatCurrency(netInst)}`);

      const summary = `👥 AgroCalc - Chit Fund Member Settlement Slip:\n` +
        `-----------------------------------\n` +
        `Chit Value: ${formatCurrency(val)} (${m} Months / Members)\n` +
        `Auction Bid Discount: ${formatCurrency(bid)} (${((bid/val)*100).toFixed(1)}%)\n` +
        `👉 Winner Take-Home Prize Money: ${formatCurrency(prizeMoney)}\n` +
        `Foreman 5% Commission: ${formatCurrency(comm)}\n` +
        `Dividend Pool Distributed: ${formatCurrency(pool)}\n` +
        `👉 Monthly Dividend per Member: +${formatCurrency(div)}\n` +
        `👉 Net Monthly Installment: ${formatCurrency(netInst)} (Base: ${formatCurrency(baseInst)})\n` +
        `Effective Borrowing APR: ~${effectiveApr.toFixed(2)}% p.a. (Month ${bidMonth})\n` +
        `Saver Non-Prized Gain: +${formatCurrency(saverGain)} (${saverReturnPct.toFixed(1)}%)\n` +
        `-----------------------------------\n` +
        `📲 Calculated on AgroCalc`;
      document.getElementById('cf-copy').onclick = () => copyText(summary);
      document.getElementById('cf-share').onclick = () => shareWhatsApp(summary);

    } else {
      // Funder / Foreman Mode
      const val = parseFloat(document.getElementById('cfo-v').value) || 0;
      const m = parseInt(document.getElementById('cfo-m').value, 10) || 25;
      const groups = parseInt(document.getElementById('cfo-groups').value, 10) || 1;
      const riskPct = parseFloat(document.getElementById('cfo-risk').value) || 2.0;
      const takesFirstMonth = document.getElementById('cfo-first-month').value === 'yes';

      const monthlyCommPerGroup = val * 0.05;
      const totalMonthlyComm = monthlyCommPerGroup * groups;
      const cumulativeCommission = totalMonthlyComm * m;
      const totalTurnover = val * m * groups;
      const riskBuffer = totalTurnover * (riskPct / 100);
      const netFunderProfit = Math.max(0, cumulativeCommission - riskBuffer);
      const firstMonthCapital = takesFirstMonth ? (val * groups) : 0;

      outCard.innerHTML = `
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'ఫోర్‌మన్ మొత్తం కమీషన్ సంపాదన (Total Cumulative Commission)' : 'Total Cumulative Foreman Commission'}</span>
          <span class="output-hero-val">${formatCurrency(cumulativeCommission)}</span>
          <div style="font-size:0.9rem; margin-top:4px; opacity:0.85;">
            ${isTe ? `నెలవారీ కమీషన్: ${formatCurrency(totalMonthlyComm)} (${groups} గ్రూపులకు)` : `Monthly Comm: ${formatCurrency(totalMonthlyComm)}/mo (${groups} active groups)`}
          </div>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నెలవారీ కమీషన్' : 'Monthly Commission'}</span>
            <span class="breakdown-val" style="color:var(--primary); font-size:1.15rem;">${formatCurrency(totalMonthlyComm)} / mo</span>
            <small style="color:var(--text-muted); font-size:0.75rem;">(${formatCurrency(monthlyCommPerGroup)} × ${groups} groups)</small>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం స్కీమ్ టర్నోవర్' : 'Total Scheme Turnover'}</span>
            <span class="breakdown-val" style="font-size:1.15rem;">${formatCurrency(totalTurnover)}</span>
            <small style="color:var(--text-muted); font-size:0.75rem;">(${formatCurrency(val)} × ${m}m × ${groups})</small>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'డిఫాల్ట్ రిస్క్ బఫర్' : 'Risk Reserve Buffer (${riskPct}%)'}</span>
            <span class="breakdown-val" style="color:var(--warning);">-${formatCurrency(riskBuffer)}</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నికర ఆర్గనైజర్ లాభం' : 'Net Organizer Profit'}</span>
            <span class="breakdown-val" style="color:var(--success); font-size:1.15rem;">${formatCurrency(netFunderProfit)}</span>
          </div>
          ${takesFirstMonth ? `
            <div class="breakdown-item" style="grid-column: 1 / -1; background:rgba(21,128,61,0.08); border-left:3px solid var(--primary);">
              <span class="breakdown-label">${isTe ? '1వ నెల పూర్తి చీటీ మూలధనం (Interest-Free Capital)' : '1st Month Full Chit Interest-Free Capital'}</span>
              <span class="breakdown-val" style="color:var(--primary); font-weight:800;">${formatCurrency(firstMonthCapital)}</span>
              <small style="color:var(--text-muted); font-size:0.75rem;">
                ${isTe ? 'చీటీ ఫండ్ చట్టం ప్రకారం 1వ నెల చీటీని ఆర్గనైజర్ ఎలాంటి పాట తగ్గింపు లేకుండా తీసుకుని వ్యాపారానికి వాడుకోవచ్చు.' : 'Under Chit Fund Act 1982, Foreman is legally entitled to take Month 1 full chit amount without discount.'}
              </small>
            </div>
          ` : ''}
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="cfo-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="cfo-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      `;

      outCard.style.display = 'flex';
      saveHistory(`Chit Funder: ${groups} Groups (${formatCurrency(val)})`, `Cumulative Comm: ${formatCurrency(cumulativeCommission)}`);

      const summary = `💼 AgroCalc - Chit Funder & Foreman Business Report:\n` +
        `-----------------------------------\n` +
        `Chit Scheme: ${formatCurrency(val)} | Tenure: ${m} Months\n` +
        `Active Groups Managed: ${groups} Groups\n` +
        `Total Scheme Turnover: ${formatCurrency(totalTurnover)}\n` +
        `👉 Monthly Foreman Commission: ${formatCurrency(totalMonthlyComm)} / month\n` +
        `👉 Total Cumulative Commission: ${formatCurrency(cumulativeCommission)}\n` +
        `Risk Reserve (${riskPct}%): -${formatCurrency(riskBuffer)}\n` +
        `👉 Net Organizer Profit: ${formatCurrency(netFunderProfit)}\n` +
        (takesFirstMonth ? `1st Month Full Capital: ${formatCurrency(firstMonthCapital)} (0% Interest)\n` : '') +
        `-----------------------------------\n` +
        `📲 Calculated on AgroCalc`;
      document.getElementById('cfo-copy').onclick = () => copyText(summary);
      document.getElementById('cfo-share').onclick = () => shareWhatsApp(summary);
    }
  };

  renderUI();
}

function calculateMonthlyPayment(principal, monthlyRate, months) {
  if (![principal, monthlyRate, months].every(Number.isFinite) || principal < 0 || monthlyRate < 0 || months <= 0) return NaN;
  if (monthlyRate === 0 || principal === 0) return principal / months;
  return principal * (monthlyRate / -Math.expm1(-months * Math.log1p(monthlyRate)));
}

function renderLoanTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🏦 హోమ్ & పర్సనల్ లోన్ ఈఎంఐ (ప్రీ-పేమెంట్ సేవర్)' : '🏦 Home & Personal Loan EMI (Prepayment Saver)'}</h3>
        <p>${isTe ? 'నెలవారీ ఈఎంఐ, మొత్తం వడ్డీ మరియు అదనపు ప్రీ-పేమెంట్‌తో ఎన్ని లక్షల వడ్డీ ఆదా అవుతుందో లెక్కించండి.' : 'Calculate monthly EMI, total interest, and see how much interest & tenure you save with prepayments.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label for="ln-a">${isTe ? 'రుణ మొత్తం (Loan Amount ₹):' : 'Loan Principal (₹):'}</label>
          <input type="number" id="ln-a" class="form-control" value="2500000">
          <div class="preset-row">
            <button class="preset-pill" onclick="setPreset('ln-a', '500000', this)">₹5 Lakh</button>
            <button class="preset-pill" onclick="setPreset('ln-a', '2500000', this)">₹25 Lakh</button>
            <button class="preset-pill" onclick="setPreset('ln-a', '5000000', this)">₹50 Lakh</button>
          </div>
        </div>

        <div class="form-group">
          <label for="ln-r">${isTe ? 'వడ్డీ రేటు (% p.a):' : 'Interest Rate (% p.a):'}</label>
          <input type="number" step="0.1" id="ln-r" class="form-control" value="8.5">
          <div class="preset-row">
            <button class="preset-pill" onclick="setPreset('ln-r', '8.5', this)">8.5% (Home)</button>
            <button class="preset-pill" onclick="setPreset('ln-r', '10.5', this)">10.5% (Personal)</button>
            <button class="preset-pill" onclick="setPreset('ln-r', '12.0', this)">12.0%</button>
          </div>
        </div>

        <div class="form-group">
          <label for="ln-y">${isTe ? 'కాలపరిమితి (Tenure Years):' : 'Loan Tenure (Years):'}</label>
          <input type="number" id="ln-y" class="form-control" value="20">
          <div class="preset-row">
            <button class="preset-pill" onclick="setPreset('ln-y', '5', this)">5 Yrs</button>
            <button class="preset-pill" onclick="setPreset('ln-y', '15', this)">15 Yrs</button>
            <button class="preset-pill" onclick="setPreset('ln-y', '20', this)">20 Yrs</button>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label for="ln-extra">${isTe ? 'అదనపు నెలవారీ ప్రీ-పేమెంట్ (Extra Monthly ₹):' : 'Extra Monthly Prepayment (₹, optional):'}</label>
          <input type="number" id="ln-extra" class="form-control" value="5000" placeholder="0">
        </div>
        <div class="form-group">
          <label for="ln-type">${isTe ? 'రుణ రకం (Loan Type):' : 'Loan Type:'}</label>
          <select id="ln-type" class="select-control">
            <option value="home" selected>Home Loan (గృహ రుణం - Reducing Balance)</option>
            <option value="personal">Personal Loan (వ్యక్తిగత రుణం)</option>
            <option value="flat">Flat Rate vs Reducing APR (ఫ్లాట్ వడ్డీ విశ్లేషణ)</option>
            <option value="mudra">PM Mudra Loan (పీఎం ముద్రా - PMMY)</option>
            <option value="education">Education Loan (విద్యా రుణం)</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-ln">${window.AgroIcons?.render('calc', { size: 16 }) || ''} ${isTe ? 'ఈఎంఐ & ప్రీ-పేమెంట్ లాభం లెక్కించు' : 'Calculate EMI & Prepayment Savings'}</button>
      <p id="ln-output-status" class="worksheet-validation" role="status" hidden></p>
      <div class="output-card" id="ln-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'నెలవారీ ఈఎంఐ (Monthly EMI)' : 'Standard Monthly EMI'}</span>
          <span class="output-hero-val" id="ln-emi">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం సాధారణ వడ్డీ' : 'Total Interest Payable'}</span><span class="breakdown-val" id="ln-int">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం అసలు + వడ్డీ' : 'Total Repayment'}</span><span class="breakdown-val" id="ln-tot">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'ప్రీ-పేమెంట్‌తో ఆదా అయ్యే వడ్డీ' : 'Interest Saved via Prepayment'}</span><span class="breakdown-val" id="ln-saved-int" style="color:var(--success);">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'సవరించిన కాలవ్యవధి' : 'Revised Tenure'}</span><span class="breakdown-val" id="ln-time-saved" style="color:var(--success);">0 Years</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="ln-copy">${window.AgroIcons?.render('copy', { size: 16 }) || ''} ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ln-share">${window.AgroIcons?.render('share', { size: 16 }) || ''} ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('ln-type').addEventListener('change', (e) => {
    const t = e.target.value;
    if (t === 'mudra') {
      document.getElementById('ln-a').value = '500000';
      document.getElementById('ln-r').value = '8.75';
      document.getElementById('ln-y').value = '5';
    } else if (t === 'flat') {
      document.getElementById('ln-r').value = '10.0';
    }
  });

  bindWorksheetCalculation(container, 'btn-run-ln', 'ln-output', (save) => {
    const P = document.getElementById('ln-a').valueAsNumber;
    const annualR = document.getElementById('ln-r').valueAsNumber;
    const yrs = document.getElementById('ln-y').valueAsNumber;
    const extraMo = parseFloat(document.getElementById('ln-extra').value) || 0;
    const loanType = document.getElementById('ln-type').value;

    const n = yrs * 12;
    if (!Number.isInteger(n) || ![P, annualR, n, extraMo].every(Number.isFinite) || P <= 0 || annualR < 0 || n <= 0 || n > 1200 || extraMo < 0
      || !Number.isFinite(P * (1 + annualR / 100 * yrs))) {
      return isTe ? 'సరైన రుణ మొత్తం, వడ్డీ, కాలపరిమితి నమోదు చేయండి (గరిష్ఠంగా 100 సంవత్సరాలు).' : 'Enter a positive principal, non-negative rate and prepayment, and a term of up to 100 years.';
    }

    const setLoanSummary = (summary) => {
      document.getElementById('ln-copy').onclick = () => copyText(summary);
      document.getElementById('ln-share').onclick = () => shareWhatsApp(summary);
    };

    if (loanType === 'flat') {
      const flatInterestTotal = P * (annualR / 100) * yrs;
      const flatTotal = P + flatInterestTotal;
      const flatEmi = flatTotal / n;
      const effectiveApr = n > 1 ? ((2 * n) / (n + 1)) * annualR : annualR;

      document.getElementById('ln-emi').textContent = `${formatCurrency(flatEmi)} / mo`;
      document.getElementById('ln-int').textContent = `${formatCurrency(flatInterestTotal)} (Flat Total)`;
      document.getElementById('ln-tot').textContent = formatCurrency(flatTotal);
      document.getElementById('ln-saved-int').textContent = `Approx. APR: ~${effectiveApr.toFixed(1)}% p.a.`;
      document.getElementById('ln-saved-int').style.color = '#eab308';
      document.getElementById('ln-time-saved').textContent = `Flat ${annualR}% = ~${effectiveApr.toFixed(1)}% Reducing`;
      setLoanSummary(`Loan EMI: ${formatCurrency(flatEmi)}/mo\nFlat interest: ${formatCurrency(flatInterestTotal)}\nTotal repayment: ${formatCurrency(flatTotal)}\nApproximate reducing APR: ${effectiveApr.toFixed(1)}%\nTerm: ${n} months`);
      if (save) saveHistory(`Flat Loan: ${formatCurrency(P)} @ ${annualR}% flat`, `EMI: ${formatCurrency(flatEmi)}/mo (Approx. APR: ~${effectiveApr.toFixed(1)}%)`);
      return;
    }

    const r = (annualR / 12) / 100;
    const emi = calculateMonthlyPayment(P, r, n);
    const standardTotal = emi * n;
    const standardInterest = standardTotal - P;

    // Simulation with extra prepayment
    let balance = P;
    let prepayTotalInterest = 0;
    let actualMonths = 0;
    const effectiveMonthlyPay = emi + extraMo;

    while (balance > 0 && actualMonths < n) {
      actualMonths++;
      const moInterest = balance * r;
      prepayTotalInterest += moInterest;
      const principalPaid = Math.min(balance, effectiveMonthlyPay - moInterest);
      balance -= principalPaid;
      if (balance <= 0) break;
    }

    const interestSaved = Math.max(0, standardInterest - prepayTotalInterest);
    const monthsSaved = Math.max(0, n - actualMonths);
    const yearsSaved = (monthsSaved / 12).toFixed(1);

    document.getElementById('ln-emi').textContent = `${formatCurrency(emi)} / mo`;
    document.getElementById('ln-int').textContent = formatCurrency(standardInterest);
    document.getElementById('ln-tot').textContent = formatCurrency(standardTotal);
    document.getElementById('ln-saved-int').textContent = extraMo > 0 ? `+${formatCurrency(interestSaved)} Saved` : '₹0 (Add extra EMI)';
    document.getElementById('ln-time-saved').textContent = `${extraMo > 0 ? actualMonths : n} ${isTe ? 'నెలలు' : 'months'}`;
    document.getElementById('ln-saved-int').style.color = 'var(--success)';
    if (save) saveHistory(`Loan: ${formatCurrency(P)} @ ${annualR}%`, `EMI: ${formatCurrency(emi)}/mo x ${yrs}y (Saved: ${formatCurrency(interestSaved)})`);

    const summary = `🏦 Loan EMI & Prepayment Summary:\nPrincipal: ${formatCurrency(P)}\nRate: ${annualR}% p.a. for ${yrs} Years\n👉 Monthly EMI: ${formatCurrency(emi)}/month\nTotal Regular Interest: ${formatCurrency(standardInterest)}
Total Repayment: ${formatCurrency(standardTotal)}
Revised Tenure: ${extraMo > 0 ? actualMonths : n} months\nWith Extra ₹${extraMo}/mo Prepayment:\n💰 Interest Saved: ${formatCurrency(interestSaved)}\n⏱️ Loan Closes ${yearsSaved} Years Earlier!`;
    setLoanSummary(summary);
  });
}

function renderSalaryTool(container, isTe) {
  const pfCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.pfPtRules) || { defaultMonthlyPfInr: 1800, telanganaPtMonthlyInr: 200 };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '💵 నెల జీతం లెక్క (Salary In-Hand)' : '💵 Monthly Salary Take-Home Calculator'}</h3>
        <p>${isTe ? 'పీఎఫ్ మరియు పన్నులు పోనూ చేతికి వచ్చే నికర జీతం లెక్కించండి.' : 'Calculate exact monthly in-hand cash after PF and taxes.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label>Annual CTC (₹):</label><input type="number" id="sl-c" class="form-control" value="600000"></div>
        <div class="form-group"><label>Monthly PF (₹):</label><input type="number" id="sl-p" class="form-control" value="${pfCfg.defaultMonthlyPfInr}"></div>
        <div class="form-group"><label>Prof. Tax (PT ₹/mo):</label><input type="number" id="sl-t" class="form-control" value="${pfCfg.telanganaPtMonthlyInr}"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-sl"><span>⚡</span> Calculate In-Hand</button>
      <div class="output-card" id="sl-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Monthly In-Hand Cash</span><span class="output-hero-val" id="sl-in">₹0</span></div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Monthly Gross</span><span class="breakdown-val" id="sl-gross">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">PF & PT Deductions</span><span class="breakdown-val" id="sl-ded" style="color:var(--danger);">-₹0</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="sl-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="sl-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-sl').addEventListener('click', () => {
    const ctc = parseFloat(document.getElementById('sl-c').value) || 0;
    const pf = parseFloat(document.getElementById('sl-p').value) || 0;
    const pt = parseFloat(document.getElementById('sl-t').value) || 0;
    const grossMonthly = ctc / 12;
    const deductions = pf + pt;
    const inHand = Math.max(0, grossMonthly - deductions);

    document.getElementById('sl-in').textContent = formatCurrency(inHand);
    document.getElementById('sl-gross').textContent = formatCurrency(grossMonthly);
    document.getElementById('sl-ded').textContent = `-${formatCurrency(deductions)}`;
    document.getElementById('sl-output').style.display = 'flex';
    saveHistory(`Salary CTC: ${formatCurrency(ctc)}`, `In-Hand: ${formatCurrency(inHand)}/mo`);

    const summary = `💼 AgroCalc - CTC to In-Hand Salary Breakdown:\n` +
      `-----------------------------------\n` +
      `Annual CTC: ${formatCurrency(ctc)}\n` +
      `Monthly Gross Salary: ${formatCurrency(grossMonthly)}\n` +
      `Monthly Deductions (PF: ${formatCurrency(pf)} + PT: ${formatCurrency(pt)}): -${formatCurrency(deductions)}\n` +
      `👉 Monthly In-Hand Cash Salary: ${formatCurrency(inHand)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('sl-copy').onclick = () => copyText(summary);
    document.getElementById('sl-share').onclick = () => shareWhatsApp(summary);
  });
}

function renderHouseTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🏗️ ఇంటి నిర్మాణ ఖర్చు & మెటీరియల్' : '🏗️ House Construction Estimator'}</h3>
        <p>${isTe ? 'నిర్మాణ స్థలం (Sq. Ft) ఆధారంగా సిమెంట్, ఇనుము మరియు బడ్జెట్ అంచనా.' : 'Estimate budget, cement bags, steel tons, and bricks from built-up area.'}</p>
      </div>

      <div class="form-grid-2">
        <div class="form-group"><label>Built-up Area (Sq. Ft):</label><input type="number" id="hs-a" class="form-control" value="1200"></div>
        <div class="form-group"><label>Standard Rate (₹/sqft):</label><input type="number" id="hs-r" class="form-control" value="1900"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-hs"><span>⚡</span> Estimate Construction</button>
      <div class="output-card" id="hs-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Total Construction Budget</span><span class="output-hero-val" id="hs-tot">₹0</span></div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Cement Bags</span><span class="breakdown-val" id="hs-c">0 Bags</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Steel</span><span class="breakdown-val" id="hs-s">0 Tons</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="hs-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="hs-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-hs').addEventListener('click', () => {
    const area = parseFloat(document.getElementById('hs-a').value) || 0;
    const rate = document.getElementById('hs-r').valueAsNumber;
    if (!Number.isFinite(rate) || rate < 0 || area < 0 || !Number.isSafeInteger(Math.round(area * rate))) {
      document.getElementById('hs-output').style.display = 'none';
      showToast(isTe ? 'విస్తీర్ణం, ధరను తనిఖీ చేయండి.' : 'Check the area and price.');
      return;
    }
    const total = area * rate;
    const cement = Math.round(area * 0.45);
    const steel = (area * 3.5) / 1000;

    document.getElementById('hs-tot').textContent = formatCurrency(total);
    document.getElementById('hs-c').textContent = `${cement.toLocaleString()} Bags`;
    document.getElementById('hs-s').textContent = `${steel.toFixed(2)} Tons`;
    document.getElementById('hs-output').style.display = 'flex';
    saveHistory(`Construction: ${area} sqft`, formatCurrency(total));

    const summary = `🏡 AgroCalc - House Construction Estimate:\n` +
      `-----------------------------------\n` +
      `Built-up Area: ${area.toLocaleString()} Sq.Ft\n` +
      `Standard Rate: ₹${rate.toLocaleString()} / Sq.Ft\n` +
      `👉 Total Construction Budget: ${formatCurrency(total)}\n` +
      `Cement Required: ~${cement.toLocaleString()} Bags\n` +
      `Steel Required: ~${steel.toFixed(2)} Tons\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('hs-copy').onclick = () => copyText(summary);
    document.getElementById('hs-share').onclick = () => shareWhatsApp(summary);
  });
}

function renderPowerTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '💡 సమగ్ర కరెంట్ బిల్లు & ఉపకరణాల యూనిట్లు (All Power Types)' : '💡 Comprehensive Electricity (Power) Bill & Appliances'}</h3>
        <p>${isTe ? 'ఇంటి కరెంట్ స్లాబ్‌లు, దుకాణాల కమర్షియల్, వ్యవసాయ ఉచిత విద్యుత్ రాయితీ మరియు గృహోపకరణాల యూనిట్ల విశ్లేషణ.' : 'Domestic telescopic slabs, commercial tariffs, 24-hr free agriculture power subsidy, and appliance power audit.'}</p>
      </div>

      <div class="form-group" style="margin-bottom:1rem;">
        <label>${isTe ? 'విద్యుత్ కనెక్షన్ రకం (Select Power Type):' : 'Electricity Connection Type:'}</label>
        <select id="eb-mode" class="select-control">
          <option value="domestic" selected>${isTe ? 'ఇంటి కరెంట్ - LT-I టెలిస్కోపిక్ స్లాబ్‌లు (Domestic Slab Bill)' : 'Domestic LT-I (Telescopic Slab Bill)'}</option>
          <option value="commercial">${isTe ? 'దుకాణాలు & ఆఫీసులు - LT-II (Commercial Tariff)' : 'Commercial LT-II (Shops & Offices)'}</option>
          <option value="agri">${isTe ? 'రైతుల ఉచిత కరెంట్ రాయితీ (Agri 24-Hr Free Power Subsidy)' : 'Agri 24-Hr Free Power Subsidy Value'}</option>
          <option value="industrial">${isTe ? 'పరిశ్రమలు & మిల్లులు - LT-III (Industrial)' : 'Industrial LT-III (Flour mills & Workshops)'}</option>
          <option value="appliances">${isTe ? 'గృహోపకరణాల యూనిట్ల లెక్కింపు (Home Appliances Wattage Audit)' : 'Home Appliance Wattage & Daily Units Audit'}</option>
          <option value="solar">${isTe ? 'రూఫ్‌టాప్ సోలార్ నెట్-మీటరింగ్ & రాయితీ (Solar Net-Metering & PM Surya Ghar)' : 'Rooftop Solar Net-Metering & PM Surya Ghar Subsidy'}</option>
        </select>
      </div>

      <!-- 1. Domestic & Commercial Panel -->
      <div id="eb-panel-meter">
        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'కాల్చిన యూనిట్లు (Units Consumed kWh):' : 'Units Consumed (kWh):'}</label>
            <input type="number" id="eb-u" class="form-control" value="180">
            <div class="preset-row">
              <button class="preset-pill" onclick="document.getElementById('eb-u').value='85'">85 U</button>
              <button class="preset-pill" onclick="document.getElementById('eb-u').value='180'">180 U</button>
              <button class="preset-pill" onclick="document.getElementById('eb-u').value='320'">320 U</button>
              <button class="preset-pill" onclick="document.getElementById('eb-u').value='550'">550 U</button>
            </div>
          </div>
          <div class="form-group">
            <label>${isTe ? 'కనెక్టెడ్ లోడ్ (Connected Load kW):' : 'Connected Load (kW):'}</label>
            <input type="number" id="eb-kw" class="form-control" value="2">
          </div>
          <div class="form-group">
            <label>${isTe ? 'ఫేజ్ రకం (Phase):' : 'Power Phase:'}</label>
            <select id="eb-phase" class="select-control">
              <option value="1">Single Phase (సింగిల్ ఫేజ్)</option>
              <option value="3">3 Phase (త్రీ ఫేజ్)</option>
            </select>
          </div>
        </div>
      </div>

      <!-- 2. Agri Free Power Panel -->
      <div id="eb-panel-agri" style="display:none;">
        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'బోరు మోటార్ పవర్ (Motor HP):' : 'Borewell Motor HP:'}</label>
            <select id="eb-agri-hp" class="select-control">
              <option value="3">3 HP (~2.2 kW)</option>
              <option value="5" selected>5 HP (~3.7 kW)</option>
              <option value="7.5">7.5 HP (~5.6 kW)</option>
              <option value="10">10 HP (~7.5 kW)</option>
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'రోజుకు నడిచే గంటలు (Hours/Day):' : 'Daily Running Hours:'}</label>
            <input type="number" step="0.5" id="eb-agri-hrs" class="form-control" value="8">
          </div>
          <div class="form-group">
            <label>${isTe ? 'నెలకు రోజులు (Days/Month):' : 'Days in Month:'}</label>
            <input type="number" id="eb-agri-days" class="form-control" value="30">
          </div>
        </div>
      </div>

      <!-- 3. Appliances Audit Panel -->
      <div id="eb-panel-app" style="display:none;">
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:0.75rem;">
          ${isTe ? 'మీ ఇంట్లో వాడే వస్తువుల సంఖ్య మరియు గంటలు నమోదు చేయండి:' : 'Enter quantities and running hours for your household devices:'}
        </p>
        <div class="form-grid-3">
          <div class="form-group"><label>Refrigerator (200W):</label><input type="number" id="eb-app-fridge" class="form-control" value="1" placeholder="count"></div>
          <div class="form-group"><label>AC 1.5 Ton (1500W hrs/day):</label><input type="number" id="eb-app-ac" class="form-control" value="8" placeholder="hrs/day"></div>
          <div class="form-group"><label>Ceiling Fans (75W count):</label><input type="number" id="eb-app-fans" class="form-control" value="3" placeholder="count"></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label>LED Lights (15W count):</label><input type="number" id="eb-app-led" class="form-control" value="6" placeholder="count"></div>
          <div class="form-group"><label>Water Geyser (2000W hrs/day):</label><input type="number" step="0.5" id="eb-app-geyser" class="form-control" value="1" placeholder="hrs/day"></div>
          <div class="form-group"><label>Water Motor (750W hrs/day):</label><input type="number" step="0.5" id="eb-app-pump" class="form-control" value="1" placeholder="hrs/day"></div>
        </div>
      </div>

      <!-- 4. Solar Rooftop Net Metering & Subsidy Panel -->
      <div id="eb-panel-solar" style="display:none;">
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:0.75rem;">
          ${isTe ? 'పీఎం సూర్య ఘర్ ముఫ్త్ బిజిలీ యోజన: నెలకు ఉచిత యూనిట్లు, ప్రభుత్వం ఇచ్చే సబ్సిడీ మరియు కరెంట్ బిల్లు ఆదా.' : 'PM Surya Ghar Muft Bijli Yojana: Solar plant generation, central subsidy up to ₹78,000 & bill savings.'}
        </p>
        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'సోలార్ ప్లాంట్ సామర్థ్యం (Plant kW):' : 'Solar Plant Capacity (kW):'}</label>
            <select id="eb-sol-kw" class="select-control">
              <option value="1">1 kW (~120 Units/mo)</option>
              <option value="2">2 kW (~240 Units/mo)</option>
              <option value="3" selected>3 kW (~360-390 Units/mo)</option>
              <option value="5">5 kW (~600-650 Units/mo)</option>
              <option value="10">10 kW (~1,200 Units/mo)</option>
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'ప్రస్తుత నెల కరెంట్ యూనిట్లు (Monthly Units Consumed):' : 'Current Monthly Units Consumed:'}</label>
            <input type="number" id="eb-sol-units" class="form-control" value="320">
          </div>
          <div class="form-group">
            <label>${isTe ? 'సగటు యూనిట్ ధర (Avg Grid Rate ₹/Unit):' : 'Grid Electricity Rate (₹/kWh):'}</label>
            <input type="number" step="0.5" id="eb-sol-rate" class="form-control" value="7.5">
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-eb">
        <span>⚡</span> ${isTe ? 'కరెంట్ లెక్కించు' : 'Calculate Power Bill / Units'}
      </button>

      <div class="output-card" id="eb-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label" id="eb-hero-lbl">${isTe ? 'మొత్తం చెల్లించాల్సిన కరెంట్ బిల్లు' : 'Total Power Bill Payable'}</span>
          <span class="output-hero-val" id="eb-tot">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'యూనిట్ల శక్తి ఛార్జీలు' : 'Energy Charges'}</span><span class="breakdown-val" id="eb-energy">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'ఫిక్స్‌డ్ & కస్టమర్ ఛార్జీలు' : 'Fixed & Customer Fee'}</span><span class="breakdown-val" id="eb-fixed">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'ఎలక్ట్రిసిటీ డ్యూటీ (ED)' : 'Electricity Duty'}</span><span class="breakdown-val" id="eb-ed">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'స్లాబ్ కేటగిరీ' : 'Tariff Group'}</span><span class="breakdown-val" id="eb-grp">--</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="eb-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="eb-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('eb-mode').addEventListener('change', (e) => {
    const m = e.target.value;
    document.getElementById('eb-panel-meter').style.display = (m === 'domestic' || m === 'commercial' || m === 'industrial') ? 'block' : 'none';
    document.getElementById('eb-panel-agri').style.display = m === 'agri' ? 'block' : 'none';
    document.getElementById('eb-panel-app').style.display = m === 'appliances' ? 'block' : 'none';
    document.getElementById('eb-panel-solar').style.display = m === 'solar' ? 'block' : 'none';
  });

  document.getElementById('btn-run-eb').addEventListener('click', () => {
    const mode = document.getElementById('eb-mode').value;
    let totalBill = 0;
    let energyCharges = 0;
    let fixedCharges = 0;
    let ed = 0;
    let groupName = '';

    if (mode === 'domestic') {
      const u = parseFloat(document.getElementById('eb-u').value) || 0;
      const kw = parseFloat(document.getElementById('eb-kw').value) || 1;

      // Telangana TGSPDCL / TSSPDCL Telescopic Slabs
      if (u <= 100) {
        // Group A: 0-100 Units
        groupName = 'Group A (0-100 U)';
        if (u <= 50) energyCharges = u * 1.95;
        else energyCharges = (50 * 1.95) + ((u - 50) * 3.10);
        fixedCharges = 25 + (kw * 10);
      } else if (u <= 200) {
        // Group B: 101-200 Units
        groupName = 'Group B (101-200 U)';
        energyCharges = (100 * 3.40) + ((u - 100) * 4.80);
        fixedCharges = 45 + (kw * 10);
      } else {
        // Group C: >200 Units (Full telescopic high slabs)
        groupName = 'Group C (>200 U)';
        let rem = u;
        let cEnergy = 0;
        if (rem > 800) { cEnergy += (rem - 800) * 10.0; rem = 800; }
        if (rem > 400) { cEnergy += (rem - 400) * 9.50; rem = 400; }
        if (rem > 300) { cEnergy += (rem - 300) * 9.00; rem = 300; }
        if (rem > 200) { cEnergy += (rem - 200) * 7.70; rem = 200; }
        if (rem > 0)   { cEnergy += rem * 5.10; }
        energyCharges = cEnergy;
        fixedCharges = 70 + (kw * 15);
      }

      ed = u * 0.06; // Electricity duty 6 paise/unit
      totalBill = energyCharges + fixedCharges + ed;

      document.getElementById('eb-hero-lbl').textContent = isTe ? 'మొత్తం ఇంటి కరెంట్ బిల్లు' : 'Total Domestic Power Bill';
      document.getElementById('eb-tot').textContent = formatCurrency(totalBill);
      document.getElementById('eb-energy').textContent = formatCurrency(energyCharges);
      document.getElementById('eb-fixed').textContent = formatCurrency(fixedCharges);
      document.getElementById('eb-ed').textContent = formatCurrency(ed);
      document.getElementById('eb-grp').textContent = groupName;
    } else if (mode === 'commercial') {
      const u = parseFloat(document.getElementById('eb-u').value) || 0;
      const kw = parseFloat(document.getElementById('eb-kw').value) || 2;
      groupName = 'Commercial LT-II';
      if (u <= 50) energyCharges = u * 7.00;
      else energyCharges = (50 * 7.00) + ((u - 50) * 10.50);
      fixedCharges = kw * 75;
      ed = u * 0.06;
      totalBill = energyCharges + fixedCharges + ed;

      document.getElementById('eb-hero-lbl').textContent = isTe ? 'కమర్షియల్ షాప్ కరెంట్ బిల్లు' : 'Commercial Power Bill';
      document.getElementById('eb-tot').textContent = formatCurrency(totalBill);
      document.getElementById('eb-energy').textContent = formatCurrency(energyCharges);
      document.getElementById('eb-fixed').textContent = formatCurrency(fixedCharges);
      document.getElementById('eb-ed').textContent = formatCurrency(ed);
      document.getElementById('eb-grp').textContent = `${kw} kW Connected`;
    } else if (mode === 'agri') {
      const hp = parseFloat(document.getElementById('eb-agri-hp').value) || 5;
      const hrs = parseFloat(document.getElementById('eb-agri-hrs').value) || 8;
      const days = parseFloat(document.getElementById('eb-agri-days').value) || 30;

      // 1 HP = 0.746 kW
      const monthlyUnits = hp * 0.746 * hrs * days;
      // Standard commercial rate for farm power is ~₹7.20/unit
      const subsidyValue = monthlyUnits * 7.20;

      document.getElementById('eb-hero-lbl').textContent = isTe ? 'ప్రభుత్వ ఉచిత కరెంట్ రాయితీ విలువ' : 'Govt Free Agri Power Subsidy';
      document.getElementById('eb-tot').textContent = formatCurrency(subsidyValue);
      document.getElementById('eb-tot').style.color = 'var(--success)';
      document.getElementById('eb-energy').textContent = `${Math.round(monthlyUnits)} kWh (Units)`;
      document.getElementById('eb-fixed').textContent = `₹0 (100% Free)`;
      document.getElementById('eb-ed').textContent = `${hp} HP Motor`;
      document.getElementById('eb-grp').textContent = `${hrs} hrs/day x ${days} days`;
    } else if (mode === 'industrial') {
      const u = parseFloat(document.getElementById('eb-u').value) || 0;
      const kw = parseFloat(document.getElementById('eb-kw').value) || 5;
      energyCharges = u * 7.65;
      fixedCharges = kw * 80;
      ed = u * 0.06;
      totalBill = energyCharges + fixedCharges + ed;

      document.getElementById('eb-hero-lbl').textContent = isTe ? 'ఇండస్ట్రియల్ LT-III కరెంట్ బిల్లు' : 'Industrial Power Bill';
      document.getElementById('eb-tot').textContent = formatCurrency(totalBill);
      document.getElementById('eb-energy').textContent = formatCurrency(energyCharges);
      document.getElementById('eb-fixed').textContent = formatCurrency(fixedCharges);
      document.getElementById('eb-ed').textContent = formatCurrency(ed);
      document.getElementById('eb-grp').textContent = `LT-III (${kw} kW)`;
    } else if (mode === 'appliances') {
      const fridgeCount = parseFloat(document.getElementById('eb-app-fridge').value) || 0;
      const acHrs = parseFloat(document.getElementById('eb-app-ac').value) || 0;
      const fans = parseFloat(document.getElementById('eb-app-fans').value) || 0;
      const led = parseFloat(document.getElementById('eb-app-led').value) || 0;
      const geyserHrs = parseFloat(document.getElementById('eb-app-geyser').value) || 0;
      const pumpHrs = parseFloat(document.getElementById('eb-app-pump').value) || 0;

      // Daily Wh
      const fridgeWh = fridgeCount * 200 * 24 * 0.5; // duty cycle ~50%
      const acWh = acHrs * 1500;
      const fanWh = fans * 75 * 12;
      const ledWh = led * 15 * 6;
      const geyserWh = geyserHrs * 2000;
      const pumpWh = pumpHrs * 750;

      const dailyKwh = (fridgeWh + acWh + fanWh + ledWh + geyserWh + pumpWh) / 1000;
      const monthlyUnits = dailyKwh * 30;
      // Est. average tariff ~₹6.50/unit
      totalBill = monthlyUnits * 6.50;

      document.getElementById('eb-hero-lbl').textContent = isTe ? 'ఉపకరణాల మొత్తం నెల వినియోగం' : 'Total Monthly Appliances Bill';
      document.getElementById('eb-tot').textContent = formatCurrency(totalBill);
      document.getElementById('eb-energy').textContent = `${monthlyUnits.toFixed(1)} Units / Month`;
      document.getElementById('eb-fixed').textContent = `${dailyKwh.toFixed(1)} Units / Day`;
      document.getElementById('eb-ed').textContent = `AC: ${(acWh * 30 / 1000).toFixed(0)} U/mo`;
      document.getElementById('eb-grp').textContent = `Fridge: ${(fridgeWh * 30 / 1000).toFixed(0)} U/mo`;
    } else if (mode === 'solar') {
      const solKw = parseFloat(document.getElementById('eb-sol-kw').value) || 3;
      const currentUnits = parseFloat(document.getElementById('eb-sol-units').value) || 320;
      const unitRate = parseFloat(document.getElementById('eb-sol-rate').value) || 7.5;

      // Solar generation = kW * 4.2 units/day * 30 days
      const solarGenUnits = Math.round(solKw * 4.2 * 30);
      const netUnits = Math.max(0, currentUnits - solarGenUnits);
      const monthlySavings = Math.min(currentUnits, solarGenUnits) * unitRate;
      const annualSavings = monthlySavings * 12;

      // PM Surya Ghar Central Subsidy
      const subsidy = calculateResidentialSolarSubsidy(solKw);

      const estCost = solKw * 60000;
      const netCustomerCost = Math.max(0, estCost - subsidy);
      const paybackYears = annualSavings > 0 ? (netCustomerCost / annualSavings).toFixed(1) : '4.0';

      totalBill = netUnits * unitRate;

      document.getElementById('eb-hero-lbl').textContent = isTe ? 'నెట్ కరెంట్ బిల్లు (సోలార్ తీసివేయగా)' : 'Net Grid Bill After Solar Offset';
      document.getElementById('eb-tot').textContent = formatCurrency(totalBill);
      document.getElementById('eb-energy').textContent = `${solarGenUnits} Units Solar Gen/mo`;
      document.getElementById('eb-fixed').textContent = `₹${subsidy.toLocaleString('en-IN')} Govt Subsidy`;
      document.getElementById('eb-ed').textContent = `+${formatCurrency(monthlySavings)}/mo Saved`;
      document.getElementById('eb-grp').textContent = `Payback: ${paybackYears} Years`;
      groupName = `${solKw}kW Solar, Subsidy ₹${subsidy.toLocaleString('en-IN')}`;
    }

    document.getElementById('eb-output').style.display = 'flex';

    saveHistory(`Power Bill (${mode})`, `Total: ${formatCurrency(totalBill)}`);

    const summary = `💡 Electricity Power Calculation (${mode.toUpperCase()}):\nTotal: ${formatCurrency(totalBill)}\nEnergy Charges: ${formatCurrency(energyCharges)}\nDetails: ${groupName}`;
    document.getElementById('eb-copy').onclick = () => copyText(summary);
    document.getElementById('eb-share').onclick = () => shareWhatsApp(summary);
  });
}

function renderWaterTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🚰 నీళ్ల ట్యాంక్ కెపాసిటీ & మోటార్ టైమ్' : '🚰 Water Tank Capacity & Motor Time'}</h3>
        <p>${isTe ? 'ట్యాంక్ ఎన్ని లీటర్లు పడుతుందో మరియు మోటార్ ఎన్ని నిమిషాల్లో నింపుతుందో తెలుసుకోండి.' : 'Calculate tank liters and time taken by pump to fill.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ట్యాంక్ వ్యాసం (Diameter - Feet):' : 'Diameter (Feet):'}</label>
          <input type="number" id="wt-d" class="form-control" value="4">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('wt-d', '3', this)">3 Ft (~500L)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('wt-d', '4', this)">4 Ft (~1000L)</button>
            <button type="button" class="preset-pill" onclick="setPreset('wt-d', '5', this)">5 Ft (~2000L)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ట్యాంక్ ఎత్తు (Height - Feet):' : 'Height (Feet):'}</label>
          <input type="number" id="wt-h" class="form-control" value="5">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('wt-h', '3', this)">3 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('wt-h', '4', this)">4 Ft</button>
            <button type="button" class="preset-pill active" onclick="setPreset('wt-h', '5', this)">5 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('wt-h', '6', this)">6 Ft</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'మోటార్ సామర్థ్యం (Motor HP - Custom Edit):' : 'Motor HP (Editable):'}</label>
          <input type="number" step="0.25" id="wt-hp" class="form-control" value="1.0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('wt-hp', '0.5', this)">0.5 HP</button>
            <button type="button" class="preset-pill active" onclick="setPreset('wt-hp', '1.0', this)">1.0 HP</button>
            <button type="button" class="preset-pill" onclick="setPreset('wt-hp', '1.5', this)">1.5 HP</button>
            <button type="button" class="preset-pill" onclick="setPreset('wt-hp', '2.0', this)">2.0 HP</button>
            <button type="button" class="preset-pill" onclick="setPreset('wt-hp', '3.0', this)">3.0 HP</button>
            <button type="button" class="preset-pill" onclick="setPreset('wt-hp', '5.0', this)">5.0 HP</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-wt"><span>⚡</span> Calculate Tank Volume</button>
      <div class="output-card" id="wt-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Capacity</span><span class="output-hero-val" id="wt-lit">0 Liters</span></div>
        <div class="output-breakdown-grid"><div class="breakdown-item"><span class="breakdown-label">Fill Time</span><span class="breakdown-val" id="wt-tm">0 Mins</span></div></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="wt-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="wt-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-wt').addEventListener('click', () => {
    const d = parseFloat(document.getElementById('wt-d').value) || 0;
    const h = parseFloat(document.getElementById('wt-h').value) || 0;
    const hp = parseFloat(document.getElementById('wt-hp').value) || 1.0;
    const liters = Math.PI * Math.pow(d / 2, 2) * h * 28.3168;
    const mins = liters / (hp * 50);

    document.getElementById('wt-lit').textContent = `${Math.round(liters).toLocaleString()} Liters`;
    document.getElementById('wt-tm').textContent = `${Math.ceil(mins)} Mins`;
    document.getElementById('wt-output').style.display = 'flex';
    saveHistory(`Water Tank: ${d}x${h}ft`, `${Math.round(liters).toLocaleString()} L`);

    const summary = `💧 AgroCalc - Water Tank Capacity & Fill Time:\n` +
      `-----------------------------------\n` +
      `Cylindrical Tank: Diameter ${d} ft × Height ${h} ft\n` +
      `👉 Tank Capacity: ${Math.round(liters).toLocaleString()} Liters\n` +
      `Pump HP: ${hp} HP (~${hp*50} L/min)\n` +
      `👉 Motor Fill Time: ~${Math.ceil(mins)} Minutes (~${(mins/60).toFixed(1)} Hours)\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('wt-copy').onclick = () => copyText(summary);
    document.getElementById('wt-share').onclick = () => shareWhatsApp(summary);
  });
}

function renderWordsTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <h3 style="margin:0;">${isTe ? '✍️ అంకెలను అక్షరాల్లోకి మార్చండి (Rupees & Intl)' : '✍️ Number to Words (Rupees & Intl)'}</h3>
          <span class="tool-tag-pill" style="background:#ede9fe; color:#6d28d9; padding:4px 10px; border-radius:999px; font-size:0.75rem; font-weight:700;">Math & Science</span>
        </div>
        <p>${isTe ? 'అంకెలను భారతీయ రూపాయి మాటల్లో (లక్షలు, కోట్లు) మరియు చెక్/ఇన్‌వాయిస్ పదాల్లోకి మార్చండి.' : 'Convert numbers into Indian currency words (Lakhs, Crores) and International words.'}</p>
      </div>

      <div class="form-group" style="margin-top:1rem;">
        <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'మార్చాల్సిన సంఖ్య (NUMBER TO CONVERT):' : 'NUMBER TO CONVERT'}</label>
        <input type="text" id="wrd-in" class="form-control" value="1250000" placeholder="e.g. 1250000" style="font-size:1.15rem; font-weight:600;">
        <div class="preset-row" style="margin-top:6px;">
          <button type="button" class="preset-pill" onclick="document.getElementById('wrd-in').value='5000'; document.getElementById('wrd-in').dispatchEvent(new Event('input'));">₹5,000</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('wrd-in').value='50000'; document.getElementById('wrd-in').dispatchEvent(new Event('input'));">₹50,000</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('wrd-in').value='1250000'; document.getElementById('wrd-in').dispatchEvent(new Event('input'));">₹12.5 Lakh</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('wrd-in').value='5000000'; document.getElementById('wrd-in').dispatchEvent(new Event('input'));">₹50 Lakh</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('wrd-in').value='10000000'; document.getElementById('wrd-in').dispatchEvent(new Event('input'));">₹1 Crore</button>
        </div>
      </div>

      <div id="wrd-result-area" style="margin-top:1.25rem;"></div>
    </div>
  `;

  function getRawWords(numStr) {
    const clean = numStr.toString().replace(/,/g, '').trim();
    const match = /^([+-]?)(\d{0,11})(?:\.(\d{1,2}))?$/.exec(clean);
    if (!match || (!match[2] && !match[3])) return { numFormatted: '--', indianWords: '--', chequeText: '--' };
    const [, sign, whole, decPart = ''] = match;
    const intPart = whole || '0';

    const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
      'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
    const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

    function twoD(n) {
      if (n < 20) return units[n];
      return (tens[Math.floor(n / 10)] + ' ' + units[n % 10]).trim();
    }

    let nBig;
    try { nBig = BigInt(intPart); } catch (e) { return { numFormatted: clean, indianWords: '--', chequeText: '--' }; }
    
    let words = [];
    if (nBig === 0n) {
      words = ['Zero'];
    } else {
      let s = intPart;
      const last3 = parseInt(s.slice(-3), 10);
      s = s.slice(0, -3);

      if (last3 > 0) {
        const h = Math.floor(last3 / 100);
        const r = last3 % 100;
        let str = (h > 0 ? units[h] + ' Hundred ' : '') + (r > 0 ? twoD(r) : '');
        words.unshift(str.trim());
      }

      const scales = ['Thousand', 'Lakh', 'Crore'];
      let idx = 0;
      while (s.length > 0 && idx < scales.length) {
        const chunk = parseInt(s.slice(-2), 10);
        s = s.slice(0, -2);
        if (chunk > 0) words.unshift(`${twoD(chunk)} ${scales[idx]}`);
        idx++;
      }
      if (s.length > 0) {
        const remaining = parseInt(s, 10);
        if (remaining > 0) words.unshift(`${twoD(remaining)} Arab`);
      }
    }

    const negative = sign === '-' && (nBig !== 0n || Number(decPart) > 0);
    const baseWords = (negative ? 'Minus ' : '') + words.join(' ').trim();
    let paiseText = '';
    if (decPart) {
      const p = Number(decPart.padEnd(2, '0'));
      if (p > 0) paiseText = ` and ${twoD(p)} Paise`;
    }

    const indianWords = `${baseWords} Rupees${paiseText} Only`;
    const chequeText = `INR ${baseWords}${paiseText} Only`;

    const numFormatted = (negative ? '-' : '') + nBig.toLocaleString('en-IN') + (decPart ? '.' + decPart : '');

    return { numFormatted, indianWords, chequeText };
  }

  function update() {
    const val = document.getElementById('wrd-in').value.trim();
    const resArea = document.getElementById('wrd-result-area');
    if (!resArea) return;

    const { numFormatted, indianWords, chequeText } = getRawWords(val);
    const valid = numFormatted !== '--';
    resArea.dataset.resultValid = String(valid);

    resArea.innerHTML = `
      <div class="res-hero-box">
        <div class="res-hero-main" style="font-size:1.45rem; line-height:1.35;">${indianWords}</div>
        <div class="res-hero-sub" style="font-size:0.95rem; margin-top:6px; opacity:0.9;">Formatted: ₹ ${numFormatted}</div>
      </div>

      <div class="breakdown-table-card">
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Number Input</span>
          <span class="breakdown-row-val">${numFormatted}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Indian Rupees Format</span>
          <span class="breakdown-row-val" style="color:var(--text-main); font-weight:700;">${indianWords}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Cheque / Invoice Text</span>
          <span class="breakdown-row-val" style="color:var(--primary); font-weight:750;">${chequeText}</span>
        </div>
      </div>

      <p class="worksheet-validation" role="status" ${valid ? 'hidden' : ''}>${isTe ? 'గరిష్ఠంగా 11 అంకెలు, రెండు దశాంశ స్థానాలు నమోదు చేయండి.' : 'Enter up to 11 whole digits and two decimal places.'}</p>
      <div class="tool-action-trio" ${valid ? '' : 'hidden'}>
        <button class="btn-action-save" id="wrd-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
        <button class="btn-action-copy" id="wrd-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
        <button class="btn-action-whatsapp" id="wrd-btn-whatsapp">💬 WhatsApp</button>
      </div>
    `;

    const summary = `✍️ AgroCalc - Number to Words Report:\n` +
      `-----------------------------------\n` +
      `Amount: ₹ ${numFormatted}\n` +
      `In Words: ${indianWords}\n` +
      `Cheque Text: ${chequeText}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('wrd-btn-save').onclick = () => saveHistory(`Words: ₹${numFormatted}`, indianWords);
    document.getElementById('wrd-btn-copy').onclick = () => copyText(summary);
    document.getElementById('wrd-btn-whatsapp').onclick = () => shareWhatsApp(summary);
  }

  document.getElementById('wrd-in').addEventListener('input', update);
  update();
}

// 5. DEDICATED FLOOR TILES & SKIRTING ESTIMATOR
function renderTilesTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🧱 ఫ్లోరింగ్ టైల్స్ & స్కిర్టింగ్ లెక్కింపు' : '🧱 Floor Tiles & Skirting Calculator'}</h3>
        <p>${isTe ? 'గది కొలతలు, టైల్ సైజు (2x2, 4x2), బాక్స్‌ల లెక్క, వేస్టేజ్ %, టైల్ జిగురు (Adhesive) & గ్రౌట్.' : 'Calculate exact tile boxes, pieces, cutting wastage %, adhesive bags, and total tile cost.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label>${isTe ? 'గది పొడవు (Length - Feet):' : 'Room Length (Feet):'}</label><input type="number" id="tl-l" class="form-control" value="15"></div>
        <div class="form-group"><label>${isTe ? 'గది వెడల్పు (Width - Feet):' : 'Room Width (Feet):'}</label><input type="number" id="tl-w" class="form-control" value="12"></div>
        <div class="form-group">
          <label>${isTe ? 'టైల్ సైజు (Tile Size):' : 'Tile Dimensions:'}</label>
          <select id="tl-s" class="select-control">
            <option value="4" selected>2 × 2 ft (4 sq.ft / tile)</option>
            <option value="8">2 × 4 ft (8 sq.ft / tile - GVT)</option>
            <option value="1">1 × 1 ft (1 sq.ft - Parking/Bath)</option>
            <option value="2.25">1.5 × 1.5 ft (2.25 sq.ft)</option>
            <option value="12">4 × 3 ft (12 sq.ft - Slab Tile)</option>
            <option value="custom">${isTe ? 'కస్టమ్ సైజు (Custom Dimensions)' : 'Custom Dimensions (Editable)'}</option>
          </select>
        </div>
      </div>

      <div id="tl-custom-dim-row" class="form-grid-2" style="display:none; margin-top:8px; padding:12px; background:var(--bg-card-alt); border-radius:var(--radius-md); border:1px dashed var(--border-color);">
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'టైల్ పొడవు (Tile Length Feet):' : 'Tile Length (Feet):'}</label>
          <input type="number" step="0.1" id="tl-cust-l" class="form-control" value="2.5">
        </div>
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'టైల్ వెడల్పు (Tile Width Feet):' : 'Tile Width (Feet):'}</label>
          <input type="number" step="0.1" id="tl-cust-w" class="form-control" value="2.5">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'బాక్స్‌కి విస్తీర్ణం (Sq.Ft/Box):' : 'Coverage per Box (Sq.Ft):'}</label>
          <input type="number" step="0.5" id="tl-box-sqft" class="form-control" value="16">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('tl-box-sqft', '10', this)">10 Sq.Ft</button>
            <button type="button" class="preset-pill active" onclick="setPreset('tl-box-sqft', '16', this)">16 Sq.Ft (2x2 4pcs)</button>
            <button type="button" class="preset-pill" onclick="setPreset('tl-box-sqft', '32', this)">32 Sq.Ft (2x4 4pcs)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కటింగ్ & స్కిర్టింగ్ వేస్టేజ్ (%):' : 'Wastage & Skirting (%):'}</label>
          <input type="number" id="tl-waste" class="form-control" value="10">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('tl-waste', '5', this)">5% (Straight)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('tl-waste', '10', this)">10% (Std)</button>
            <button type="button" class="preset-pill" onclick="setPreset('tl-waste', '15', this)">15% (Diagonal)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ధర (Tile Rate ₹/Sq.Ft):' : 'Tile Rate (₹/Sq.Ft):'}</label>
          <input type="number" id="tl-rate" class="form-control" value="48">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('tl-rate', '35', this)">₹35 (Ceramic)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('tl-rate', '48', this)">₹48 (Vitrified)</button>
            <button type="button" class="preset-pill" onclick="setPreset('tl-rate', '65', this)">₹65 (GVT)</button>
            <button type="button" class="preset-pill" onclick="setPreset('tl-rate', '95', this)">₹95 (Granite)</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-tl"><span>⚡</span> ${isTe ? 'టైల్స్ & బాక్స్‌లు లెక్కించు' : 'Calculate Tiles & Order'}</button>

      <div class="output-card" id="tl-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'ఆర్డర్ చేయాల్సిన మొత్తం బాక్స్‌లు (Total Boxes to Order)' : 'Total Tile Boxes to Order'}</span>
          <span class="output-hero-val" id="tl-boxes">0 Boxes</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Actual Floor Area</span><span class="breakdown-val" id="tl-area">0 Sq.Ft</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Area with Wastage</span><span class="breakdown-val" id="tl-total-sqft">0 Sq.Ft</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Total Tile Pieces</span><span class="breakdown-val" id="tl-cnt">0 Pieces</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Tile Adhesive (20kg bags)</span><span class="breakdown-val" id="tl-adhesive">0 Bags</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Tile Grout Powder</span><span class="breakdown-val" id="tl-grout">0 KG</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Estimated Material Cost</span><span class="breakdown-val" id="tl-cost">₹0</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="tl-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="tl-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const tileSelect = document.getElementById('tl-s');
  const custDimRow = document.getElementById('tl-custom-dim-row');
  if (tileSelect && custDimRow) {
    tileSelect.addEventListener('change', () => {
      custDimRow.style.display = tileSelect.value === 'custom' ? 'grid' : 'none';
    });
  }

  document.getElementById('btn-run-tl').addEventListener('click', () => {
    const l = parseFloat(document.getElementById('tl-l').value) || 0;
    const w = parseFloat(document.getElementById('tl-w').value) || 0;
    const selS = document.getElementById('tl-s').value;
    let tileSize = 4;
    if (selS === 'custom') {
      const cL = parseFloat(document.getElementById('tl-cust-l').value) || 2;
      const cW = parseFloat(document.getElementById('tl-cust-w').value) || 2;
      tileSize = Math.max(0.1, cL * cW);
    } else {
      tileSize = parseFloat(selS) || 4;
    }
    const boxSqft = readNumberOrDefault('tl-box-sqft', 16);
    const wastePct = readNumberOrDefault('tl-waste', 10);
    const rate = readNumberOrDefault('tl-rate', 48);

    const floorArea = l * w;
    if (l < 0 || w < 0 || boxSqft <= 0 || wastePct < 0 || rate < 0 ||
        !Number.isSafeInteger(Math.round(floorArea * (1 + wastePct / 100)))) {
      document.getElementById('tl-output').style.display = 'none';
      showToast(isTe ? 'కొలతలు, అదనపు శాతం, ధరను తనిఖీ చేయండి.' : 'Check the dimensions, waste allowance and price.');
      return;
    }
    const totalAreaWithWaste = floorArea * (1 + (wastePct / 100));
    const totalPieces = roundUpQuantity(totalAreaWithWaste / tileSize);
    const totalBoxes = roundUpQuantity(totalAreaWithWaste / boxSqft);
    const totalCost = totalBoxes * boxSqft * rate;
    const adhesiveBags = Math.ceil(floorArea / 50); // 1 bag of 20kg covers ~50 sq.ft
    const groutKg = Math.ceil(floorArea / 80); // ~1kg per 80 sq.ft

    document.getElementById('tl-boxes').textContent = `${totalBoxes} Boxes`;
    document.getElementById('tl-area').textContent = `${floorArea} Sq.Ft`;
    document.getElementById('tl-total-sqft').textContent = `${Math.round(totalAreaWithWaste)} Sq.Ft (+${wastePct}%)`;
    document.getElementById('tl-cnt').textContent = `${totalPieces} Tiles`;
    document.getElementById('tl-adhesive').textContent = `${adhesiveBags} Bags (20kg each)`;
    document.getElementById('tl-grout').textContent = `${groutKg} KG`;
    document.getElementById('tl-cost').textContent = `₹${Math.round(totalCost).toLocaleString('en-IN')}`;
    document.getElementById('tl-output').style.display = 'flex';

    saveHistory(`Tiles: ${l}x${w}ft (${floorArea} sqft)`, `${totalBoxes} Boxes (${totalPieces} pcs)`);

    const summary = `🧱 AgroCalc - Flooring Tiles & Skirting Report:\n` +
      `-----------------------------------\n` +
      `Room Dimensions: ${l} ft × ${w} ft = ${floorArea} Sq.Ft\n` +
      `Tile Size: ${tileSize} Sq.Ft per tile\n` +
      `Wastage & Skirting Buffer: ${wastePct}%\n` +
      `👉 Boxes to Order: ${totalBoxes} Boxes (${boxSqft} sqft/box)\n` +
      `👉 Total Tiles Required: ${totalPieces} Pieces\n` +
      `Tile Adhesive: ${adhesiveBags} Bags (20kg)\n` +
      `Tile Grout: ${groutKg} KG\n` +
      `Estimated Material Cost: ₹${Math.round(totalCost).toLocaleString('en-IN')}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('tl-copy').onclick = () => copyText(summary);
    document.getElementById('tl-share').onclick = () => shareWhatsApp(summary);
  });
}

// 6. DEDICATED WALL & CEILING PAINT & PUTTY ESTIMATOR
function renderPaintTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🎨 గోడల రంగులు & పుట్టీ లెక్కింపు' : '🎨 Wall Paint & Putty Estimator'}</h3>
        <p>${isTe ? 'బిల్టప్ ఏరియా లేదా గది కొలతల ప్రకారం పుట్టీ బస్తాలు, ప్రైమర్ లీటర్లు మరియు 2-కోట్ల పెయింట్ బకెట్ల అంచనా.' : 'Estimate paintable wall & ceiling area, wall putty bags, primer liters, and 2-coat finish paint buckets.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'కార్పెట్ / బిల్టప్ ఏరియా (Sq.Ft):' : 'Carpet / Built-up Area (Sq.Ft):'}</label>
          <input type="number" id="pt-area" class="form-control" value="1000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pt-area', '600', this)">600 (1BHK)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pt-area', '1000', this)">1000 (2BHK)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-area', '1500', this)">1500 (3BHK)</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-area', '2400', this)">2400 (Duplex)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'సీలింగ్ ఎత్తు (Ceiling Height - Feet):' : 'Ceiling Height (Feet):'}</label>
          <input type="number" id="pt-height" class="form-control" value="10">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pt-height', '9', this)">9 Ft</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pt-height', '10', this)">10 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-height', '12', this)">12 Ft</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'గోడ రకం (Wall Type):' : 'Wall Condition:'}</label>
          <select id="pt-type" class="select-control">
            <option value="new" selected>${isTe ? 'కొత్త ప్లాస్టరింగ్ (Putty + Primer + Paint)' : 'New Plaster (Putty + Primer + Paint)'}</option>
            <option value="repaint">${isTe ? 'రీ-పెయింటింగ్ / పాత గోడ (1 Primer + 2 Paint)' : 'Repainting (1 Primer + 2 Coats Paint)'}</option>
            <option value="exterior">${isTe ? 'బయటి గోడలు (Exterior Apex / Weather-coat)' : 'Exterior Walls (Apex / Weather-coat)'}</option>
          </select>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'పెయింట్ రకం (Paint Quality):' : 'Paint Quality / Tier:'}</label>
          <select id="pt-quality" class="select-control">
            <option value="economy" selected>Tractor Emulsion / Standard (~60 sq.ft/L for 2 coats)</option>
            <option value="premium">Apcolite / Premium Emulsion (~75 sq.ft/L for 2 coats)</option>
            <option value="luxury">Royale / Velvet Luxury (~90 sq.ft/L for 2 coats)</option>
          </select>
        </div>
        <div class="form-group">
          <label>${isTe ? 'లేబర్ కూలీ రేటు (₹/Sq.Ft):' : 'Labor Rate (₹/Sq.Ft):'}</label>
          <input type="number" id="pt-labor" class="form-control" value="12">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('pt-labor', '9', this)">₹9/sqft</button>
            <button type="button" class="preset-pill active" onclick="setPreset('pt-labor', '12', this)">₹12/sqft</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-labor', '15', this)">₹15/sqft</button>
            <button type="button" class="preset-pill" onclick="setPreset('pt-labor', '18', this)">₹18/sqft</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-pt"><span>⚡</span> ${isTe ? 'పెయింట్ & పుట్టీ లెక్కించు' : 'Calculate Paint & Putty'}</button>

      <div class="output-card" id="pt-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'కావాల్సిన ఫినిష్ పెయింట్ (2 Coats Paint)' : 'Total Finish Paint (2 Coats)'}</span>
          <span class="output-hero-val" id="pt-hero-paint">0 Liters</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Total Paintable Area</span><span class="breakdown-val" id="pt-surf-area">0 Sq.Ft</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Wall Putty (40kg bags)</span><span class="breakdown-val" id="pt-putty">0 Bags</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Primer Required</span><span class="breakdown-val" id="pt-primer">0 Liters</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Bucket Recommendations</span><span class="breakdown-val" id="pt-buckets">--</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Estimated Material Cost</span><span class="breakdown-val" id="pt-mat-cost">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Contractor Labor Cost</span><span class="breakdown-val" id="pt-labor-cost">₹0</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="pt-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="pt-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-pt').addEventListener('click', () => {
    const carpetArea = parseFloat(document.getElementById('pt-area').value) || 0;
    const height = parseFloat(document.getElementById('pt-height').value) || 10;
    const wallType = document.getElementById('pt-type').value;
    const quality = document.getElementById('pt-quality').value;
    const laborRate = parseFloat(document.getElementById('pt-labor').value) || 12;

    if (carpetArea <= 0) return alert('Please enter carpet / built-up area.');

    // Thumb-rule: Paintable area = Carpet Area * 3.5 (for 10ft ceiling) adjusted for height
    const paintableArea = Math.round(carpetArea * 3.5 * (height / 10));

    // Coverage per liter for 2 coats
    let paintCoverage = 65;
    let paintCostPerL = 280;
    if (quality === 'premium') { paintCoverage = 75; paintCostPerL = 380; }
    else if (quality === 'luxury') { paintCoverage = 90; paintCostPerL = 600; }

    const paintLiters = Math.ceil(paintableArea / paintCoverage);
    const primerLiters = Math.ceil(paintableArea / 120); // 1 coat primer ~120 sqft/L
    const puttyBags = wallType === 'new' ? Math.ceil(paintableArea / 350) : (wallType === 'repaint' ? Math.ceil(paintableArea / 1000) : 0);

    const b20 = Math.floor(paintLiters / 20);
    const rem20 = paintLiters % 20;
    const b10 = Math.floor(rem20 / 10);
    const rem10 = rem20 % 10;
    const b4 = Math.ceil(rem10 / 4);

    let bucketStr = '';
    if (b20 > 0) bucketStr += `${b20} x 20L `;
    if (b10 > 0) bucketStr += `${b10} x 10L `;
    if (b4 > 0) bucketStr += `${b4} x 4L `;

    const matCost = (paintLiters * paintCostPerL) + (primerLiters * 160) + (puttyBags * 850);
    const laborCost = paintableArea * laborRate;

    document.getElementById('pt-hero-paint').textContent = `${paintLiters} Liters`;
    document.getElementById('pt-surf-area').textContent = `${paintableArea.toLocaleString()} Sq.Ft`;
    document.getElementById('pt-putty').textContent = puttyBags > 0 ? `${puttyBags} Bags (40kg)` : 'Not required';
    document.getElementById('pt-primer').textContent = `${primerLiters} Liters`;
    document.getElementById('pt-buckets').textContent = bucketStr || `${paintLiters} Liters`;
    document.getElementById('pt-mat-cost').textContent = `₹${Math.round(matCost).toLocaleString('en-IN')}`;
    document.getElementById('pt-labor-cost').textContent = `₹${Math.round(laborCost).toLocaleString('en-IN')}`;
    document.getElementById('pt-output').style.display = 'flex';

    saveHistory(`Painting: ${carpetArea} sqft`, `${paintLiters}L Paint, ${puttyBags} Putty Bags`);

    const summary = `🎨 AgroCalc - Wall Paint & Putty Estimate:\n` +
      `-----------------------------------\n` +
      `Built-up / Carpet Area: ${carpetArea} Sq.Ft | Height: ${height} ft\n` +
      `Total Paintable Surface: ${paintableArea.toLocaleString()} Sq.Ft\n` +
      `👉 2-Coat Finish Paint: ${paintLiters} Liters (${bucketStr})\n` +
      `👉 Wall Putty (40kg): ${puttyBags > 0 ? `${puttyBags} Bags` : 'None'}\n` +
      `👉 Primer (1 Coat): ${primerLiters} Liters\n` +
      `Estimated Material Cost: ₹${Math.round(matCost).toLocaleString('en-IN')}\n` +
      `Contractor Labor (₹${laborRate}/sqft): ₹${Math.round(laborCost).toLocaleString('en-IN')}\n` +
      `Total Estimated Budget: ₹${Math.round(matCost + laborCost).toLocaleString('en-IN')}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('pt-copy').onclick = () => copyText(summary);
    document.getElementById('pt-share').onclick = () => shareWhatsApp(summary);
  });
}



function mountCalculatorWidget(container, opts = {}) {
  if (!container) return;
  const isTe = Boolean(opts.isTe);
  const isHome = Boolean(opts.isHome);
  let sciMode = opts.initialSci !== undefined ? Boolean(opts.initialSci) : !isHome;
  let sciDegMode = true;
  const gstOptions = [0, 3, 5, 12, 18, 28];
  const icon = (name) => window.AgroIcons?.render?.(name, { size: 16 }) || '';
  const startingGstRate = gstOptions.includes(STATE.calcGstRate) ? STATE.calcGstRate : 18;
  const conversions = `
    <div class="calc-agro-bar signature-conversions">
      <button class="key-agro" type="button" data-agro="acre" title="1 Acre = 4840 Sq.Yds / 40 Guntas">${icon('wheat')} ${isTe ? 'ఎకరం' : 'Acre → sq yd'}</button>
      <button class="key-agro" type="button" data-agro="gunta" title="1 Gunta = 121 Sq.Yards">${icon('map')} ${isTe ? 'గుంట' : 'Gunta → sq yd'}</button>
      <button class="key-agro" type="button" data-agro="qnt" title="1 Quintal = 100 KG">${icon('scale')} ${isTe ? 'క్వింటాల్' : 'Quintal → kg'}</button>
    </div>`;

  const headerHtml = `
    <div class="home-calc-head">
      <div class="home-calc-title-group">
        <div>
          <h2 class="bento-serif-title">${isTe ? 'కాలిక్యులేటర్' : 'Calculator workspace'}</h2>
        </div>
      </div>
      <div class="home-calc-head-actions">
        <div class="calc-mode-segmented" role="tablist" aria-label="Calculator Mode">
          <button type="button" class="calc-mode-pill ${!sciMode ? 'active' : ''}" data-calc-mode="normal" role="tab" aria-selected="${!sciMode}">${isTe ? 'సాధారణ (Normal)' : 'Normal'}</button>
          <button type="button" class="calc-mode-pill ${sciMode ? 'active' : ''}" data-calc-mode="sci" role="tab" aria-selected="${sciMode}">${isTe ? 'సైంటిఫిక్ (Sci)' : 'Scientific'}</button>
        </div>
      </div>
    </div>
  `;

  container.innerHTML = `
    ${headerHtml}
    <div class="signature-calculator-layout">
    <div class="calc-widget signature-keypad ${isHome ? 'home-calc-widget' : ''}">
      <div class="calc-screen">
        <div class="calc-screen-top">
          <div class="calc-brand-tag">AGROCALC${sciMode ? ' • SCI' : ''}</div>
        </div>
        <div class="expression-line" ${isHome ? '' : 'id="calc-expression"'} data-calc-expr="1" role="group" aria-label="${isTe ? 'గణిత వ్యక్తీకరణ' : 'Mathematical expression'}"></div>
        <div class="result-line" ${isHome ? '' : 'id="calc-result"'} data-calc-res="1" aria-live="polite">0</div>
      </div>

      ${isHome ? conversions : ''}
      <div class="signature-gst">
        <label>${isTe ? 'జీఎస్టీ రేటు' : 'GST rate'}
          <select data-gst-rate>${gstOptions.map((rate) => `<option value="${rate}" ${rate === startingGstRate ? 'selected' : ''}>${rate}%</option>`).join('')}</select>
        </label>
        <button class="key-agro" type="button" data-agro="gst">${icon('receipt')} ${isTe ? 'జీఎస్టీ కలపండి' : 'Add GST'}</button>
      </div>

      <!-- Scientific Functions Bar -->
      <div class="calc-agro-bar" ${isHome ? '' : 'id="calc-sci-bar"'} data-calc-sci-bar="1" style="display:${sciMode ? 'flex' : 'none'}; flex-wrap:wrap; gap:0.35rem; margin-bottom:0.5rem;">
        <button type="button" class="key-agro" ${isHome ? '' : 'id="btn-sci-deg"'} data-sci="deg">DEG</button>
        <button type="button" class="key-agro" data-sci="sin">sin</button>
        <button type="button" class="key-agro" data-sci="cos">cos</button>
        <button type="button" class="key-agro" data-sci="tan">tan</button>
        <button type="button" class="key-agro" data-sci="sqrt">√</button>
        <button type="button" class="key-agro" data-sci="sq">x²</button>
        <button type="button" class="key-agro" data-sci="log">log</button>
        <button type="button" class="key-agro" data-sci="ln">ln</button>
        <button type="button" class="key-agro" data-sci="fact">n!</button>
        <button type="button" class="key-agro" data-sci="pi">π</button>
      </div>

      <div class="keypad standard-keypad">
        <button class="key action" type="button" data-action="clear">C</button>
        <button class="key action" type="button" data-action="paren-open">(</button>
        <button class="key action" type="button" data-action="paren-close">)</button>
        <button class="key action" type="button" data-action="backspace">⌫</button>

        <button class="key action" type="button" data-action="pct">%</button>
        <button class="key action" type="button" data-action="negate">±</button>
        <button class="key op" type="button" data-action="divide">÷</button>
        <button class="key op" type="button" data-action="multiply">×</button>

        <button class="key num" type="button" data-val="7">7</button>
        <button class="key num" type="button" data-val="8">8</button>
        <button class="key num" type="button" data-val="9">9</button>
        <button class="key op" type="button" data-action="subtract">−</button>

        <button class="key num" type="button" data-val="4">4</button>
        <button class="key num" type="button" data-val="5">5</button>
        <button class="key num" type="button" data-val="6">6</button>
        <button class="key op" type="button" data-action="add">+</button>

        <button class="key num" type="button" data-val="1">1</button>
        <button class="key num" type="button" data-val="2">2</button>
        <button class="key num" type="button" data-val="3">3</button>
        <button class="key equals" type="button" data-action="equals">=</button>

        <button class="key num span-2" type="button" data-val="0">0</button>
        <button class="key num" type="button" data-val=".">.</button>
      </div>
      ${isHome ? '' : `<div class="studio-memory" role="group" aria-label="${isTe ? 'లెక్కల మెమరీ' : 'Calculator memory'}">
        <button type="button" class="key-agro" data-memory="clear" aria-label="Clear memory">MC</button>
        <button type="button" class="key-agro" data-memory="recall" aria-label="Recall memory">MR</button>
        <button type="button" class="key-agro" data-memory="add" aria-label="Add to memory">M+</button>
        <button type="button" class="key-agro" data-memory="subtract" aria-label="Subtract from memory">M−</button>
        <span data-memory-status aria-live="polite"></span>
      </div>`}

      <div class="calc-action-bar">
        <button class="btn-copy" type="button" ${isHome ? '' : 'id="btn-calc-copy"'} data-calc-copy="1" style="flex:1;">${icon('copy')} ${isTe ? 'ఫలితం కాపీ' : 'Copy Result'}</button>
        <button class="btn-share" type="button" ${isHome ? '' : 'id="btn-calc-share"'} data-calc-share="1" style="flex:1;">${icon('share')} ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
      </div>
    </div>
    ${isHome ? '' : `<aside class="signature-calculator-side" aria-label="${isTe ? 'త్వరిత సాధనాలు' : 'Keypad tools'}">
      <h3>${isTe ? 'యూనిట్ మార్పులు' : 'Quick conversions'}</h3>
      ${conversions}
      <h3>${isTe ? 'ఇటీవలి లెక్కలు' : 'Recent calculations'}</h3>
      <ul class="signature-calc-recent" data-calc-recent></ul>
      <button type="button" class="workspace-action" data-calc-history>${icon('history')} ${isTe ? 'చరిత్ర చూడండి' : 'View history'}</button>
    </aside>`}
    </div>
  `;

  const sciBar = container.querySelector('[data-calc-sci-bar="1"]');
  const brandTag = container.querySelector('.calc-brand-tag');
  const recent = container.querySelector('[data-calc-recent]');
  const gstRate = container.querySelector('[data-gst-rate]');
  gstRate?.addEventListener('change', () => {
    STATE.calcGstRate = Number(gstRate.value);
    document.querySelectorAll('[data-gst-rate]').forEach((picker) => { picker.value = gstRate.value; });
  });
  container.querySelector('[data-calc-history]')?.addEventListener('click', () => document.getElementById('history-toggle-btn')?.click());

  function update() {
    document.querySelectorAll('[data-calc-expr="1"]').forEach((el) => {
      el.textContent = STATE.calcExpr || STATE.calcLastExpr || '';
    });
    document.querySelectorAll('[data-calc-res="1"]').forEach((el) => {
      el.textContent = STATE.calcResult || '0';
    });
    if (recent) {
      recent.replaceChildren();
      for (const entry of STATE.history.slice(0, 4)) {
        const row = document.createElement('li');
        row.textContent = `${entry.expr} = ${entry.result}`;
        recent.appendChild(row);
      }
      if (!recent.childElementCount) {
        const row = document.createElement('li');
        row.textContent = isTe ? 'ఇటీవలి లెక్కలు లేవు.' : 'No calculations yet.';
        recent.appendChild(row);
      }
    }
  }

  function setSciMode(open) {
    sciMode = Boolean(open);
    if (isHome) STATE.homeCalcSci = sciMode;
    if (sciBar) sciBar.style.display = sciMode ? 'flex' : 'none';
    if (brandTag) brandTag.textContent = `AGROCALC${sciMode ? ' • SCI' : ''}`;
    container.querySelectorAll('[data-calc-mode]').forEach((b) => {
      const active = (b.dataset.calcMode === 'sci') === sciMode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', String(active));
    });
  }

  container.querySelectorAll('[data-calc-mode]').forEach((b) => {
    b.addEventListener('click', () => setSciMode(b.dataset.calcMode === 'sci'));
  });
  const memoryStatus = container.querySelector('[data-memory-status]');
  const readMemory = () => STATE.calcMemory ?? 0;
  const showMemory = () => {
    if (memoryStatus) memoryStatus.textContent = `${isTe ? 'మెమరీ' : 'Memory'} ${readMemory()}`;
  };
  showMemory();
  container.querySelectorAll('[data-memory]').forEach(button => {
    button.onclick = () => {
      const operation = button.dataset.memory;
      if (operation === 'clear') STATE.calcMemory = 0;
      else if (operation === 'recall') {
        const value = String(readMemory());
        if (/[+−×÷(]$/.test(STATE.calcExpr)) STATE.calcExpr += `(${value})`;
        else STATE.calcExpr = value;
        STATE.calcLastExpr = '';
        update();
      } else {
        try {
          const value = STATE.calcExpr ? safeEvaluateMath(STATE.calcExpr) : Number(STATE.calcResult);
          const next = readMemory() + (operation === 'subtract' ? -value : value);
          if (!Number.isFinite(next)) throw new Error();
          STATE.calcMemory = next;
        } catch {
          if (memoryStatus) memoryStatus.textContent = isTe ? 'ముందుగా సరైన లెక్క చేయండి.' : 'Enter a valid calculation first.';
          return;
        }
      }
      showMemory();
    };
  });
  container.querySelector('[data-scroll-below="1"]')?.addEventListener('click', () => {
    document.getElementById('bento-home-grid')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function flashButton(selector) {
    const btn = container.querySelector(selector);
    if (btn) {
      btn.classList.add('key-pressed');
      setTimeout(() => btn.classList.remove('key-pressed'), 120);
    }
  }

  function handleVal(val) {
    if (STATE.calcResult !== '0' && STATE.calcExpr === '') {
      STATE.calcExpr = val;
      STATE.calcResult = '0';
    } else {
      STATE.calcExpr += val;
    }
    update();
  }

  function handleAgro(type) {
    if (type === 'acre') {
      STATE.calcExpr = (!STATE.calcExpr || /[\+\−\×\÷\(\s]$/.test(STATE.calcExpr))
        ? (STATE.calcExpr || '') + '4840'
        : STATE.calcExpr + ' × 4840';
    } else if (type === 'gunta') {
      STATE.calcExpr = (!STATE.calcExpr || /[\+\−\×\÷\(\s]$/.test(STATE.calcExpr))
        ? (STATE.calcExpr || '') + '121'
        : STATE.calcExpr + ' × 121';
    } else if (type === 'qnt') {
      STATE.calcExpr = (!STATE.calcExpr || /[\+\−\×\÷\(\s]$/.test(STATE.calcExpr))
        ? (STATE.calcExpr || '') + '100'
        : STATE.calcExpr + ' × 100';
    } else if (type === 'gst') {
      const baseExpr = STATE.calcExpr && STATE.calcExpr.trim()
        ? STATE.calcExpr
        : (STATE.calcResult && STATE.calcResult !== 'Error' ? STATE.calcResult : '0');
      const rate = Number(gstRate?.value);
      if (!gstOptions.includes(rate)) return;
      STATE.calcExpr = `(${baseExpr}) × ${(1 + rate / 100).toFixed(2)}`;
      handleAction('equals');
      return;
    }
    update();
  }

  function getActiveNum() {
    if (STATE.calcExpr && STATE.calcExpr.trim()) {
      try {
        const clean = STATE.calcExpr.replace(/×/g, '*').replace(/÷/g, '/').replace(/[−–—]/g, '-');
        const v = safeEvaluateMath(clean);
        if (Number.isFinite(v)) return v;
      } catch {}
      return NaN;
    }
    const r = parseFloat(STATE.calcResult);
    return Number.isFinite(r) ? r : 0;
  }

  container.querySelectorAll('[data-sci]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const fn = btn.dataset.sci;
      if (fn === 'deg') {
        sciDegMode = !sciDegMode;
        btn.textContent = sciDegMode ? 'DEG' : 'RAD';
        return;
      }
      if (fn === 'pi') {
        handleVal(String(parseFloat(Math.PI.toFixed(8))));
        return;
      }
      const x = getActiveNum();
      const rad = sciDegMode ? (x * Math.PI) / 180 : x;
      let out;
      if (fn === 'sin') out = Math.sin(rad);
      else if (fn === 'cos') out = Math.cos(rad);
      else if (fn === 'tan') out = Math.tan(rad);
      else if (fn === 'sqrt') out = x < 0 ? NaN : Math.sqrt(x);
      else if (fn === 'sq') out = x * x;
      else if (fn === 'log') out = x <= 0 ? NaN : Math.log10(x);
      else if (fn === 'ln') out = x <= 0 ? NaN : Math.log(x);
      else if (fn === 'fact') {
        const n = Math.floor(x);
        if (n < 0 || n > 170 || n !== x) out = NaN;
        else {
          out = 1;
          for (let k = 2; k <= n; k++) out *= k;
        }
      }
      if (out === undefined || !Number.isFinite(out)) {
        STATE.calcResult = 'Error';
        STATE.calcLastExpr = `${fn}(${x})`;
        STATE.calcExpr = '';
      } else {
        const formatted = parseFloat(out.toFixed(8));
        saveHistory(`${fn}(${x})`, String(formatted));
        STATE.calcLastExpr = `${fn}(${x})`;
        STATE.calcResult = String(formatted);
        STATE.calcExpr = '';
      }
      update();
    });
  });

  function handleAction(action) {
    if (['add', 'subtract', 'multiply', 'divide', 'pct', 'negate'].includes(action)
      && !STATE.calcExpr && STATE.calcLastExpr && Number.isFinite(Number(STATE.calcResult))) {
      STATE.calcExpr = STATE.calcResult;
    }
    if (action === 'clear') {
      STATE.calcExpr = '';
      STATE.calcLastExpr = '';
      STATE.calcResult = '0';
    } else if (action === 'backspace') {
      STATE.calcExpr = STATE.calcExpr.slice(0, -1);
    } else if (action === 'add') STATE.calcExpr += ' + ';
    else if (action === 'subtract') STATE.calcExpr += ' − ';
    else if (action === 'multiply') STATE.calcExpr += ' × ';
    else if (action === 'divide') STATE.calcExpr += ' ÷ ';
    else if (action === 'pct') STATE.calcExpr += '%';
    else if (action === 'negate') {
      if (STATE.calcExpr) STATE.calcExpr = `-(${STATE.calcExpr})`;
    } else if (action === 'paren-open') {
      STATE.calcExpr += '(';
    } else if (action === 'paren-close') {
      STATE.calcExpr += ')';
    } else if (action === 'equals') {
      if (!STATE.calcExpr || !STATE.calcExpr.trim()) {
        update();
        return;
      }
      try {
        const clean = STATE.calcExpr
          .replace(/×/g, '*')
          .replace(/÷/g, '/')
          .replace(/[−–—]/g, '-');
        const evaluated = safeEvaluateMath(clean);
        if (evaluated === undefined || isNaN(evaluated) || !isFinite(evaluated)) {
          STATE.calcResult = 'Error';
        } else {
          const formattedRes = parseFloat(evaluated.toFixed(8));
          saveHistory(STATE.calcExpr, String(formattedRes));
          STATE.calcLastExpr = STATE.calcExpr;
          STATE.calcResult = String(formattedRes);
          STATE.calcExpr = '';
        }
      } catch {
        STATE.calcResult = 'Error';
      }
    }
    update();
  }

  container.querySelectorAll('.key-agro[data-agro]').forEach((btn) => {
    btn.addEventListener('click', () => handleAgro(btn.dataset.agro));
  });

  container.querySelectorAll('.key').forEach((btn) => {
    btn.addEventListener('click', () => {
      const val = btn.dataset.val;
      const action = btn.dataset.action;
      if (val !== undefined) handleVal(val);
      else if (action) handleAction(action);
    });
  });

  if (!isHome) {
    function onCalcKeyDown(e) {
      if (STATE.currentTool !== 'tool-calc') return;
      if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;

      const key = e.key;
      let handled = false;
      if (/^[0-9]$/.test(key)) { handleVal(key); flashButton(`[data-val="${key}"]`); handled = true; }
      else if (key === '.' || key === 'Decimal') { handleVal('.'); flashButton('[data-val="."]'); handled = true; }
      else if (key === '+' || key === 'Add') { handleAction('add'); flashButton('[data-action="add"]'); handled = true; }
      else if (key === '-' || key === 'Subtract') { handleAction('subtract'); flashButton('[data-action="subtract"]'); handled = true; }
      else if (key === '*' || key === 'Multiply' || key.toLowerCase() === 'x') { handleAction('multiply'); flashButton('[data-action="multiply"]'); handled = true; }
      else if (key === '/' || key === 'Divide') { handleAction('divide'); flashButton('[data-action="divide"]'); handled = true; }
      else if (key === '%' || key === 'Percent') { handleAction('pct'); flashButton('[data-action="pct"]'); handled = true; }
      else if (key === '(') { handleAction('paren-open'); flashButton('[data-action="paren-open"]'); handled = true; }
      else if (key === ')') { handleAction('paren-close'); flashButton('[data-action="paren-close"]'); handled = true; }
      else if (key === 'Enter' || key === '=') { handleAction('equals'); flashButton('[data-action="equals"]'); handled = true; }
      else if (key === 'Backspace') { handleAction('backspace'); flashButton('[data-action="backspace"]'); handled = true; }
      else if (key === 'Escape' || key.toLowerCase() === 'c') { handleAction('clear'); flashButton('[data-action="clear"]'); handled = true; }
      else if (key.toLowerCase() === 'a') { handleAgro('acre'); flashButton('[data-agro="acre"]'); handled = true; }
      else if (key.toLowerCase() === 'g') { handleAgro('gunta'); flashButton('[data-agro="gunta"]'); handled = true; }
      else if (key.toLowerCase() === 'q') { handleAgro('qnt'); flashButton('[data-agro="qnt"]'); handled = true; }

      if (handled) {
        e.preventDefault();
        e.stopPropagation();
      }
    }
    if (window._calcKeyListener) document.removeEventListener('keydown', window._calcKeyListener);
    window._calcKeyListener = onCalcKeyDown;
    document.addEventListener('keydown', onCalcKeyDown);
  }

  container.querySelector('[data-calc-copy="1"]')?.addEventListener('click', () => {
    if (STATE.calcResult !== 'Error') copyText(STATE.calcLastExpr ? `${STATE.calcLastExpr} = ${STATE.calcResult}` : STATE.calcResult);
  });
  container.querySelector('[data-calc-share="1"]')?.addEventListener('click', () => {
    if (STATE.calcResult !== 'Error') shareWhatsApp(`AgroCalc\n${STATE.calcLastExpr ? STATE.calcLastExpr + ' = ' : ''}${STATE.calcResult}`);
  });

  update();
}

function renderHomeMainCalculator() {
  const host = document.getElementById('home-main-calculator-section');
  if (!host) return;
  mountCalculatorWidget(host, {
    isTe: STATE.lang === 'te',
    isHome: true,
    initialSci: Boolean(STATE.homeCalcSci)
  });
}

function renderCalcTool(container, isTe) {
  mountCalculatorWidget(container, { isTe, isHome: false, initialSci: false });
}


function calculateAnnuityDue(payment, monthlyRate, months) {
  if (![payment, monthlyRate, months].every(Number.isFinite) || payment < 0 || monthlyRate <= -1 || months < 0) return NaN;
  if (payment === 0 || monthlyRate === 0 || months === 0) return payment * months;
  return payment * (Math.expm1(months * Math.log1p(monthlyRate)) / monthlyRate) * (1 + monthlyRate);
}

function renderSipTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '📈 SIP మ్యూచువల్ ఫండ్ సంపద ప్లానర్' : '📈 SIP & Compound Wealth Planner'}</h3>
        <p>${isTe ? 'నెలవారీ పొదుపుతో భవిష్యత్తులో సమకూరే సంపద.' : 'Calculate compounding wealth from monthly systematic investments over time.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'నెలవారీ పెట్టుబడి (Monthly SIP ₹):' : 'Monthly SIP (₹):'}</label>
          <input type="number" id="sip-m" class="form-control" value="5000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('sip-m', '1000', this)">₹1k</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-m', '2500', this)">₹2.5k</button>
            <button type="button" class="preset-pill active" onclick="setPreset('sip-m', '5000', this)">₹5k</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-m', '10000', this)">₹10k</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-m', '25000', this)">₹25k</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ఆశించే రాబడి (% p.a):' : 'Expected Return (% p.a):'}</label>
          <input type="number" step="0.5" id="sip-r" class="form-control" value="12.0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('sip-r', '10.0', this)">10% (Hybrid)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('sip-r', '12.0', this)">12% (Nifty 50)</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-r', '15.0', this)">15% (Midcap)</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-r', '18.0', this)">18% (Smallcap)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కాలపరిమితి (సంవత్సరాలు):' : 'Years (Tenure):'}</label>
          <input type="number" id="sip-y" class="form-control" value="10">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('sip-y', '3', this)">3 Yrs</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-y', '5', this)">5 Yrs</button>
            <button type="button" class="preset-pill active" onclick="setPreset('sip-y', '10', this)">10 Yrs</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-y', '15', this)">15 Yrs</button>
            <button type="button" class="preset-pill" onclick="setPreset('sip-y', '20', this)">20 Yrs</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-sip"><span>⚡</span> Calculate Wealth</button>
      <div class="output-card" id="sip-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Maturity Wealth</span><span class="output-hero-val" id="sip-w">₹0</span></div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Invested Amount</span><span class="breakdown-val" id="sip-inv">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Est. Gain</span><span class="breakdown-val" id="sip-gn">₹0</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="sip-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="sip-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-sip').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('sip-m').value) || 0;
    const r = parseFloat(document.getElementById('sip-r').value) || 0;
    const y = parseFloat(document.getElementById('sip-y').value) || 0;
    const n = y * 12;
    const i = (r / 12) / 100;
    const total = calculateAnnuityDue(P, i, n);
    const inv = P * n;
    if (!Number.isFinite(total) || !Number.isFinite(inv)) {
      document.getElementById('sip-output').style.display = 'none';
      alert(isTe ? 'చెల్లుబాటు అయ్యే పెట్టుబడి, రాబడి మరియు కాలపరిమితి నమోదు చేయండి.' : 'Enter a valid contribution, return and term.');
      return;
    }

    const gain = total - inv;
    document.getElementById('sip-w').textContent = formatCurrency(total);
    document.getElementById('sip-inv').textContent = formatCurrency(inv);
    document.getElementById('sip-gn').textContent = formatCurrency(gain);
    document.getElementById('sip-output').style.display = 'flex';
    saveHistory(`SIP ${formatCurrency(P)}/mo (${y}yr)`, formatCurrency(total));

    const summary = `📈 AgroCalc - SIP & Wealth Planner:\n` +
      `-----------------------------------\n` +
      `Monthly Investment: ${formatCurrency(P)} / month\n` +
      `Tenure: ${y} Years (${n} Months)\n` +
      `Expected Return: ${r}% p.a.\n` +
      `Total Invested: ${formatCurrency(inv)}\n` +
      `Estimated Wealth Gain: +${formatCurrency(gain)}\n` +
      `👉 Final Maturity Corpus: ${formatCurrency(total)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('sip-copy').onclick = () => copyText(summary);
    document.getElementById('sip-share').onclick = () => shareWhatsApp(summary);
  });
}

function calculateDiscountPrice(price, ...rates) {
  if (!Number.isFinite(price) || price < 0 || !rates.every((rate) => Number.isFinite(rate) && rate >= 0 && rate <= 100)) return null;
  const payable = rates.reduce((amount, rate) => amount * (1 - rate / 100), price);
  return { payable, saved: price - payable };
}

function renderPercentageTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '٪ శాతం & డిస్కౌంట్ లెక్కింపు' : '٪ Percentage & Discount Calculator'}</h3>
        <p>${isTe ? 'డిస్కౌంట్ ధరలు మరియు శాతాలు చాలా సులభంగా లెక్కించండి.' : 'Calculate X% of Y and shopping discount sale prices.'}</p>
      </div>

      <div class="form-grid-2">
        <div class="form-group"><label for="pct-p">${isTe ? 'ధర (₹)' : 'Price (₹)'}</label><input type="number" id="pct-p" class="form-control" min="0" step="any" value="2500" required></div>
        <div class="form-group"><label for="pct-d">${isTe ? 'తగ్గింపు (%)' : 'Discount (%)'}</label><input type="number" id="pct-d" class="form-control" min="0" max="100" step="any" value="20" required></div>
      </div>

      <button class="btn-calc-large" id="btn-run-pct">${isTe ? 'తగ్గింపు లెక్కించండి' : 'Calculate discount'}</button>
      <p id="pct-status" role="status"></p>
      <div class="output-card" id="pct-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Final Price</span><span class="output-hero-val" id="pct-fin">₹0</span></div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Original Price</span><span class="breakdown-val" id="pct-orig">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Discount Saved</span><span class="breakdown-val" id="pct-saved" style="color:var(--success);">₹0</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="pct-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="pct-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-pct').addEventListener('click', () => {
    const price = document.getElementById('pct-p');
    const discount = document.getElementById('pct-d');
    const status = document.getElementById('pct-status');
    if (!price.validity.valid || !discount.validity.valid) {
      document.getElementById('pct-output').style.display = 'none';
      status.textContent = isTe ? 'ధర సున్నా లేదా అంతకంటే ఎక్కువగా ఉండాలి. తగ్గింపు 0 నుంచి 100 మధ్య ఉండాలి.' : 'Enter a non-negative price and a discount from 0% to 100%.';
      return;
    }
    status.textContent = '';
    const p = price.valueAsNumber;
    const d = discount.valueAsNumber;
    const { saved, payable: fin } = calculateDiscountPrice(p, d);
    const money = (amount) => '₹' + amount.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

    document.getElementById('pct-fin').textContent = money(fin);
    document.getElementById('pct-orig').textContent = money(p);
    document.getElementById('pct-saved').textContent = `${money(saved)} (${d}%)`;
    document.getElementById('pct-output').style.display = 'flex';
    saveHistory(`Discount ${d}% on ${money(p)}`, money(fin));

    const summary = `٪ AgroCalc - Percentage & Discount Summary:\n` +
      `-----------------------------------\n` +
      `Original Price: ${money(p)}\n` +
      `Discount: ${d}% (-${money(saved)})\n` +
      `👉 Final Discounted Price: ${money(fin)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('pct-copy').onclick = () => copyText(summary);
    document.getElementById('pct-share').onclick = () => shareWhatsApp(summary);
  });
}

function renderFuelTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '⛽ పెట్రోల్/డీజిల్ ఖర్చు & ఫ్రెండ్స్ పంపకం' : '⛽ Fuel Trip Cost & Splitter'}</h3>
        <p>${isTe ? 'ప్రయాణ దూరం, మైలేజ్ మరియు టోల్ ఖర్చులను తలకొంత లెక్కించండి.' : 'Calculate fuel cost and split it per person.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ప్రయాణ దూరం (Distance KM):' : 'Distance (KM):'}</label>
          <input type="number" id="fl-d" class="form-control" value="300">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fl-d', '50', this)">50 KM</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-d', '150', this)">150 KM</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fl-d', '300', this)">300 KM</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-d', '500', this)">500 KM</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'వాహనం మైలేజ్ (Mileage KM/L):' : 'Mileage (KM/L):'}</label>
          <input type="number" id="fl-m" class="form-control" value="18">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fl-m', '12', this)">12 (SUV)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fl-m', '18', this)">18 (Sedan)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-m', '22', this)">22 (Hatch)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-m', '45', this)">45 (Bike)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ఇంధన ధర (Fuel Price ₹/L):' : 'Fuel Price (₹/L):'}</label>
          <input type="number" id="fl-p" class="form-control" value="105">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fl-p', '95', this)">₹95 (Diesel)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fl-p', '105', this)">₹105 (Petrol)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-p', '85', this)">₹85 (CNG)</button>
          </div>
        </div>
      </div>
      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'మొత్తం ప్రయాణికులు (People):' : 'People (Split between):'}</label>
          <input type="number" id="fl-pp" class="form-control" value="4">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fl-pp', '1', this)">1 (Solo)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-pp', '2', this)">2</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fl-pp', '4', this)">4 (Car)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-pp', '6', this)">6 (SUV)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'టోల్ గేట్ ఖర్చులు (Tolls ₹):' : 'Tolls (₹):'}</label>
          <input type="number" id="fl-t" class="form-control" value="300">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fl-t', '0', this)">₹0</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fl-t', '300', this)">₹300</button>
            <button type="button" class="preset-pill" onclick="setPreset('fl-t', '600', this)">₹600</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-fl"><span>⚡</span> Calculate Trip Split</button>
      <div class="output-card" id="fl-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Per Person Share</span><span class="output-hero-val" id="fl-share">₹0</span></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="fl-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="fl-share-btn">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-fl').addEventListener('click', () => {
    const d = parseFloat(document.getElementById('fl-d').value) || 0;
    const m = parseFloat(document.getElementById('fl-m').value) || 15;
    const p = parseFloat(document.getElementById('fl-p').value) || 100;
    const pp = parseInt(document.getElementById('fl-pp').value, 10) || 1;
    const t = parseFloat(document.getElementById('fl-t').value) || 0;
    const liters = d / m;
    const fuelCost = liters * p;
    const total = fuelCost + t;
    const perPerson = total / pp;

    document.getElementById('fl-share').textContent = `${formatCurrency(perPerson)} / person`;
    document.getElementById('fl-output').style.display = 'flex';
    saveHistory(`Trip Fuel: ${d}km (${pp} pax)`, `${formatCurrency(perPerson)}/pax`);

    const summary = `⛽ AgroCalc - Trip Fuel & Cost Splitter:\n` +
      `-----------------------------------\n` +
      `Distance: ${d} KM | Mileage: ${m} KM/L\n` +
      `Fuel Consumed: ${liters.toFixed(1)} Liters (@ ₹${p}/L)\n` +
      `Fuel: ${formatCurrency(fuelCost)} + Tolls: ${formatCurrency(t)}\n` +
      `Total Cost: ${formatCurrency(total)}\n` +
      `👉 Per Person Share (${pp} People): ${formatCurrency(perPerson)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('fl-copy').onclick = () => copyText(summary);
    document.getElementById('fl-share-btn').onclick = () => shareWhatsApp(summary);
  });
}

function renderRestaurantTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🍽️ హోటల్ బిల్లు & టిప్ పంపకం' : '🍽️ Restaurant Bill & Tip Splitter'}</h3>
        <p>${isTe ? 'భోజనం చేసినప్పుడు బిల్లును స్నేహితుల మధ్య సమానంగా పంచండి.' : 'Split bills and service tips among friends.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label for="rst-b">${isTe ? 'బిల్లు మొత్తం (₹)' : 'Bill amount (₹)'}:</label><input type="number" id="rst-b" class="form-control" value="1800"></div>
        <div class="form-group"><label for="rst-t">${isTe ? 'టిప్ (%)' : 'Tip (%)'}:</label><input type="number" id="rst-t" class="form-control" value="5"></div>
        <div class="form-group"><label for="rst-p">${isTe ? 'వ్యక్తుల సంఖ్య' : 'Number of people'}:</label><input type="number" id="rst-p" class="form-control" value="4"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-rst">${isTe ? 'బిల్లును పంచండి' : 'Split Bill'}</button>
      <div class="output-card" id="rst-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">${isTe ? 'ఒక్కొక్కరి వాటా' : 'Per person'}</span><span class="output-hero-val" id="rst-res">₹0</span></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="rst-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="rst-share-btn">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-rst').addEventListener('click', () => {
    const b = document.getElementById('rst-b').valueAsNumber;
    const t = document.getElementById('rst-t').valueAsNumber;
    const p = document.getElementById('rst-p').valueAsNumber;
    const out = document.getElementById('rst-output');
    if (![b, t].every((value) => Number.isFinite(value) && value >= 0) || !Number.isSafeInteger(p) || p < 1 ||
        !Number.isSafeInteger(Math.round(b * (1 + t / 100) * 100))) {
      out.style.display = 'none';
      showToast(isTe ? 'బిల్లు, టిప్, వ్యక్తుల సంఖ్యను తనిఖీ చేయండి.' : 'Check the bill, tip and number of people.');
      return;
    }
    const tipAmt = b * (t / 100);
    const total = b + tipAmt;
    const each = total / p;

    const share = each.toLocaleString('en-IN', { style: 'currency', currency: 'INR' });
    document.getElementById('rst-res').textContent = `${share} / ${isTe ? 'వ్యక్తికి' : 'person'}`;
    document.getElementById('rst-output').style.display = 'flex';
    saveHistory(`Dining: ${formatCurrency(b)} (${p} pax)`, share);

    const summary = `🍽️ AgroCalc - Restaurant Bill & Tip Splitter:\n` +
      `-----------------------------------\n` +
      `Food Subtotal: ${formatCurrency(b)}\n` +
      `Tip / Service (${t}%): ${formatCurrency(tipAmt)}\n` +
      `Total Bill: ${formatCurrency(total)}\n` +
      `👉 Per Person Share (${p} People): ${share}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('rst-copy').onclick = () => copyText(summary);
    document.getElementById('rst-share-btn').onclick = () => shareWhatsApp(summary);
  });
}

function renderWorkTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '💼 పని షిఫ్ట్ & ఓవర్‌టైమ్ కూలీ' : '💼 Work Shift & Overtime Pay'}</h3>
        <p>${isTe ? 'రోజువారీ కూలీ మరియు అదనపు గంటల (OT) డబుల్ రేటు లెక్కించండి.' : 'Calculate normal shift wages and 1.5x/2x overtime hours.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label>Hourly Rate (₹):</label><input type="number" id="wk-r" class="form-control" value="150"></div>
        <div class="form-group"><label>Regular Shift Hours:</label><input type="number" id="wk-h" class="form-control" value="8"></div>
        <div class="form-group"><label>Overtime (OT) Hours:</label><input type="number" id="wk-ot" class="form-control" value="3"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-wk"><span>⚡</span> Calculate Wages</button>
      <div class="output-card" id="wk-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Total Day Pay</span><span class="output-hero-val" id="wk-tot">₹0</span></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="wk-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="wk-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-wk').addEventListener('click', () => {
    const r = parseFloat(document.getElementById('wk-r').value) || 0;
    const h = parseFloat(document.getElementById('wk-h').value) || 0;
    const ot = parseFloat(document.getElementById('wk-ot').value) || 0;
    const regPay = h * r;
    const otPay = ot * r * 1.5;
    const total = regPay + otPay;

    document.getElementById('wk-tot').textContent = formatCurrency(total);
    document.getElementById('wk-output').style.display = 'flex';
    saveHistory(`Wages: ${h}h + ${ot}h OT`, formatCurrency(total));

    const summary = `💼 AgroCalc - Work Shift & Overtime Wages:\n` +
      `-----------------------------------\n` +
      `Shift: ${h} Hours @ ${formatCurrency(r)}/hr = ${formatCurrency(regPay)}\n` +
      `Overtime: ${ot} Hours @ ${formatCurrency(r * 1.5)}/hr (1.5x) = ${formatCurrency(otPay)}\n` +
      `👉 Total Day Wage: ${formatCurrency(total)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('wk-copy').onclick = () => copyText(summary);
    document.getElementById('wk-share').onclick = () => shareWhatsApp(summary);
  });
}

// 7. DEDICATED BODY MASS INDEX (BMI) & HEALTHY WEIGHT
function renderHealthTool(container, isTe) {
  renderBmiTool(container, isTe);
}

function renderBmiTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '⚖️ బాడీ మాస్ ఇండెక్స్ (BMI) & సరైన బరువు' : '⚖️ Body Mass Index (BMI) & Ideal Weight'}</h3>
        <p>${isTe ? 'మీ ఎత్తు, బరువు ఆధారంగా WHO ప్రమాణాల ప్రకారం మీ BMI స్కోర్, ఆరోగ్యకర బరువు పరిధి & వ్యత్యాసం.' : 'Calculate WHO BMI classification, your healthy target weight range, and exact weight difference.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'బరువు (Weight - KG):' : 'Weight (KG):'}</label>
          <input type="number" step="0.5" id="bm-w" class="form-control" value="70">
        </div>
        <div class="form-group">
          <label>${isTe ? 'ఎత్తు (Height - CM):' : 'Height (CM):'}</label>
          <input type="number" id="bm-h" class="form-control" value="172">
        </div>
        <div class="form-group">
          <label>${isTe ? 'లింగం (Gender):' : 'Gender:'}</label>
          <select id="bm-g" class="select-control">
            <option value="male" selected>${isTe ? 'పురుషుడు (Male)' : 'Male'}</option>
            <option value="female">${isTe ? 'మహిళ (Female)' : 'Female'}</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-bm"><span>⚡</span> ${isTe ? 'BMI స్కోర్ లెక్కించు' : 'Calculate BMI Score'}</button>

      <div class="output-card" id="bm-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'BMI స్కోర్ & వర్గం' : 'BMI Score & WHO Category'}</span>
          <span class="output-hero-val" id="bm-score">0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Healthy Weight Range</span><span class="breakdown-val" id="bm-healthy-range">0 - 0 KG</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Target Weight Adjustment</span><span class="breakdown-val" id="bm-diff">0 KG</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Height in Feet & Inches</span><span class="breakdown-val" id="bm-ft-in">--</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Ponderal Index</span><span class="breakdown-val" id="bm-pi">--</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="bm-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="bm-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-bm').addEventListener('click', () => {
    const wt = parseFloat(document.getElementById('bm-w').value) || 0;
    const ht = parseFloat(document.getElementById('bm-h').value) || 0;

    if (ht <= 0 || wt <= 0) return alert('Please enter valid weight and height.');

    const m = ht / 100;
    const bmi = wt / (m * m);
    const minHealthy = 18.5 * (m * m);
    const maxHealthy = 24.9 * (m * m);

    let cat = '';
    let catColor = '#10b981';
    let diffStr = '';

    if (bmi < 18.5) {
      cat = isTe ? 'తక్కువ బరువు (Underweight)' : 'Underweight';
      catColor = '#3b82f6';
      const toGain = minHealthy - wt;
      diffStr = `+${toGain.toFixed(1)} KG to reach Normal`;
    } else if (bmi <= 24.9) {
      cat = isTe ? 'సరైన బరువు (Normal Weight)' : 'Normal Healthy Weight';
      catColor = '#10b981';
      diffStr = isTe ? 'ఆదర్శవంతమైన బరువులో ఉన్నారు! 👍' : 'Ideal healthy weight range! 👍';
    } else if (bmi <= 29.9) {
      cat = isTe ? 'అధిక బరువు (Overweight)' : 'Overweight';
      catColor = '#f59e0b';
      const toLose = wt - maxHealthy;
      diffStr = `-${toLose.toFixed(1)} KG to reach Normal`;
    } else {
      cat = isTe ? 'స్థూలకాయం (Obese)' : 'Obese';
      catColor = '#ef4444';
      const toLose = wt - maxHealthy;
      diffStr = `-${toLose.toFixed(1)} KG to reach Normal`;
    }

    const totalInches = ht / 2.54;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);

    document.getElementById('bm-score').textContent = `${bmi.toFixed(1)} (${cat})`;
    document.getElementById('bm-score').style.color = catColor;
    document.getElementById('bm-healthy-range').textContent = `${minHealthy.toFixed(1)} - ${maxHealthy.toFixed(1)} KG`;
    document.getElementById('bm-diff').textContent = diffStr;
    document.getElementById('bm-ft-in').textContent = `${feet} ft ${inches} in`;
    document.getElementById('bm-pi').textContent = `${(wt / Math.pow(m, 3)).toFixed(1)} kg/m³`;
    document.getElementById('bm-output').style.display = 'flex';

    saveHistory(`BMI: ${ht}cm, ${wt}kg`, `${bmi.toFixed(1)} (${cat})`);

    const summary = `⚖️ AgroCalc - Body Mass Index (BMI) Report:\n` +
      `-----------------------------------\n` +
      `Height: ${ht} cm (${feet} ft ${inches} in) | Weight: ${wt} KG\n` +
      `👉 BMI Score: ${bmi.toFixed(1)} (${cat})\n` +
      `Healthy Weight Range: ${minHealthy.toFixed(1)} to ${maxHealthy.toFixed(1)} KG\n` +
      `Target Adjustment: ${diffStr}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('bm-copy').onclick = () => copyText(summary);
    document.getElementById('bm-share').onclick = () => shareWhatsApp(summary);
  });
}

// 8. DEDICATED DAILY CALORIE NEEDS & TDEE / DIET PLANNER
function renderCalorieTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🥗 రోజువారీ క్యాలరీలు & డైట్ ప్లానర్ (TDEE)' : '🥗 Daily Calorie Needs & TDEE Planner'}</h3>
        <p>${isTe ? 'Mifflin-St Jeor సూత్రం ప్రకారం మీ BMR (విశ్రాంతి క్యాలరీలు), రోజువారీ నిర్వహణ క్యాలరీలు (TDEE) & బరువు తగ్గే డైట్ ప్లాన్.' : 'Calculate BMR, Total Daily Energy Expenditure (TDEE), and calories for fat loss or muscle gain.'}</p>
      </div>

      <div class="form-grid-4">
        <div class="form-group"><label>${isTe ? 'వయస్సు (Age):' : 'Age (Years):'}</label><input type="number" id="cal-age" class="form-control" value="28"></div>
        <div class="form-group"><label>${isTe ? 'లింగం (Gender):' : 'Gender:'}</label><select id="cal-gender" class="select-control"><option value="male" selected>Male</option><option value="female">Female</option></select></div>
        <div class="form-group"><label>${isTe ? 'బరువు (Weight - KG):' : 'Weight (KG):'}</label><input type="number" step="0.5" id="cal-wt" class="form-control" value="70"></div>
        <div class="form-group"><label>${isTe ? 'ఎత్తు (Height - CM):' : 'Height (CM):'}</label><input type="number" id="cal-ht" class="form-control" value="172"></div>
      </div>

      <div class="form-group">
        <label>${isTe ? 'శారీరక శ్రమ / వ్యాయామం (Activity Level):' : 'Daily Activity Level:'}</label>
        <select id="cal-act" class="select-control">
          <option value="1.2" selected>Sedentary (Little or no exercise, desk job)</option>
          <option value="1.375">Lightly Active (Light exercise 1-3 days/week)</option>
          <option value="1.55">Moderately Active (Moderate exercise / sports 3-5 days/week)</option>
          <option value="1.725">Very Active (Hard exercise 6-7 days/week / labor)</option>
          <option value="1.9">Extra Active (Intense physical labor / 2x training)</option>
        </select>
      </div>

      <button class="btn-calc-large" id="btn-run-cal"><span>⚡</span> ${isTe ? 'రోజువారీ క్యాలరీలు లెక్కించు' : 'Calculate Daily Calories'}</button>

      <div class="output-card" id="cal-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'నిర్వహణ క్యాలరీలు (Maintenance TDEE)' : 'Daily Maintenance Calories (TDEE)'}</span>
          <span class="output-hero-val" id="cal-hero-tdee">0 kcal/day</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">BMR (Basal Metabolic Rate)</span><span class="breakdown-val" id="cal-bmr">0 kcal</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Weight Loss (-0.5kg/week)</span><span class="breakdown-val" id="cal-loss" style="color:#10b981;">0 kcal</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Extreme Loss (-1kg/week)</span><span class="breakdown-val" id="cal-extreme" style="color:#059669;">0 kcal</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Weight Gain (+0.5kg/week)</span><span class="breakdown-val" id="cal-gain" style="color:#f59e0b;">0 kcal</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Daily Protein Target</span><span class="breakdown-val" id="cal-protein">0 g</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Daily Water Intake</span><span class="breakdown-val" id="cal-water">0 Liters</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="cal-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="cal-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-cal').addEventListener('click', () => {
    const age = parseFloat(document.getElementById('cal-age').value) || 28;
    const gender = document.getElementById('cal-gender').value;
    const wt = parseFloat(document.getElementById('cal-wt').value) || 70;
    const ht = parseFloat(document.getElementById('cal-ht').value) || 172;
    const act = parseFloat(document.getElementById('cal-act').value) || 1.2;

    // Mifflin-St Jeor
    let bmr = (10 * wt) + (6.25 * ht) - (5 * age);
    if (gender === 'male') bmr += 5;
    else bmr -= 161;

    const tdee = Math.round(bmr * act);
    const weightLoss = Math.round(tdee - 500);
    const extremeLoss = Math.round(tdee - 1000);
    const weightGain = Math.round(tdee + 500);
    const proteinGrams = Math.round(wt * 1.6); // 1.6g per kg for active
    const waterLiters = (wt * 0.035).toFixed(1); // 35ml per kg

    document.getElementById('cal-hero-tdee').textContent = `${tdee.toLocaleString()} kcal / day`;
    document.getElementById('cal-bmr').textContent = `${Math.round(bmr).toLocaleString()} kcal`;
    document.getElementById('cal-loss').textContent = `${weightLoss.toLocaleString()} kcal (-500)`;
    document.getElementById('cal-extreme').textContent = `${extremeLoss.toLocaleString()} kcal (-1000)`;
    document.getElementById('cal-gain').textContent = `${weightGain.toLocaleString()} kcal (+500)`;
    document.getElementById('cal-protein').textContent = `~${proteinGrams} g / day`;
    document.getElementById('cal-water').textContent = `~${waterLiters} Liters / day`;
    document.getElementById('cal-output').style.display = 'flex';

    saveHistory(`Calories: ${wt}kg (${gender})`, `TDEE: ${tdee} kcal, Loss: ${weightLoss} kcal`);

    const summary = `🥗 AgroCalc - Daily Calorie & Diet Plan:\n` +
      `-----------------------------------\n` +
      `Profile: ${gender.toUpperCase()}, ${age} yrs, ${ht} cm, ${wt} KG\n` +
      `Basal Metabolic Rate (BMR): ${Math.round(bmr)} kcal\n` +
      `👉 Maintenance (TDEE): ${tdee.toLocaleString()} kcal / day\n` +
      `👉 Fat Loss Target (-0.5kg/wk): ${weightLoss.toLocaleString()} kcal / day\n` +
      `👉 Weight Gain Target: ${weightGain.toLocaleString()} kcal / day\n` +
      `Protein Recommendation: ~${proteinGrams} grams / day\n` +
      `Hydration Goal: ~${waterLiters} Liters water / day\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('cal-copy').onclick = () => copyText(summary);
    document.getElementById('cal-share').onclick = () => shareWhatsApp(summary);
  });
}


function renderConverterTool(container, isTe) {
  const t = (en, te) => isTe ? te : en;
  const region = window.AGRO_RATES_CONFIG?.unitConstants;
  const units = {
    land: { label: ['Telangana land', 'తెలంగాణ భూమి'], values: {
      'Gajalu (Sq. Yards)': 9, Gunthas: (region?.gunthaSqYd ?? 121) * 9,
      Acres: region?.acreSqFt ?? 43560, Cents: (region?.centSqYd ?? 48.4) * 9, 'Sq. Feet': 1
    } },
    area: { label: ['Metric area', 'మెట్రిక్ విస్తీర్ణం'], values: { 'm²': 1, 'km²': 1e6, 'hectares': 10000, 'sq ft': 0.09290304 } },
    weight: { label: ['Weight and farm quantities', 'బరువు, పంట పరిమాణాలు'], values: {
      'Kilogram (KG)': 1000, Gram: 1, Tola: region?.tolaGrams ?? 11.6638038, Quintal: 100000, 'Tonne': 1e6
    } },
    length: { label: ['Length', 'పొడవు'], values: { Feet: 0.3048, Inch: 0.0254, Meter: 1, Yard: 0.9144, Kilometer: 1000 } },
    volume: { label: ['Volume', 'ఘనపరిమాణం'], values: { Liters: 1, Milliliters: 0.001, 'm³': 1000, 'US gal': 3.785411784 } },
    temperature: { label: ['Temperature', 'ఉష్ణోగ్రత'], values: { '°C': [1, 0], '°F': [5 / 9, -160 / 9], K: [1, -273.15] } },
    speed: { label: ['Speed', 'వేగం'], values: { 'km/h': 1 / 3.6, 'm/s': 1, mph: 0.44704 } },
    time: { label: ['Time', 'సమయం'], values: { seconds: 1, minutes: 60, hours: 3600, days: 86400 } },
    pressure: { label: ['Pressure', 'పీడనం'], values: { Pa: 1, kPa: 1000, bar: 100000, atm: 101325, psi: 6894.757293 } },
    energy: { label: ['Energy', 'శక్తి'], values: { J: 1, kJ: 1000, Wh: 3600, kWh: 3600000 } },
    power: { label: ['Power', 'పవర్'], values: { W: 1, kW: 1000, 'mechanical hp': 745.6998716 } },
    data: { label: ['Data storage', 'డేటా నిల్వ'], values: { bytes: 1, kB: 1000, MB: 1e6, GB: 1e9, KiB: 1024, MiB: 1048576, GiB: 1073741824 } }
  };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${t('Conversion center', 'కొలతల మార్పిడి')}</h3>
        <p>${t('Switch between measurement systems and Telugu land units.', 'మెట్రిక్, ఇతర కొలతలు, తెలంగాణ భూ ప్రమాణాల మధ్య మార్చండి.')}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label for="uc-c">${t('Category', 'వర్గం')}</label><select id="uc-c" class="select-control">${Object.entries(units).map(([id, group]) => `<option value="${id}">${t(...group.label)}</option>`).join('')}</select></div>
        <div class="form-group"><label for="uc-f">${t('From', 'నుంచి')}</label><select id="uc-f" class="select-control"></select></div>
        <div class="form-group"><label for="uc-t">${t('To', 'కు')}</label><select id="uc-t" class="select-control"></select></div>
      </div>
      <div class="form-group" style="margin-top:0.75rem;"><label for="uc-v">${t('Value', 'విలువ')}</label><input type="number" step="any" id="uc-v" class="form-control" value="10"></div>
      <div class="output-card" id="uc-output" style="margin-top:1rem;">
        <span class="output-hero-label">${t('Converted result', 'మార్పిడి ఫలితం')}</span>
        <span class="output-hero-val" id="uc-res" role="status">0</span>
        <p id="uc-note"></p>
      </div>
      <div class="studio-conversion-links"><a class="btn-export-pill" href="/#/currency">${t('Currency converter', 'కరెన్సీ మార్పిడి')}</a><a class="btn-export-pill" href="/#/words">${t('Number to words', 'అంకెలు అక్షరాల్లో')}</a></div>
    </div>
  `;

  const catSel = document.getElementById('uc-c');
  const fromSel = document.getElementById('uc-f');
  const toSel = document.getElementById('uc-t');
  const valIn = document.getElementById('uc-v');
  const resOut = document.getElementById('uc-res');

  function populate() {
    const list = Object.keys(units[catSel.value].values);
    fromSel.innerHTML = list.map(u => `<option value="${u}">${u}</option>`).join('');
    toSel.innerHTML = list.map(u => `<option value="${u}">${u}</option>`).join('');
    if (list.length > 1) toSel.selectedIndex = 1;
    convert();
  }

  function convert() {
    const map = units[catSel.value].values;
    const [fromFactor, fromOffset = 0] = [].concat(map[fromSel.value]);
    const [toFactor, toOffset = 0] = [].concat(map[toSel.value]);
    const base = valIn.valueAsNumber * fromFactor + fromOffset;
    const converted = (base - toOffset) / toFactor;
    const valid = Number.isFinite(converted) && (catSel.value !== 'temperature' || base >= -273.15 - 1e-9);
    document.getElementById('uc-output').dataset.resultValid = String(valid);
    resOut.textContent = valid ? `${Number(converted.toPrecision(10))} ${toSel.value}` : '—';
    document.getElementById('uc-note').textContent = !valid ? t('Enter a number within the supported range.', 'సరైన సంఖ్యను నమోదు చేయండి.')
      : catSel.value === 'land' ? t('Telangana example: 1 acre = 40 guntas. Local customary units may differ.', 'తెలంగాణ కొలత: 1 ఎకరం = 40 గుంటలు. స్థానిక కొలతలు మారవచ్చు.')
      : catSel.value === 'data' ? t('kB, MB and GB are decimal. KiB, MiB and GiB are binary.', 'kB, MB, GB దశాంశ ప్రమాణాలు. KiB, MiB, GiB ద్విమాంశ ప్రమాణాలు.') : '';
  }

  catSel.addEventListener('change', populate);
  fromSel.addEventListener('change', convert);
  toSel.addEventListener('change', convert);
  valIn.addEventListener('input', convert);
  populate();
}

// ===================================================================
// UTILITY FUNCTIONS
// ===================================================================
function readNumberOrDefault(id, fallback) {
  const value = document.getElementById(id).valueAsNumber;
  return Number.isFinite(value) ? value : fallback;
}

function roundUpQuantity(value) {
  const nearest = Math.round(value);
  return Math.abs(value - nearest) <= Math.abs(value) * Number.EPSILON ? nearest : Math.ceil(value);
}

function formatCurrency(n) {
  return '₹' + Number(Math.round(n)).toLocaleString('en-IN');
}

function showToast(msg) {
  let toast = document.getElementById('app-toast-pill');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'app-toast-pill';
    toast.className = 'app-toast';
    document.body.appendChild(toast);
  }
  toast.innerHTML = msg;
  toast.classList.add('show');
  if (window._toastTimer) clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2200);
}

function copyText(str) {
  const successMsg = '📋 ' + ((I18N[STATE.lang] && I18N[STATE.lang].copiedText) || 'Copied to Clipboard!');
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(str).then(() => {
      showToast(successMsg);
    }).catch(() => {
      fallbackCopy(str, successMsg);
    });
  } else {
    fallbackCopy(str, successMsg);
  }
}

function fallbackCopy(str, successMsg) {
  try {
    const el = document.createElement('textarea');
    el.value = str;
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    document.execCommand('copy');
    document.body.removeChild(el);
    showToast(successMsg);
  } catch (e) {
    showToast('⚠️ Could not copy text');
  }
}

function shareWhatsApp(str) {
  const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(str)}`;
  window.open(url, '_blank');
}

function convertNumberToWords(numStr) {
  const clean = numStr.replace(/,/g, '');
  const parts = clean.split('.');
  const intPart = parts[0] || '0';
  const decPart = parts[1] || '';

  const units = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
    'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  function twoD(n) {
    if (n < 20) return units[n];
    return (tens[Math.floor(n / 10)] + ' ' + units[n % 10]).trim();
  }

  const num = BigInt(intPart);
  if (num === 0n) return 'Rupees Zero Only';

  let s = intPart;
  let words = [];
  const last3 = parseInt(s.slice(-3), 10);
  s = s.slice(0, -3);

  if (last3 > 0) {
    const h = Math.floor(last3 / 100);
    const r = last3 % 100;
    let str = (h > 0 ? units[h] + ' Hundred ' : '') + (r > 0 ? twoD(r) : '');
    words.unshift(str.trim());
  }

  const scales = ['Thousand', 'Lakh', 'Crore'];
  let idx = 0;
  while (s.length > 0 && idx < scales.length) {
    const chunk = parseInt(s.slice(-2), 10);
    s = s.slice(0, -2);
    if (chunk > 0) words.unshift(`${twoD(chunk)} ${scales[idx]}`);
    idx++;
  }

  let res = 'Rupees ' + words.join(' ').trim();
  if (decPart) {
    const p = parseInt(decPart.slice(0, 2), 10);
    if (p > 0) res += ` and ${twoD(p)} Paise`;
  }
  return res + ' Only';
}

function saveHistory(expr, result) {
  const top = STATE.history[0];
  if (top && top.expr === expr && top.result === result) {
    return;
  }
  const item = {
    id: Date.now(),
    expr: expr,
    result: result,
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };
  STATE.history.unshift(item);
  if (STATE.history.length > 50) STATE.history.pop();
  localStorage.setItem('omni_history', JSON.stringify(STATE.history));
  renderHistory();
  showToast('💾 ' + (STATE.lang === 'te' ? 'రికార్డు చరిత్రలో భద్రపరచబడింది!' : 'Record Saved to History!'));
}

function initHistoryDrawer() {
  const drawer = document.getElementById('history-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const openBtn = document.getElementById('history-toggle-btn');
  const closeBtn = document.getElementById('close-history-btn');
  const clearBtn = document.getElementById('clear-history-btn');
  const exportBtn = document.getElementById('export-history-btn');

  let opener;
  function open() {
    opener = document.activeElement;
    drawer.inert = false;
    drawer.classList.add('open');
    backdrop.classList.add('open');
    drawer.setAttribute('aria-hidden', 'false');
    openBtn.setAttribute('aria-expanded', 'true');
    closeBtn.focus();
  }
  function close() {
    drawer.classList.remove('open');
    backdrop.classList.remove('open');
    if (opener?.matches('button, a[href], [tabindex]') && opener.getClientRects().length &&
        !opener.closest('[aria-hidden="true"], [inert]')) opener.focus();
    else document.getElementById('btn-settings-open')?.focus();
    drawer.inert = true;
    drawer.setAttribute('aria-hidden', 'true');
    openBtn.setAttribute('aria-expanded', 'false');
  }

  openBtn.addEventListener('click', open);
  closeBtn.addEventListener('click', close);
  backdrop.addEventListener('click', close);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && drawer.classList.contains('open')) {
      close();
    }
  });

  clearBtn.addEventListener('click', () => {
    if (confirm('Clear calculation history?')) {
      STATE.history = [];
      localStorage.setItem('omni_history', JSON.stringify([]));
      renderHistory();
    }
  });

  exportBtn.addEventListener('click', () => {
    if (STATE.history.length === 0) return alert('History is empty.');
    let csv = 'Time,Calculation,Result\n';
    STATE.history.forEach(i => csv += `${csvCell(i.timestamp)},${csvCell(i.expr)},${csvCell(i.result)}\n`);
    const blob = new Blob([csv], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `calc_history_${Date.now()}.csv`;
    a.click();
  });

  renderHistory();
}

function renderHistory() {
  const listEl = document.getElementById('history-list');
  const countBadge = document.getElementById('history-count');
  countBadge.textContent = STATE.history.length;

  if (STATE.history.length === 0) {
    listEl.innerHTML = `<div class="empty-history">${I18N[STATE.lang].emptyHistory}</div>`;
    return;
  }

  listEl.innerHTML = STATE.history.map(item => `
    <div class="history-item">
      <div class="history-item-top">
        <span>${escapeHtml(item.timestamp)}</span>
      </div>
      <div class="history-item-expr">${escapeHtml(item.expr)}</div>
      <div class="history-item-res">${escapeHtml(item.result)}</div>
    </div>
  `).join('');
}

// ===================================================================
// ADDITIONAL TELANGANA, INDIA & INTERNATIONAL IMPLEMENTATIONS
// ===================================================================

// ===================================================================
// 1. COTTON (KAPAS) MARKET YARD & GINNING KAATA SETTLEMENT
// Unmerged dedicated calculator with Tare, CCI Moisture, Hamali & Yard Cess
// ===================================================================
function renderCottonTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '☁️ తెలంగాణ పత్తి (Kapas) మార్కెట్ యార్డ్ & జిన్నింగ్ కాటా' : '☁️ Cotton (Kapas) Market Yard & Ginning Kaata'}</h3>
        <p>${isTe ? 'సంచుల తూకం, తేమ శాతం (Moisture) తగ్గింపు, హమాలీ మరియు మార్కెట్ యార్డ్ నికర రైతు చెల్లింపు లెక్కలు.' : 'Cotton settlement slip with tare deduction, CCI moisture cuts, weighing fees, hamali, and net farmer take-home payment.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'తూకం పద్ధతి (Weighing Mode):' : 'Weighing Mode:'}</label>
          <select id="ct-mode" class="form-control">
            <option value="bags">${isTe ? 'సంచులు / బస్తాలు (Bags)' : 'Bags / Boras'}</option>
            <option value="loose">${isTe ? 'లారీ / ట్రాక్టర్ విడి తూకం (Loose Qnt)' : 'Loose / Trolley (Quintals)'}</option>
          </select>
        </div>
        <div class="form-group" id="ct-bags-grp">
          <label>${isTe ? 'సంచుల సంఖ్య (No. of Bags):' : 'No. of Bags:'}</label>
          <input type="number" id="ct-bags" class="form-control" value="30">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ct-bags', '15', this)">15 Bags</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ct-bags', '30', this)">30 Bags</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-bags', '50', this)">50 Bags</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-bags', '100', this)">100 Bags</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'మొత్తం గ్రాస్ తూకం (Gross Weight KG):' : 'Gross Weight (KG):'}</label>
          <input type="number" id="ct-gross" class="form-control" value="1500">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'సంచి బరువు తగ్గింపు (Tare Wt / Bag KG - Editable):' : 'Tare Wt per Bag (KG - Editable):'}</label>
          <input type="number" step="0.1" id="ct-tare" class="form-control" value="1.5">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ct-tare', '1.0', this)">1.0 KG (Plastic)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ct-tare', '1.5', this)">1.5 KG (Bora)</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-tare', '2.0', this)">2.0 KG (Heavy)</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-tare', '0', this)">0 KG (Loose)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'తేమ శాతం (Moisture Test %):' : 'Moisture Test (%):'}</label>
          <input type="number" step="0.5" id="ct-moist" class="form-control" value="10.0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ct-moist', '8.0', this)">8% (Base)</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-moist', '9.0', this)">9%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ct-moist', '10.0', this)">10% (Std Cut)</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-moist', '12.0', this)">12% (CCI Max)</button>
          </div>
          <small class="text-muted" style="font-size:0.75rem;">${isTe ? 'CCI ప్రామాణికం: 8% - 12%' : 'CCI Base: 8% - 12%'}</small>
        </div>
        <div class="form-group">
          <label>${isTe ? 'మార్కెట్ / మద్దతు ధర (MSP / Yard Rate ₹/Qnt):' : 'Yard / MSP Rate (₹/Quintal):'}</label>
          <input type="number" id="ct-rate" class="form-control" value="7521">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ct-rate', '7122', this)">₹7,122 (Med MSP)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ct-rate', '7521', this)">₹7,521 (Long MSP)</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-rate', '7800', this)">₹7,800 (Yard)</button>
            <button type="button" class="preset-pill" onclick="setPreset('ct-rate', '8200', this)">₹8,200 (Private)</button>
          </div>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'హమాలీ & తూకం ఖర్చు (Hamali ₹/Qnt):' : 'Hamali & Weighing (₹/Qnt):'}</label>
          <input type="number" id="ct-hamali" class="form-control" value="35">
        </div>
        <div class="form-group">
          <label>${isTe ? 'రవాణా / ట్రాన్స్‌పోర్ట్ ఖర్చు (Transport ₹):' : 'Transport Charges (₹):'}</label>
          <input type="number" id="ct-trans" class="form-control" value="800">
        </div>
        <div class="form-group">
          <label>${isTe ? 'యార్డ్ సెస్ / కమిషన్ (Yard Cess %):' : 'Yard Cess / Commission (%):'}</label>
          <input type="number" step="0.1" id="ct-cess" class="form-control" value="1.0">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-ct"><span>⚡</span> ${isTe ? 'పత్తి బిల్లు లెక్కించండి' : 'Calculate Cotton Settlement'}</button>

      <div class="output-card" id="ct-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'రైతుకు అందే నికర చెల్లింపు (Net Farmer Take-Home)' : 'Net Farmer Take-Home Payment'}</span>
          <span class="output-hero-val" id="ct-net">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నికర అమ్మకపు తూకం' : 'Net Billable Weight'}</span><span class="breakdown-val" id="ct-net-wt">0 Qnt</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'సంచులు & తేమ మినహాయింపు' : 'Tare & Moisture Cuts'}</span><span class="breakdown-val" id="ct-cuts" style="color:var(--danger);">-0 KG</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'గ్రాస్ పత్తి విలువ' : 'Gross Cotton Value'}</span><span class="breakdown-val" id="ct-gross-val">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం హమాలీ & ఖర్చులు' : 'Total Charges & Hamali'}</span><span class="breakdown-val" id="ct-charges" style="color:var(--danger);">-₹0</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="ct-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ct-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const modeEl = document.getElementById('ct-mode');
  const bagsGrp = document.getElementById('ct-bags-grp');
  modeEl.addEventListener('change', () => {
    bagsGrp.style.display = modeEl.value === 'bags' ? 'block' : 'none';
  });

  document.getElementById('btn-run-ct').addEventListener('click', () => {
    const mode = modeEl.value;
    const bags = mode === 'bags' ? (parseFloat(document.getElementById('ct-bags').value) || 0) : 0;
    const grossKg = parseFloat(document.getElementById('ct-gross').value) || 0;
    const tarePerBag = parseFloat(document.getElementById('ct-tare').value) || 0;
    const moistPct = parseFloat(document.getElementById('ct-moist').value) || 0;
    const ratePerQnt = parseFloat(document.getElementById('ct-rate').value) || 0;
    const hamaliPerQnt = parseFloat(document.getElementById('ct-hamali').value) || 0;
    const transport = parseFloat(document.getElementById('ct-trans').value) || 0;
    const cessPct = parseFloat(document.getElementById('ct-cess').value) || 0;

    const totalTareKg = mode === 'bags' ? (bags * tarePerBag) : (grossKg * 0.02);
    const weightAfterTare = Math.max(0, grossKg - totalTareKg);

    let moistCutKg = 0;
    if (moistPct > 12.0) {
      const excessMoist = moistPct - 12.0;
      moistCutKg = weightAfterTare * (excessMoist / 100);
    }
    const totalDeductionKg = totalTareKg + moistCutKg;
    const netWeightKg = Math.max(0, grossKg - totalDeductionKg);
    const netQuintals = netWeightKg / 100;

    const grossValue = netQuintals * ratePerQnt;
    const totalHamali = netQuintals * hamaliPerQnt;
    const marketCess = grossValue * (cessPct / 100);
    const totalExpenses = totalHamali + transport + marketCess;
    const netPayable = Math.max(0, grossValue - totalExpenses);

    document.getElementById('ct-net').textContent = formatCurrency(netPayable);
    document.getElementById('ct-net-wt').textContent = `${netQuintals.toFixed(2)} Qnt (${netWeightKg.toFixed(1)} KG)`;
    document.getElementById('ct-cuts').textContent = `-${totalDeductionKg.toFixed(1)} KG (${totalTareKg.toFixed(1)}kg tare + ${moistCutKg.toFixed(1)}kg moist)`;
    document.getElementById('ct-gross-val').textContent = formatCurrency(grossValue);
    document.getElementById('ct-charges').textContent = `-${formatCurrency(totalExpenses)} (Hamali: ${formatCurrency(totalHamali)})`;
    document.getElementById('ct-output').style.display = 'flex';

    saveHistory(`Cotton Settlement: ${netQuintals.toFixed(2)} Qnt`, `Net Take-Home: ${formatCurrency(netPayable)}`);

    const summary = `☁️ AgroCalc - Cotton (పత్తి) Market Yard Settlement:\n` +
      `-----------------------------------\n` +
      `Gross Weight: ${grossKg.toLocaleString()} KG ${mode === 'bags' ? `(${bags} Bags)` : ''}\n` +
      `Tare & Moisture Cut: -${totalDeductionKg.toFixed(1)} KG\n` +
      `Net Billable Weight: ${netQuintals.toFixed(2)} Quintals (${netWeightKg.toFixed(1)} KG)\n` +
      `Rate: ₹${ratePerQnt.toLocaleString()} / Quintal\n` +
      `Gross Cotton Value: ${formatCurrency(grossValue)}\n` +
      `Deductions (Hamali/Transport/Cess): -${formatCurrency(totalExpenses)}\n` +
      `👉 Net Farmer Take-Home: ${formatCurrency(netPayable)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('ct-copy').onclick = () => copyText(summary);
    document.getElementById('ct-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 2. OLD GOLD EXCHANGE & MELTING PURITY LOSS (పాత బంగారం మార్పిడి)
// Dedicated unmerged tool: Net Fine Gold, Stones Cut, Melting Loss, New Jewellery Offset
// ===================================================================
function renderGoldExchangeTool(container, isTe) {
  const defaultGoldRate = LIVE_RATES.gold_24k_10g ? Math.round(LIVE_RATES.gold_24k_10g / 10) : 13762;
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🪙 పాత బంగారం మార్పిడి & మెల్టింగ్ తరుగు (Old Gold Exchange)' : '🪙 Old Gold Exchange & Melting Purity Loss'}</h3>
        <p>${isTe ? 'పాత ఆభరణాల బరువు, రాళ్ళు/లక్క తగ్గింపు, మెల్టింగ్ నష్టం (కష్టి) మరియు కొత్త నగల కొనుగోలు లెక్కలు.' : 'Calculate exact old gold exchange value with stone/wax deductions, carat purity, melting loss, and balance payable for new ornaments.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'పాత బంగారం మొత్తం బరువు (Gross Wt Grams):' : 'Old Gold Gross Weight (Grams):'}</label>
          <input type="number" step="0.01" id="gx-gross" class="form-control" value="25.50">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gx-gross', '8.00', this)">8g (1 Savaran)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gx-gross', '16.00', this)">16g</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gx-gross', '25.50', this)">25.5g</button>
            <button type="button" class="preset-pill" onclick="setPreset('gx-gross', '50.00', this)">50g</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'రాళ్ళు, లక్క, చెత్త బరువు (Stones/Wax Grams):' : 'Stones, Beads & Wax Wt (Grams):'}</label>
          <input type="number" step="0.01" id="gx-stones" class="form-control" value="2.20">
        </div>
        <div class="form-group">
          <label>${isTe ? 'పాత బంగారం స్వచ్ఛత (Purity / Carat):' : 'Old Gold Purity (Carat):'}</label>
          <select id="gx-purity" class="form-control">
            <option value="91.6" selected>22K / 91.6% Hallmark KDM</option>
            <option value="83.3">20K / 83.3% Traditional Gold</option>
            <option value="75.0">18K / 75.0% Diamond Ornaments</option>
            <option value="58.5">14K / 58.5% Low Carat</option>
            <option value="99.9">24K / 99.9% Pure Bar / Coin</option>
            <option value="custom">${isTe ? 'కస్టమ్ స్వచ్ఛత (Custom Touch / %)' : 'Custom Touch / Purity %'}</option>
          </select>
        </div>
      </div>

      <div id="gx-custom-purity-row" class="form-group" style="display:none; margin-top:8px; padding:12px; background:var(--bg-card-alt); border-radius:var(--radius-md); border:1px dashed var(--border-color);">
        <label style="font-size:0.8rem;">${isTe ? 'కస్టమ్ బంగారం స్వచ్ఛత (% Touch):' : 'Custom Gold Purity (% Touch):'}</label>
        <input type="number" step="0.1" id="gx-cust-touch" class="form-control" value="85.0" placeholder="85.0">
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మెల్టింగ్ తరుగు / కష్టి (Melting Loss %):' : 'Melting Loss / Kashti (%):'}</label>
          <input type="number" step="0.1" id="gx-melt" class="form-control" value="1.5">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gx-melt', '1.0', this)">1.0%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gx-melt', '1.5', this)">1.5% (Std)</button>
            <button type="button" class="preset-pill" onclick="setPreset('gx-melt', '2.0', this)">2.0%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gx-melt', '2.5', this)">2.5%</button>
          </div>
          <small class="text-muted" style="font-size:0.75rem;">${isTe ? 'సాధారణం: 1% నుండి 2.5%' : 'Standard: 1.0% to 2.5%'}</small>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ఈరోజు 24K బంగారం ధర (Today 24K ₹/Gram):' : '24K Spot Rate (₹/Gram):'}</label>
          <input type="number" id="gx-rate24" class="form-control" value="${defaultGoldRate}">
        </div>
        <div class="form-group">
          <label>${isTe ? 'కొత్త నగ బరువు (New Jewellery Wt Grams):' : 'New Ornament Wt (Optional Grams):'}</label>
          <input type="number" step="0.01" id="gx-new-wt" class="form-control" value="30.00">
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'కొత్త నగ తరుగు & మజూరీ (New VA / Making %):' : 'New Making & Wastage VA (%):'}</label>
          <input type="number" step="0.5" id="gx-new-va" class="form-control" value="10.0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('gx-new-va', '8.0', this)">8%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('gx-new-va', '10.0', this)">10%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gx-new-va', '12.0', this)">12%</button>
            <button type="button" class="preset-pill" onclick="setPreset('gx-new-va', '14.0', this)">14%</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కొత్త నగ జీఎస్టీ (GST % on New Gold):' : 'GST on New Jewellery (%):'}</label>
          <input type="number" step="0.1" id="gx-gst" class="form-control" value="3.0">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-gx"><span>⚡</span> ${isTe ? 'ఎక్స్ఛేంజ్ రసీదు లెక్కించండి' : 'Calculate Gold Exchange Slip'}</button>

      <div class="output-card" id="gx-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'పాత బంగారం నికర ఎక్స్ఛేంజ్ విలువ (Old Gold Exchange Value)' : 'Old Gold Exchange Credit Value'}</span>
          <span class="output-hero-val" id="gx-exchange-val">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నికర 24K స్వచ్ఛమైన బంగారం' : 'Net Fine 24K Gold'}</span><span class="breakdown-val" id="gx-fine-gold">0.00 Grams</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'రాళ్ళు & మెల్టింగ్ తగ్గింపు' : 'Deductions (Stones+Loss)'}</span><span class="breakdown-val" id="gx-total-cuts" style="color:var(--danger);">-0.00 Grams</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'కొత్త నగల మొత్తం బిల్లు' : 'New Jewellery Full Bill'}</span><span class="breakdown-val" id="gx-new-bill">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'కస్టమర్ చెల్లించాల్సిన నికర బ్యాలెన్స్' : 'Net Cash Settlement'}</span><span class="breakdown-val" id="gx-balance-pay" style="color:var(--primary); font-weight:800;">₹0</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="gx-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="gx-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const puritySelect = document.getElementById('gx-purity');
  const custPurityRow = document.getElementById('gx-custom-purity-row');
  if (puritySelect && custPurityRow) {
    puritySelect.addEventListener('change', () => {
      custPurityRow.style.display = puritySelect.value === 'custom' ? 'block' : 'none';
    });
  }

  document.getElementById('btn-run-gx').addEventListener('click', () => {
    const gross = parseFloat(document.getElementById('gx-gross').value) || 0;
    const stones = parseFloat(document.getElementById('gx-stones').value) || 0;
    const purityVal = document.getElementById('gx-purity').value;
    let purity = 91.6;
    if (purityVal === 'custom') {
      purity = parseFloat(document.getElementById('gx-cust-touch').value) || 85.0;
    } else {
      purity = parseFloat(purityVal) || 91.6;
    }
    const meltLossPct = parseFloat(document.getElementById('gx-melt').value) || 0;
    const rate24 = parseFloat(document.getElementById('gx-rate24').value) || defaultGoldRate;
    const newWt = parseFloat(document.getElementById('gx-new-wt').value) || 0;
    const newVa = parseFloat(document.getElementById('gx-new-va').value) || 0;
    const gstPct = parseFloat(document.getElementById('gx-gst').value) || 3.0;

    const netWeight = Math.max(0, gross - stones);
    const pureCaratWeight = netWeight * (purity / 100);
    const meltLossGrams = pureCaratWeight * (meltLossPct / 100);
    const netFineGoldGrams = Math.max(0, pureCaratWeight - meltLossGrams);
    const exchangeVal = netFineGoldGrams * rate24;

    const rate22 = rate24 * (91.6 / 100);
    const baseNewGoldCost = newWt * rate22;
    const vaCost = baseNewGoldCost * (newVa / 100);
    const preGstCost = baseNewGoldCost + vaCost;
    const gstCost = preGstCost * (gstPct / 100);
    const newBill = preGstCost + gstCost;

    const netDifference = newBill - exchangeVal;

    document.getElementById('gx-exchange-val').textContent = formatCurrency(exchangeVal);
    document.getElementById('gx-fine-gold').textContent = `${netFineGoldGrams.toFixed(3)} Grams (24K Pure)`;
    document.getElementById('gx-total-cuts').textContent = `-${(stones + meltLossGrams).toFixed(2)}g (${stones.toFixed(2)}g stone + ${meltLossGrams.toFixed(2)}g loss)`;
    document.getElementById('gx-new-bill').textContent = formatCurrency(newBill);
    
    if (netDifference >= 0) {
      document.getElementById('gx-balance-pay').textContent = `${formatCurrency(netDifference)} (To Pay)`;
      document.getElementById('gx-balance-pay').style.color = 'var(--primary)';
    } else {
      document.getElementById('gx-balance-pay').textContent = `+${formatCurrency(Math.abs(netDifference))} (Cash Refund to You)`;
      document.getElementById('gx-balance-pay').style.color = 'var(--success)';
    }
    document.getElementById('gx-output').style.display = 'flex';

    saveHistory(`Old Gold Exchange: ${netWeight.toFixed(2)}g`, `Credit: ${formatCurrency(exchangeVal)} | Balance: ${formatCurrency(Math.abs(netDifference))}`);

    const summary = `🪙 AgroCalc - Old Gold Exchange & Settlement Slip:\n` +
      `-----------------------------------\n` +
      `Old Jewellery Gross Wt: ${gross.toFixed(2)} Grams\n` +
      `Stones / Wax Deducted: -${stones.toFixed(2)} Grams\n` +
      `Net Old Weight: ${netWeight.toFixed(2)} Grams (${purity}% Carat)\n` +
      `Melting Loss (${meltLossPct}%): -${meltLossGrams.toFixed(2)} Grams\n` +
      `👉 Net 24K Pure Gold: ${netFineGoldGrams.toFixed(3)} Grams\n` +
      `💰 Old Gold Credit Value: ${formatCurrency(exchangeVal)} (@ ₹${rate24.toLocaleString()}/g)\n` +
      `-----------------------------------\n` +
      `New Jewellery Purchase: ${newWt.toFixed(2)}g (@ 22K + ${newVa}% VA + ${gstPct}% GST)\n` +
      `New Jewellery Total: ${formatCurrency(newBill)}\n` +
      `👉 Final Settlement: ${netDifference >= 0 ? `Pay Balance ${formatCurrency(netDifference)}` : `Cash Refund ${formatCurrency(Math.abs(netDifference))}`}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('gx-copy').onclick = () => copyText(summary);
    document.getElementById('gx-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 3. FLAT VS REDUCING INTEREST RATE & APR CALCULATOR
// Unmerged dedicated tool exposing hidden cost of two-wheeler/auto flat rate loans
// ===================================================================
function renderFlatLoanTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '⚠️ ఫ్లాట్ వడ్డీ vs రిడ్యూసింగ్ వడ్డీ (Flat vs Reducing APR)' : '⚠️ Flat vs Reducing Interest Rate (True APR)'}</h3>
        <p>${isTe ? 'టూ-వీలర్, ఆటో లోన్లలో చెప్పే "ఫ్లాట్ వడ్డీ" నిజానికి బ్యాంకు వడ్డీ కంటే దాదాపు రెట్టింపు అవుతుంది. అసలు వడ్డీ రేటు (True APR) తెలుసుకోండి.' : 'Reveal hidden borrowing costs. Auto dealers quote "8% flat rate" which actually equals ~15.2% true reducing interest!'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'రుణం మొత్తం (Loan Amount ₹):' : 'Loan Principal (₹):'}</label>
          <input type="number" id="fl-principal" class="form-control" value="150000">
        </div>
        <div class="form-group">
          <label>${isTe ? 'చెప్పిన ఫ్లాట్ వడ్డీ రేటు (Quoted Flat Rate % p.a.):' : 'Quoted Flat Rate (% p.a.):'}</label>
          <input type="number" step="0.1" id="fl-flat-rate" class="form-control" value="9.0">
        </div>
        <div class="form-group">
          <label>${isTe ? 'కాలపరిమితి (Tenure):' : 'Tenure (Months):'}</label>
          <input type="number" id="fl-months" class="form-control" value="36">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-fl"><span>⚡</span> ${isTe ? 'నిజమైన వడ్డీ రేటును బహిర్గతం చేయండి' : 'Reveal True APR & Cost'}</button>

      <div class="output-card" id="fl-output" style="display:none;">
        <div class="output-hero" style="background:linear-gradient(135deg, rgba(220, 38, 38, 0.1), rgba(234, 88, 12, 0.08)); border-color:rgba(220, 38, 38, 0.3);">
          <span class="output-hero-label" style="color:var(--danger);">${isTe ? 'నిజమైన ప్రభావవంతమైన వార్షిక వడ్డీ రేటు (True Effective APR)' : 'True Effective Annual Percentage Rate (APR)'}</span>
          <span class="output-hero-val" id="fl-apr" style="color:var(--danger);">0%</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నెలవారీ ఫ్లాట్ EMI' : 'Monthly Flat EMI'}</span><span class="breakdown-val" id="fl-emi">₹0 / mo</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం ఫ్లాట్ వడ్డీ' : 'Total Flat Interest'}</span><span class="breakdown-val" id="fl-total-int" style="color:var(--danger);">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'అదే రేటుతో రిడ్యూసింగ్ EMI ఉండాల్సింది' : 'Fair Reducing EMI at same rate'}</span><span class="breakdown-val" id="fl-fair-emi" style="color:var(--success);">₹0 / mo</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'అదనంగా చెల్లించే దాచిన వడ్డీ' : 'Extra Hidden Interest Paid'}</span><span class="breakdown-val" id="fl-extra-int" style="color:var(--danger); font-weight:800;">₹0</span></div>
        </div>

        <div style="background:var(--bg-surface-elevated); border-left:4px solid var(--danger); padding:0.85rem 1rem; border-radius:var(--radius-md); font-size:0.85rem; line-height:1.5; color:var(--text-main);">
          <strong>💡 ${isTe ? 'జాగ్రత్త / గమనిక:' : 'Important Consumer Insight:'}</strong> ${isTe ? 'ఫ్లాట్ వడ్డీలో మీరు అసలు తీర్చే కొద్దీ వడ్డీ తగ్గదు. మీరు రుణం చివరి నెలలో కూడా మొదటి రోజు అసలు రూ.1,50,000 పైనే వడ్డీ కడతారు! అందుకే 9% ఫ్లాట్ అంటే నిజానికి దాదాపు 16.5% రిడ్యూసింగ్ వడ్డీతో సమానం.' : 'In a Flat Rate loan, interest is calculated on the full initial principal for the entire tenure, even when you have already repaid most of it. Always ask the lender for the Reducing Balance Rate before signing!'}
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="fl-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="fl-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-fl').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('fl-principal').value) || 0;
    const flatRate = parseFloat(document.getElementById('fl-flat-rate').value) || 0;
    const months = parseFloat(document.getElementById('fl-months').value) || 12;

    const years = months / 12;
    const totalFlatInterest = P * (flatRate / 100) * years;
    const totalPayment = P + totalFlatInterest;
    const flatEmi = totalPayment / months;

    let low = 0.0001;
    let high = 1.0;
    for (let iter = 0; iter < 40; iter++) {
      const mid = (low + high) / 2;
      const pv = flatEmi * ((1 - Math.pow(1 + mid, -months)) / mid);
      if (pv > P) {
        low = mid;
      } else {
        high = mid;
      }
    }
    const monthlyRate = (low + high) / 2;
    const exactApr = monthlyRate * 12 * 100;

    const nominalMonthly = (flatRate / 12) / 100;
    const reducingEmi = nominalMonthly > 0 ? (P * nominalMonthly * Math.pow(1 + nominalMonthly, months)) / (Math.pow(1 + nominalMonthly, months) - 1) : (P / months);
    const reducingTotalInt = (reducingEmi * months) - P;
    const extraInterest = Math.max(0, totalFlatInterest - reducingTotalInt);

    document.getElementById('fl-apr').textContent = `${exactApr.toFixed(2)}% p.a. (Quoted: ${flatRate}% Flat)`;
    document.getElementById('fl-emi').textContent = `${formatCurrency(flatEmi)} / mo`;
    document.getElementById('fl-total-int').textContent = formatCurrency(totalFlatInterest);
    document.getElementById('fl-fair-emi').textContent = `${formatCurrency(reducingEmi)} / mo`;
    document.getElementById('fl-extra-int').textContent = `+${formatCurrency(extraInterest)} Overpayment`;
    document.getElementById('fl-output').style.display = 'flex';

    saveHistory(`Flat Loan Check: ${formatCurrency(P)}`, `Flat: ${flatRate}% | True APR: ${exactApr.toFixed(2)}%`);

    const summary = `⚠️ AgroCalc - Flat vs Reducing Interest Reality Check:\n` +
      `-----------------------------------\n` +
      `Loan Principal: ${formatCurrency(P)}\n` +
      `Quoted Flat Rate: ${flatRate}% p.a. (${months} Months)\n` +
      `Monthly Flat EMI: ${formatCurrency(flatEmi)}\n` +
      `Total Flat Interest Paid: ${formatCurrency(totalFlatInterest)}\n` +
      `👉 TRUE REDUCING APR: ${exactApr.toFixed(2)}% p.a.!\n` +
      `Fair Reducing EMI @ ${flatRate}%: ${formatCurrency(reducingEmi)}/mo\n` +
      `Extra Hidden Interest Paid: +${formatCurrency(extraInterest)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('fl-copy').onclick = () => copyText(summary);
    document.getElementById('fl-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 4. PRADHAN MANTRI MUDRA YOJANA (PMMY) SMALL BUSINESS LOAN
// Dedicated unmerged tool: Shishu, Kishore, Tarun, 0 Collateral, CGTMSE coverage
// ===================================================================
function renderMudraLoanTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🇮🇳 పీఎం ముద్ర లోన్ (PM Mudra Yojana - PMMY)' : '🇮🇳 PM Mudra Small Business Loan (PMMY)'}</h3>
        <p>${isTe ? 'చిరు వ్యాపారులు, దుకాణాలు, వ్యవసాయ అనుబంధ పనుల కోసం షిశు, కిశోర్, తరుణ్ రుణాలు. ఎటువంటి ఆస్తి తనఖా అవసరం లేదు.' : 'Collateral-free government loans for micro-enterprises, village businesses, and traders under Shishu, Kishore, and Tarun tiers.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ముద్ర పథకం విభాగం (Mudra Category):' : 'Mudra Scheme Category:'}</label>
          <select id="md-tier" class="form-control">
            <option value="shishu">${isTe ? 'శిశు (Shishu) - ₹50,000 వరకు' : 'Shishu - Up to ₹50,000'}</option>
            <option value="kishore" selected>${isTe ? 'కిశోర్ (Kishore) - ₹50,000 నుండి ₹5 లక్షలు' : 'Kishore - ₹50,000 to ₹5,00,000'}</option>
            <option value="tarun">${isTe ? 'తరుణ్ (Tarun) - ₹5 లక్షల నుండి ₹10 లక్షలు' : 'Tarun - ₹5,00,000 to ₹10,00,000'}</option>
          </select>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ప్రాజెక్ట్ / వ్యాపార మొత్తం (Total Project Cost ₹):' : 'Total Project Cost (₹):'}</label>
          <input type="number" id="md-cost" class="form-control" value="250000">
        </div>
        <div class="form-group">
          <label>${isTe ? 'స్వంత మార్జిన్ పెట్టుబడి (Own Margin %):' : 'Promoter Own Margin (%):'}</label>
          <input type="number" id="md-margin" class="form-control" value="15">
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'వడ్డీ రేటు (Interest Rate % p.a.):' : 'Interest Rate (% p.a.):'}</label>
          <input type="number" step="0.1" id="md-rate" class="form-control" value="9.5">
          <small class="text-muted" style="font-size:0.75rem;">${isTe ? 'సాధారణంగా బ్యాంకులు 8.5% - 11.5% వసూలు చేస్తాయి' : 'Typically 8.5% to 11.5% across public sector banks'}</small>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కాలపరిమితి (Tenure Months):' : 'Loan Tenure (Months):'}</label>
          <input type="number" id="md-tenure" class="form-control" value="36">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-md"><span>⚡</span> ${isTe ? 'ముద్ర రుణం EMI & వివరాలు లెక్కించండి' : 'Calculate Mudra Loan EMI'}</button>

      <div class="output-card" id="md-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'నెలవారీ సులభ కిస్తీ (Monthly Mudra EMI)' : 'Monthly Mudra EMI'}</span>
          <span class="output-hero-val" id="md-emi">₹0 / mo</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మంజూరయ్యే ముద్ర రుణం' : 'Sanctioned Mudra Loan'}</span><span class="breakdown-val" id="md-loan">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మీరు పెట్టాల్సిన పెట్టుబడి' : 'Promoter Margin (Own Cash)'}</span><span class="breakdown-val" id="md-own">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం వడ్డీ' : 'Total Interest'}</span><span class="breakdown-val" id="md-int">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం చెల్లింపు (P+I)' : 'Total Repayment'}</span><span class="breakdown-val" id="md-total">₹0</span></div>
        </div>

        <div style="background:var(--bg-surface-elevated); border-left:4px solid var(--success); padding:0.85rem 1rem; border-radius:var(--radius-md); font-size:0.85rem; line-height:1.5; color:var(--text-main);">
          <strong>🛡️ ${isTe ? 'ముద్ర పథకం ప్రయోజనాలు:' : 'PMMY Guidelines & Benefits:'}</strong>
          <ul style="margin:0.25rem 0 0 1.2rem; padding:0;">
            <li>${isTe ? 'ఎటువంటి ఆస్తి లేదా మూడవ వ్యక్తి గ్యారెంటీ అవసరం లేదు (Zero Collateral).' : 'Zero collateral mortgage or third-party guarantor required.'}</li>
            <li>${isTe ? 'క్రెడిట్ గ్యారెంటీ ఫండ్ (CGTMSE / CGFMU) ద్వారా 75% - 85% రక్షణ.' : 'Credit Guarantee Fund (CGFMU) covers 75%-85% risk.'}</li>
            <li>${isTe ? 'వర్కింగ్ క్యాపిటల్ కోసం ముద్ర రూపే డెబిట్ కార్డు సదుపాయం.' : 'Mudra RuPay debit card provided for flexible cash credit draws.'}</li>
          </ul>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="md-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="md-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const tierEl = document.getElementById('md-tier');
  const costEl = document.getElementById('md-cost');
  const marginEl = document.getElementById('md-margin');

  tierEl.addEventListener('change', () => {
    const val = tierEl.value;
    if (val === 'shishu') {
      costEl.value = '50000';
      marginEl.value = '0';
    } else if (val === 'kishore') {
      costEl.value = '250000';
      marginEl.value = '15';
    } else if (val === 'tarun') {
      costEl.value = '800000';
      marginEl.value = '20';
    }
  });

  document.getElementById('btn-run-md').addEventListener('click', () => {
    const tier = tierEl.value;
    const projectCost = parseFloat(costEl.value) || 0;
    const marginPct = parseFloat(marginEl.value) || 0;
    const rateInput = document.getElementById('md-rate').value;
    const rate = rateInput === '' ? 9.5 : Number(rateInput);
    const months = readNumberOrDefault('md-tenure', 36);

    const ownMargin = projectCost * (marginPct / 100);
    let loanAmount = projectCost - ownMargin;

    if (tier === 'shishu' && loanAmount > 50000) loanAmount = 50000;
    if (tier === 'kishore' && loanAmount > 500000) loanAmount = 500000;
    if (tier === 'tarun' && loanAmount > 1000000) loanAmount = 1000000;

    const r = (rate / 12) / 100;
    const emi = calculateMonthlyPayment(Math.max(0, loanAmount), r, months);
    if (!Number.isFinite(emi * months) || !Number.isSafeInteger(months) || projectCost < 0 || marginPct < 0 || marginPct > 100) {
      document.getElementById('md-output').style.display = 'none';
      alert(isTe ? 'సరైన వడ్డీ మరియు కాలపరిమితి నమోదు చేయండి.' : 'Enter a valid non-negative rate and a positive term.');
      return;
    }
    const totalRepay = emi * months;
    const totalInterest = totalRepay - loanAmount;

    document.getElementById('md-emi').textContent = `${formatCurrency(emi)} / mo`;
    document.getElementById('md-loan').textContent = formatCurrency(loanAmount);
    document.getElementById('md-own').textContent = formatCurrency(ownMargin);
    document.getElementById('md-int').textContent = formatCurrency(totalInterest);
    document.getElementById('md-total').textContent = formatCurrency(totalRepay);
    document.getElementById('md-output').style.display = 'flex';

    saveHistory(`PM Mudra (${tier}): ${formatCurrency(loanAmount)}`, `EMI: ${formatCurrency(emi)}/mo | Int: ${formatCurrency(totalInterest)}`);

    const summary = `🇮🇳 AgroCalc - PM Mudra Loan Estimate (PMMY):\n` +
      `-----------------------------------\n` +
      `Scheme Tier: ${tier.toUpperCase()}\n` +
      `Project Cost: ${formatCurrency(projectCost)}\n` +
      `Promoter Margin: ${formatCurrency(ownMargin)} (${marginPct}%)\n` +
      `👉 Sanctioned Loan: ${formatCurrency(loanAmount)}\n` +
      `Interest Rate: ${rate}% p.a. (${months} Months)\n` +
      `Monthly EMI: ${formatCurrency(emi)} / month\n` +
      `Total Interest: ${formatCurrency(totalInterest)}\n` +
      `Total Repayment: ${formatCurrency(totalRepay)}\n` +
      `🛡️ Collateral Required: NIL (0% Collateral under CGFMU)\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('md-copy').onclick = () => copyText(summary);
    document.getElementById('md-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 5. ROOFTOP SOLAR & PM SURYA GHAR MUFT BIJLI YOJANA
// Dedicated unmerged tool: PM Surya Ghar Subsidies, Unit Generation, Payback Period
// ===================================================================
function calculateResidentialSolarSubsidy(capacity, config = window.AGRO_RATES_CONFIG?.pmSuryaGhar) {
  if (!Number.isFinite(capacity) || capacity <= 0) return 0;
  const firstTier = config?.kw1Subsidy ?? 30000;
  const nextTier = (config?.kw3PlusMaxSubsidy ?? 78000) - (config?.kw2Subsidy ?? 60000);
  return Math.round(Math.min(2, capacity) * firstTier + Math.min(1, Math.max(0, capacity - 2)) * nextTier);
}

function renderSolarTool(container, isTe) {
  const solCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.pmSuryaGhar) || {
    kw1Subsidy: 30000, kw2Subsidy: 60000, kw3PlusMaxSubsidy: 78000, costPerKwUpto3: 65000, costPerKwAbove3: 60000, avgDailyUnitsPerKw: 4.3, defaultTariffInr: 7.0
  };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '☀️ పీఎం సూర్య ఘర్ ఉచిత విద్యుత్ & రూఫ్‌టాప్ సోలార్' : '☀️ Rooftop Solar & PM Surya Ghar Subsidy'}</h3>
        <p>${isTe ? 'కేంద్ర ప్రభుత్వ పీఎం సూర్య ఘర్ సబ్సిడీ (గరిష్టంగా ₹78,000), నెలకు ఉత్పత్తి అయ్యే ఉచిత యూనిట్లు మరియు పెట్టుబడి తిరిగి వచ్చే సమయం (Payback).' : 'Calculate central subsidy up to ₹78,000 under PM Surya Ghar, monthly unit generation, power bill offset, and payback ROI.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'సోలార్ ప్లాంట్ సామర్థ్యం (Plant Capacity kW):' : 'Solar Plant Capacity (kW):'}</label>
          <select id="sl-cap" class="form-control">
            <option value="1">1 kW (Small Home ~120 units/mo)</option>
            <option value="2">2 kW (2-BHK Home ~250 units/mo)</option>
            <option value="3" selected>3 kW (3-BHK + AC ~390 units/mo)</option>
            <option value="4">4 kW (Heavy Domestic ~520 units/mo)</option>
            <option value="5">5 kW (Large Home / Shop ~650 units/mo)</option>
            <option value="10">10 kW (Commercial / Villa ~1300 units/mo)</option>
          </select>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ప్రస్తుత నెలవారీ విద్యుత్ బిల్లు (Monthly Bill ₹):' : 'Current Monthly Power Bill (₹):'}</label>
          <input type="number" id="sl-bill" class="form-control" value="2800">
        </div>
        <div class="form-group">
          <label>${isTe ? 'యూనిట్ ధర (Tariff Rate ₹/kWh):' : 'Electricity Tariff (₹/kWh):'}</label>
          <input type="number" step="0.2" id="sl-tariff" class="form-control" value="7.0">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-sl"><span>⚡</span> ${isTe ? 'సూర్య ఘర్ సబ్సిడీ & ఆదా లెక్కించండి' : 'Calculate Solar Savings & Subsidy'}</button>

      <div class="output-card" id="sl-output" style="display:none;">
        <div class="output-hero" style="background:linear-gradient(135deg, rgba(245, 158, 11, 0.1), rgba(34, 197, 94, 0.08)); border-color:rgba(245, 158, 11, 0.3);">
          <span class="output-hero-label" style="color:var(--primary);">${isTe ? 'కేంద్ర ప్రభుత్వ సబ్సిడీ (PM Surya Ghar Subsidy)' : 'PM Surya Ghar Central Subsidy'}</span>
          <span class="output-hero-val" id="sl-subsidy" style="color:var(--primary);">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నికర కొనుగోలు ఖర్చు (సబ్సిడీ తర్వాత)' : 'Net Cost (After Subsidy)'}</span><span class="breakdown-val" id="sl-net-cost">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నెలవారీ ఉచిత సోలార్ ఉత్పత్తి' : 'Monthly Solar Generation'}</span><span class="breakdown-val" id="sl-gen" style="color:var(--success);">0 Units / mo</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'సంవత్సరానికి ఆదా అయ్యే బిల్లు' : 'Annual Power Bill Savings'}</span><span class="breakdown-val" id="sl-annual-sav" style="color:var(--success);">₹0 / yr</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'పెట్టుబడి తిరిగి వచ్చే కాలం (Payback)' : 'Estimated Payback Period'}</span><span class="breakdown-val" id="sl-payback" style="font-weight:800;">0 Years</span></div>
        </div>

        <div style="background:var(--bg-surface-elevated); border-left:4px solid var(--primary); padding:0.85rem 1rem; border-radius:var(--radius-md); font-size:0.85rem; line-height:1.5; color:var(--text-main);">
          <strong>☀️ ${isTe ? 'పీఎం సూర్య ఘర్ నిబంధనలు (Central Slabs):' : 'PM Surya Ghar Scheme Benchmark:'}</strong><br>
          ${isTe ? '• 1 kW వరకు: ₹30,000 సబ్సిడీ<br>• 2 kW వరకు: ₹60,000 సబ్సిడీ<br>• 3 kW లేదా అంతకంటే ఎక్కువ: గరిష్టంగా ₹78,000 సబ్సిడీ.<br>• సోలార్ ప్యానెల్లకు 25 సంవత్సరాల ఉచిత విద్యుత్ వారంటీ లభిస్తుంది.' : '• 1 kW: ₹30,000 subsidy<br>• 2 kW: ₹60,000 subsidy<br>• 3 kW and above: Maximum ₹78,000 central capital subsidy.<br>• 25 years guaranteed panel life with free daylight generation.'}
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="sl-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="sl-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-sl').addEventListener('click', () => {
    const kw = parseFloat(document.getElementById('sl-cap').value) || 3;
    const currentBill = parseFloat(document.getElementById('sl-bill').value) || 0;
    const tariff = parseFloat(document.getElementById('sl-tariff').value) || solCfg.defaultTariffInr;

    const grossCost = kw <= 3 ? (kw * solCfg.costPerKwUpto3) : (kw * solCfg.costPerKwAbove3);

    const subsidy = calculateResidentialSolarSubsidy(kw, solCfg);

    const netCost = Math.max(0, grossCost - subsidy);
    const monthlyUnits = Math.round(kw * solCfg.avgDailyUnitsPerKw * 30);
    const monthlyValue = monthlyUnits * tariff;
    const effectiveMonthlySavings = Math.min(monthlyValue, currentBill > 0 ? currentBill : monthlyValue);
    const annualSavings = effectiveMonthlySavings * 12;
    const paybackYears = annualSavings > 0 ? (netCost / annualSavings) : 0;
    const lifetimeSavings = (annualSavings * 25) - netCost;

    document.getElementById('sl-subsidy').textContent = formatCurrency(subsidy);
    document.getElementById('sl-net-cost').textContent = `${formatCurrency(netCost)} (Gross: ${formatCurrency(grossCost)})`;
    document.getElementById('sl-gen').textContent = `~${monthlyUnits.toLocaleString()} Units / mo`;
    document.getElementById('sl-annual-sav').textContent = `${formatCurrency(annualSavings)} / yr`;
    document.getElementById('sl-payback').textContent = `${paybackYears.toFixed(1)} Years (~${Math.round(paybackYears * 12)} months)`;
    document.getElementById('sl-output').style.display = 'flex';

    saveHistory(`Rooftop Solar ${kw} kW`, `Subsidy: ${formatCurrency(subsidy)} | Net: ${formatCurrency(netCost)}`);

    const summary = `☀️ AgroCalc - PM Surya Ghar Rooftop Solar Analysis:\n` +
      `-----------------------------------\n` +
      `Plant Capacity: ${kw} kW (Requires ~${kw * 100} sq.ft roof space)\n` +
      `Gross Turnkey Cost: ${formatCurrency(grossCost)}\n` +
      `👉 PM Surya Ghar Central Subsidy: ${formatCurrency(subsidy)}\n` +
      `👉 Net Out-of-Pocket Cost: ${formatCurrency(netCost)}\n` +
      `Estimated Solar Generation: ~${monthlyUnits} Units / month (~${monthlyUnits * 12} units/yr)\n` +
      `Estimated Bill Savings: ${formatCurrency(annualSavings)} / year\n` +
      `Payback Period: ~${paybackYears.toFixed(1)} Years (Remaining 21+ Years 100% Free Power!)\n` +
      `25-Year Lifetime Net Profit: ${formatCurrency(lifetimeSavings)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('sl-copy').onclick = () => copyText(summary);
    document.getElementById('sl-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 6. HOME APPLIANCES WATTAGE & POWER CONSUMPTION AUDIT
// Dedicated unmerged tool: AC, Fridge, Fans, Lights, Motor breakdown
// ===================================================================
function renderAppliancesTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '⚡ గృహోపకరణాల విద్యుత్ వినియోగం & బిల్లు ఆడిట్' : '⚡ Home Appliances Wattage & Energy Audit'}</h3>
        <p>${isTe ? 'ఇంట్లోని ఏ పరికరం (AC, ఫ్రిజ్, మోటార్, ఫ్యాన్లు) ఎన్ని యూనిట్లు కాలుస్తుందో మరియు బిల్లు తగ్గించుకునే మార్గాలు తెలుసుకోండి.' : 'Audit monthly unit consumption per device (AC, Fridge, Water Pump, Fans, Geyser) and uncover hidden power bill drivers.'}</p>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>❄️ ${isTe ? 'ఎయిర్ కండీషనర్ (1.5 Ton AC - 1400W):' : 'Air Conditioner (1.5 Ton AC - 1400W):'}</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="number" id="ap-ac-qty" class="form-control" placeholder="Qty" value="1" title="Quantity">
            <input type="number" id="ap-ac-hrs" class="form-control" placeholder="Daily Hrs" value="8" title="Hours/Day">
          </div>
          <small class="text-muted">${isTe ? 'సంఖ్య / రోజుకు వాడే గంటలు' : 'Units count & Daily running hours'}</small>
        </div>
        <div class="form-group">
          <label>🧊 ${isTe ? 'రిఫ్రిజిరేటర్ / ఫ్రిజ్ (200W Compressor):' : 'Refrigerator (200W Compressor):'}</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="number" id="ap-fridge-qty" class="form-control" placeholder="Qty" value="1">
            <input type="number" id="ap-fridge-hrs" class="form-control" placeholder="Daily Hrs" value="10">
          </div>
          <small class="text-muted">${isTe ? 'కంప్రెషర్ రన్నింగ్ గంటలు (సగటున 10 గంటలు)' : 'Active compressor run time (~10 hrs/day)'}</small>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>🌀 ${isTe ? 'సీలింగ్ ఫ్యాన్లు (Ceiling Fans - 70W):' : 'Ceiling Fans (70W):'}</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="number" id="ap-fan-qty" class="form-control" placeholder="Qty" value="4">
            <input type="number" id="ap-fan-hrs" class="form-control" placeholder="Daily Hrs" value="14">
          </div>
          <small class="text-muted">${isTe ? 'BLDC ఫ్యాన్లు వాడితే 28W కే పరిమితం' : 'BLDC fans consume only 28W'}</small>
        </div>
        <div class="form-group">
          <label>💡 ${isTe ? 'LED లైట్లు & ట్యూబ్‌లు (15W avg):' : 'LED Lights & Tubes (15W avg):'}</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="number" id="ap-light-qty" class="form-control" placeholder="Qty" value="8">
            <input type="number" id="ap-light-hrs" class="form-control" placeholder="Daily Hrs" value="6">
          </div>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>🚿 ${isTe ? 'గీజర్ / హీటర్ (2000W):' : 'Water Geyser (2000W):'}</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="number" id="ap-geyser-qty" class="form-control" placeholder="Qty" value="1">
            <input type="number" id="ap-geyser-hrs" class="form-control" placeholder="Daily Hrs" value="1">
          </div>
        </div>
        <div class="form-group">
          <label>💧 ${isTe ? 'నీటి మోటార్ / పంప్ (1 HP - 750W):' : 'Water Pump (1 HP - 750W):'}</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="number" id="ap-pump-qty" class="form-control" placeholder="Qty" value="1">
            <input type="number" id="ap-pump-hrs" class="form-control" placeholder="Daily Hrs" value="1">
          </div>
        </div>
        <div class="form-group">
          <label>📺 ${isTe ? 'టీవీ & ఇతర పరికరాలు (120W):' : 'TV & Electronics (120W):'}</label>
          <div style="display:flex; gap:0.5rem;">
            <input type="number" id="ap-tv-qty" class="form-control" placeholder="Qty" value="1">
            <input type="number" id="ap-tv-hrs" class="form-control" placeholder="Daily Hrs" value="5">
          </div>
        </div>
      </div>

      <div class="form-group" style="max-width:320px;">
        <label>${isTe ? 'సగటు యూనిట్ టారిఫ్ (Tariff ₹/kWh):' : 'Average Tariff (₹/kWh):'}</label>
        <input type="number" step="0.2" id="ap-tariff" class="form-control" value="6.5">
      </div>

      <button class="btn-calc-large" id="btn-run-ap"><span>⚡</span> ${isTe ? 'విద్యుత్ యూనిట్లు & బిల్లు విశ్లేషించండి' : 'Audit Electricity Consumption'}</button>

      <div class="output-card" id="ap-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం నెలవారీ విద్యుత్ వినియోగం & బిల్లు' : 'Total Monthly Units & Bill'}</span>
          <span class="output-hero-val" id="ap-total-units">0 Units</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'అంచనా నెలవారీ బిల్లు' : 'Estimated Monthly Bill'}</span><span class="breakdown-val" id="ap-total-cost">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">❄️ ${isTe ? 'AC వినియోగం' : 'AC Consumption'}</span><span class="breakdown-val" id="ap-ac-units">0 Units (0%)</span></div>
          <div class="breakdown-item"><span class="breakdown-label">🌀 ${isTe ? 'ఫ్యాన్లు & లైట్లు' : 'Fans & Lights'}</span><span class="breakdown-val" id="ap-fan-units">0 Units (0%)</span></div>
          <div class="breakdown-item"><span class="breakdown-label">💧 ${isTe ? 'మోటార్, గీజర్, ఫ్రిజ్' : 'Motor, Geyser & Fridge'}</span><span class="breakdown-val" id="ap-other-units">0 Units (0%)</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="ap-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ap-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-ap').addEventListener('click', () => {
    const acQty = parseFloat(document.getElementById('ap-ac-qty').value) || 0;
    const acHrs = parseFloat(document.getElementById('ap-ac-hrs').value) || 0;
    const acUnits = (1400 * acHrs * acQty * 30) / 1000;

    const fridgeQty = parseFloat(document.getElementById('ap-fridge-qty').value) || 0;
    const fridgeHrs = parseFloat(document.getElementById('ap-fridge-hrs').value) || 0;
    const fridgeUnits = (200 * fridgeHrs * fridgeQty * 30) / 1000;

    const fanQty = parseFloat(document.getElementById('ap-fan-qty').value) || 0;
    const fanHrs = parseFloat(document.getElementById('ap-fan-hrs').value) || 0;
    const fanUnits = (70 * fanHrs * fanQty * 30) / 1000;

    const lightQty = parseFloat(document.getElementById('ap-light-qty').value) || 0;
    const lightHrs = parseFloat(document.getElementById('ap-light-hrs').value) || 0;
    const lightUnits = (15 * lightHrs * lightQty * 30) / 1000;

    const geyserQty = parseFloat(document.getElementById('ap-geyser-qty').value) || 0;
    const geyserHrs = parseFloat(document.getElementById('ap-geyser-hrs').value) || 0;
    const geyserUnits = (2000 * geyserHrs * geyserQty * 30) / 1000;

    const pumpQty = parseFloat(document.getElementById('ap-pump-qty').value) || 0;
    const pumpHrs = parseFloat(document.getElementById('ap-pump-hrs').value) || 0;
    const pumpUnits = (750 * pumpHrs * pumpQty * 30) / 1000;

    const tvQty = parseFloat(document.getElementById('ap-tv-qty').value) || 0;
    const tvHrs = parseFloat(document.getElementById('ap-tv-hrs').value) || 0;
    const tvUnits = (120 * tvHrs * tvQty * 30) / 1000;

    const tariff = parseFloat(document.getElementById('ap-tariff').value) || 6.5;

    const totalUnits = Math.round(acUnits + fridgeUnits + fanUnits + lightUnits + geyserUnits + pumpUnits + tvUnits);
    const totalCost = totalUnits * tariff;

    const acPct = totalUnits > 0 ? Math.round((acUnits / totalUnits) * 100) : 0;
    const fansLightsUnits = Math.round(fanUnits + lightUnits);
    const fansLightsPct = totalUnits > 0 ? Math.round((fansLightsUnits / totalUnits) * 100) : 0;
    const othersUnits = Math.round(fridgeUnits + geyserUnits + pumpUnits + tvUnits);
    const othersPct = totalUnits > 0 ? Math.round((othersUnits / totalUnits) * 100) : 0;

    document.getElementById('ap-total-units').textContent = `${totalUnits} Units (${formatCurrency(totalCost)})`;
    document.getElementById('ap-total-cost').textContent = `${formatCurrency(totalCost)} / mo (@ ₹${tariff}/unit)`;
    document.getElementById('ap-ac-units').textContent = `${Math.round(acUnits)} Units (${acPct}%)`;
    document.getElementById('ap-fan-units').textContent = `${fansLightsUnits} Units (${fansLightsPct}%)`;
    document.getElementById('ap-other-units').textContent = `${othersUnits} Units (${othersPct}%)`;
    document.getElementById('ap-output').style.display = 'flex';

    saveHistory(`Appliances Audit: ${totalUnits} Units`, `Est Bill: ${formatCurrency(totalCost)}/mo`);

    const summary = `⚡ AgroCalc - Home Appliances Energy Audit:\n` +
      `-----------------------------------\n` +
      `Total Monthly Consumption: ${totalUnits} Units (kWh)\n` +
      `Estimated Monthly Bill: ${formatCurrency(totalCost)} (@ ₹${tariff}/unit)\n` +
      `❄️ AC Consumption: ${Math.round(acUnits)} Units (${acPct}% of bill)\n` +
      `🌀 Fans & Lights: ${fansLightsUnits} Units (${fansLightsPct}% of bill)\n` +
      `💧 Motor, Geyser & Fridge: ${othersUnits} Units (${othersPct}% of bill)\n` +
      `💡 Energy Saving Tip: Upgrading 4 ceiling fans to 28W BLDC fans saves ~53 units (₹${Math.round(53 * tariff)}) every month!\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    document.getElementById('ap-copy').onclick = () => copyText(summary);
    document.getElementById('ap-share').onclick = () => shareWhatsApp(summary);
  });
}


// ===================================================================
// BOREWELL DRILLING, CASING & PROJECT COST ESTIMATOR
// Standards based on Hyderabad Borewell Drillers & Deccan Granite Geology
// ===================================================================
function renderBorewellTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🕳️ హైదరాబాద్ & తెలంగాణ బోర్‌వెల్ ప్రాజెక్ట్ ఖర్చు కాలిక్యులేటర్' : '🕳️ Hyderabad Borewell Drilling & Projects Cost Estimator'}</h3>
        <p>${isTe ? 'హైదరాబాద్ డ్రిల్లర్స్ ప్రమాణాలు: అడుగుల లోతు, రాతి పొరల స్లాబ్ రేట్లు, PVC/MS కేసింగ్ పైపులు, ఫ్లషింగ్, జియాలజిస్ట్ పాయింట్ మరియు సబ్మెర్సిబుల్ మోటార్ ఖర్చులు.' : 'Itemized borewell pricing per Hyderabad Drillers: stratum drilling slabs, PVC/MS casing pipes, air compressor flushing, geologist survey, and submersible motor.'}</p>
      </div>

      <!-- Project Type Presets -->
      <div class="form-group" style="margin-bottom:1rem;">
        <label>${isTe ? 'ప్రాజెక్ట్ రకం ఎంచుకోండి (Project Type Presets):' : 'Select Project Type / Rig Preset:'}</label>
        <select id="bw-preset" class="select-control">
          <option value="res_villa" selected>${isTe ? '🏡 నివాస విల్లా / ఇండిపెండెంట్ ఇల్లు (Residential House ~350-450 Ft)' : '🏡 Residential House / Villa (350-450 Ft, 6.5" Bore)'}</option>
          <option value="apt_comm">${isTe ? '🏢 అపార్ట్‌మెంట్ / కమర్షియల్ ప్రాజెక్ట్ (Apartment / High Yield ~600-750 Ft)' : '🏢 Apartment / Commercial Complex (600-750 Ft Deep Bore)'}</option>
          <option value="agri_farm">${isTe ? '🚜 వ్యవసాయ బోరుబావి (Agricultural Farm ~300-400 Ft)' : '🚜 Agricultural Farm Borewell (300-400 Ft, 5HP Motor)'}</option>
          <option value="robo_rig">${isTe ? '🏗️ రోబో రిగ్ - సన్నటి సందులు & బేస్‌మెంట్ (Robo Rig for Narrow Lanes)' : '🏗️ Robo-Rig for Narrow Lanes / Basements (Tight Colony Roads)'}</option>
        </select>
      </div>

      <!-- Section 1: Drilling & Strata -->
      <h4 style="font-size:0.95rem; font-weight:700; color:var(--primary); margin:0.75rem 0 0.5rem 0;">
        ${isTe ? '1. బోరు తవ్వకం కొలతలు (Drilling Parameters)' : '1. Drilling Depth & Bore Diameter'}
      </h4>
      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మొత్తం లోతు (Drilling Depth in Feet):' : 'Total Drilling Depth (Feet):'}</label>
          <input type="number" id="bw-d" class="form-control" value="380">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('bw-d', '300', this)">300 Ft</button>
            <button type="button" class="preset-pill active" onclick="setPreset('bw-d', '380', this)">380 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-d', '450', this)">450 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-d', '600', this)">600 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-d', '750', this)">750 Ft</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'బోర్‌వెల్ వ్యాసం (Borehole Diameter):' : 'Borehole Diameter:'}</label>
          <select id="bw-dia" class="select-control">
            <option value="6.5" selected>6.5 Inch (Standard Residential/Commercial)</option>
            <option value="4.5">4.5 Inch (Small Plot / Low Discharge)</option>
          </select>
        </div>

        <div class="form-group">
          <label>${isTe ? 'తవ్వకం రేటు (Drilling Rate ₹/Foot - Custom Edit):' : 'Base Drilling Rate (₹/Foot - Editable):'}</label>
          <input type="number" id="bw-r" class="form-control" value="95">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('bw-r', '85', this)">₹85</button>
            <button type="button" class="preset-pill active" onclick="setPreset('bw-r', '95', this)">₹95</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-r', '110', this)">₹110</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-r', '130', this)">₹130</button>
          </div>
        </div>
      </div>

      <!-- Section 2: Casing Pipe Details -->
      <h4 style="font-size:0.95rem; font-weight:700; color:var(--primary); margin:0.75rem 0 0.5rem 0;">
        ${isTe ? '2. రక్షణ కేసింగ్ పైపులు (Casing Pipe Protection)' : '2. Casing Pipe Material & Depth'}
      </h4>
      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'కేసింగ్ పైపు లోతు (Casing Depth Feet):' : 'Casing Depth (Feet to hard rock):'}</label>
          <input type="number" id="bw-cd" class="form-control" value="60">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('bw-cd', '40', this)">40 Ft</button>
            <button type="button" class="preset-pill active" onclick="setPreset('bw-cd', '60', this)">60 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-cd', '80', this)">80 Ft</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-cd', '100', this)">100 Ft</button>
          </div>
          <span style="font-size:0.72rem; color:var(--text-muted);">${isTe ? 'సాధారణంగా 40 నుండి 80 అడుగులు (మట్టి పొర వరకు)' : 'Typically 40 to 80 ft until solid rock'}</span>
        </div>

        <div class="form-group">
          <label>${isTe ? 'కేసింగ్ పైపు రకం (Pipe Type & Quality):' : 'Casing Pipe Quality:'}</label>
          <select id="bw-casing-type" class="select-control">
            <option value="pvc_heavy" selected>ISI Heavy PVC 10kg/12.5kg (₹280/ft)</option>
            <option value="pvc_med">Standard ISI PVC (₹220/ft)</option>
            <option value="ms_steel">MS Iron / Heavy Steel Pipe (₹520/ft)</option>
          </select>
        </div>

        <div class="form-group">
          <label>${isTe ? 'కేసింగ్ రేటు (Pipe Rate ₹/Foot - Custom Edit):' : 'Casing Pipe Rate (₹/Foot - Editable):'}</label>
          <input type="number" id="bw-cr" class="form-control" value="280">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('bw-cr', '220', this)">₹220 (PVC)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('bw-cr', '280', this)">₹280 (ISI)</button>
            <button type="button" class="preset-pill" onclick="setPreset('bw-cr', '520', this)">₹520 (MS Steel)</button>
          </div>
        </div>
      </div>

      <!-- Section 3: Operations & Geologist -->
      <h4 style="font-size:0.95rem; font-weight:700; color:var(--primary); margin:0.75rem 0 0.5rem 0;">
        ${isTe ? '3. సైట్ సర్వీసులు & టెస్టింగ్ (Site Services & Testing)' : '3. Site Services, Transport & Yield Testing'}
      </h4>
      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'రిగ్ రవాణా ఛార్జీ (Rig Mobilization ₹):' : 'Rig Mobilization & Transport (₹):'}</label>
          <input type="number" id="bw-mob" class="form-control" value="3000">
        </div>

        <div class="form-group">
          <label>${isTe ? 'ఎయిర్ ఫ్లషింగ్ & వాటర్ టెస్ట్ (Air Flushing ₹):' : 'Air Compressor Flushing (₹):'}</label>
          <input type="number" id="bw-flush" class="form-control" value="2500">
        </div>

        <div class="form-group">
          <label>${isTe ? 'జియాలజిస్ట్ పాయింట్ సర్వే (Geologist Survey ₹):' : 'Hydrogeologist Survey Point (₹):'}</label>
          <input type="number" id="bw-geo" class="form-control" value="2500">
        </div>
      </div>

      <!-- Section 4: Motor & Electrification (Optional) -->
      <h4 style="font-size:0.95rem; font-weight:700; color:var(--primary); margin:0.75rem 0 0.5rem 0;">
        ${isTe ? '4. సబ్మెర్సిబుల్ మోటార్ & డెలివరీ పైపులు (Pump & Electrification)' : '4. Submersible Pump, Column Pipes & Cable'}
      </h4>
      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మోటార్ పవర్ (Submersible Motor HP):' : 'Submersible Motor HP:'}</label>
          <select id="bw-hp" class="select-control">
            <option value="1.5">1.5 HP (~250-350 Ft depth)</option>
            <option value="2" selected>2.0 HP (~350-450 Ft depth)</option>
            <option value="3">3.0 HP (~450-600 Ft depth)</option>
            <option value="5">5.0 HP (~600-800 Ft depth)</option>
            <option value="0">${isTe ? 'మోటార్ అవసరం లేదు (Drilling Only)' : 'None (Drilling Only)'}</option>
          </select>
        </div>

        <div class="form-group">
          <label>${isTe ? 'మోటార్, కేబుల్ & స్టార్టర్ ప్యానెల్ (₹):' : 'Pump, Cable & Starter Box (₹):'}</label>
          <input type="number" id="bw-pump-cost" class="form-control" value="32000">
        </div>

        <div class="form-group">
          <label>${isTe ? 'UPVC కాలమ్ డెలివరీ పైపులు (₹/Foot):' : 'UPVC Column Delivery Pipes (₹/Ft):'}</label>
          <input type="number" id="bw-pipe-rate" class="form-control" value="85">
          <span style="font-size:0.72rem; color:var(--text-muted);">${isTe ? 'బోరు లోతుకు తగ్గట్టు పైపుల సంఖ్య' : 'Running length inside borewell'}</span>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-bw">
        <span>⚡</span> ${isTe ? 'మొత్తం బోర్‌వెల్ ప్రాజెక్ట్ ఖర్చు లెక్కించు' : 'Calculate Itemized Borewell Quotation'}
      </button>

      <div class="output-card" id="bw-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label" id="bw-hero-lbl">${isTe ? 'మొత్తం బోర్‌వెల్ ప్రాజెక్ట్ అంచనా బడ్జెట్' : 'Total Estimated Borewell Project Cost'}</span>
          <span class="output-hero-val" id="bw-tot">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '⛏️ బోరు తవ్వకం ఛార్జీలు' : 'Drilling Charges'}</span><span class="breakdown-val" id="bw-dc">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '🛡️ కేసింగ్ పైపులు & క్యాప్' : 'Casing Pipes & Cap'}</span><span class="breakdown-val" id="bw-cc">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '🚚 సైట్ సర్వీసులు & ఫ్లషింగ్' : 'Transport & Flushing'}</span><span class="breakdown-val" id="bw-oc">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '⚡ మోటార్, కేబుల్ & కాలమ్ పైపులు' : 'Pump, Cable & Pipes'}</span><span class="breakdown-val" id="bw-mc">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '📏 సగటు అడుగు ఖర్చు' : 'Avg Cost Per Foot'}</span><span class="breakdown-val" id="bw-per-ft">₹0/ft</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '💡 రికమండ్ చేసిన మోటార్' : 'Recommended Pump'}</span><span class="breakdown-val" id="bw-hp-rec">2.0 HP</span></div>
        </div>

        <div style="background:var(--primary-light); border-left:4px solid var(--primary); padding:0.75rem 1rem; border-radius:var(--radius-md); font-size:0.83rem; line-height:1.45; margin-top:0.75rem;">
          <strong>${isTe ? 'ℹ️ హైదరాబాద్ బోర్‌వెల్ నిపుణుల సలహా:' : 'ℹ️ Professional Driller Advice (Hyderabad/Telangana):'}</strong><br>
          ${isTe ? 
            '1. పక్క ప్లాట్ కంటే మీ ప్లాట్ లోతు వేరే ఉండవచ్చు - దక్కన్ గ్రానైట్ రాయి మరియు నీటి ఊట లోతు ఆధారపడి ఉంటుంది.<br>2. మోసపోకుండా ఉండటానికి డ్రిల్లింగ్ రాడ్‌ల సంఖ్యను లెక్కించండి (1 రాడ్ = 20 అడుగులు). 20 రాడ్‌లు దిగితే 400 అడుగులు.<br>3. కేసింగ్ పైపు గట్టి రాయి (Solid Rock) తగిలేంత వరకు తప్పక వేయాలి.' :
            '1. Two adjacent plots in Hyderabad can differ by ₹20,000–₹40,000 depending on when hard granite rock starts.<br>2. To verify actual depth, count the drill rods going into the ground (each standard rod = 20 feet). 20 rods = 400 feet.<br>3. Ensure casing pipe is embedded firmly into the solid bedrock to prevent upper mud collapse.'
          }
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="bw-copy">📋 ${isTe ? 'కొటేషన్ కాపీ చేయి' : 'Copy Quotation'}</button>
          <button class="btn-share" id="bw-share">💬 ${isTe ? 'వాట్సాప్ కొటేషన్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  // Presets listener
  document.getElementById('bw-preset').addEventListener('change', (e) => {
    const val = e.target.value;
    if (val === 'res_villa') {
      document.getElementById('bw-d').value = '380';
      document.getElementById('bw-r').value = '95';
      document.getElementById('bw-cd').value = '60';
      document.getElementById('bw-cr').value = '280';
      document.getElementById('bw-hp').value = '2';
      document.getElementById('bw-pump-cost').value = '32000';
      document.getElementById('bw-mob').value = '3000';
    } else if (val === 'apt_comm') {
      document.getElementById('bw-d').value = '650';
      document.getElementById('bw-r').value = '120';
      document.getElementById('bw-cd').value = '80';
      document.getElementById('bw-cr').value = '320';
      document.getElementById('bw-hp').value = '5';
      document.getElementById('bw-pump-cost').value = '55000';
      document.getElementById('bw-mob').value = '5000';
    } else if (val === 'agri_farm') {
      document.getElementById('bw-d').value = '320';
      document.getElementById('bw-r').value = '85';
      document.getElementById('bw-cd').value = '40';
      document.getElementById('bw-cr').value = '240';
      document.getElementById('bw-hp').value = '5';
      document.getElementById('bw-pump-cost').value = '38000';
      document.getElementById('bw-mob').value = '2500';
    } else if (val === 'robo_rig') {
      document.getElementById('bw-d').value = '400';
      document.getElementById('bw-r').value = '130';
      document.getElementById('bw-cd').value = '60';
      document.getElementById('bw-cr').value = '300';
      document.getElementById('bw-hp').value = '2';
      document.getElementById('bw-pump-cost').value = '34000';
      document.getElementById('bw-mob').value = '6000';
    }
  });

  // Casing pipe type listener
  document.getElementById('bw-casing-type').addEventListener('change', (e) => {
    const t = e.target.value;
    if (t === 'pvc_heavy') document.getElementById('bw-cr').value = '280';
    else if (t === 'pvc_med') document.getElementById('bw-cr').value = '220';
    else if (t === 'ms_steel') document.getElementById('bw-cr').value = '520';
  });

  document.getElementById('btn-run-bw').addEventListener('click', () => {
    const depth = parseFloat(document.getElementById('bw-d').value) || 0;
    const rate = parseFloat(document.getElementById('bw-r').value) || 0;
    const casingDepth = parseFloat(document.getElementById('bw-cd').value) || 0;
    const casingRate = parseFloat(document.getElementById('bw-cr').value) || 0;
    const mob = parseFloat(document.getElementById('bw-mob').value) || 0;
    const flush = parseFloat(document.getElementById('bw-flush').value) || 0;
    const geo = parseFloat(document.getElementById('bw-geo').value) || 0;
    const hp = parseFloat(document.getElementById('bw-hp').value) || 0;
    const pumpCost = parseFloat(document.getElementById('bw-pump-cost').value) || 0;
    const columnPipeRate = parseFloat(document.getElementById('bw-pipe-rate').value) || 0;

    // Drilling cost with Deccan granite deep depth progression
    let drillCost = 0;
    if (depth <= 300) {
      drillCost = depth * rate;
    } else {
      drillCost = (300 * rate) + ((depth - 300) * (rate + 20));
    }

    // Casing cost + casing cap (₹600) + installation collar (₹800)
    const casingCost = (casingDepth * casingRate) + (casingDepth > 0 ? 1400 : 0);

    // Site operations
    const operationsCost = mob + flush + geo;

    // Motor & column pipes (column pipe length usually placed 30-40ft above bottom)
    let motorAndPipes = 0;
    if (hp > 0) {
      const columnPipeLen = Math.max(0, depth - 40);
      const columnPipeCost = columnPipeLen * columnPipeRate;
      motorAndPipes = pumpCost + columnPipeCost;
    }

    const totalProjectCost = drillCost + casingCost + operationsCost + motorAndPipes;
    const avgPerFoot = depth > 0 ? Math.round(totalProjectCost / depth) : 0;

    // Recommended HP
    let recHp = '1.5 HP';
    if (depth > 600) recHp = '5.0 HP (High Stage)';
    else if (depth > 450) recHp = '3.0 HP (Multi-Stage)';
    else if (depth > 300) recHp = '2.0 HP (Standard)';

    document.getElementById('bw-tot').textContent = formatCurrency(totalProjectCost);
    document.getElementById('bw-dc').textContent = formatCurrency(drillCost);
    document.getElementById('bw-cc').textContent = formatCurrency(casingCost);
    document.getElementById('bw-oc').textContent = formatCurrency(operationsCost);
    document.getElementById('bw-mc').textContent = formatCurrency(motorAndPipes);
    document.getElementById('bw-per-ft').textContent = `₹${avgPerFoot.toLocaleString('en-IN')} / Foot`;
    document.getElementById('bw-hp-rec').textContent = recHp;
    document.getElementById('bw-output').style.display = 'flex';

    saveHistory(`Borewell: ${depth} Ft (${recHp})`, `Total: ${formatCurrency(totalProjectCost)} (₹${avgPerFoot}/ft)`);

    const quotation = `🕳️ BOREWELL PROJECT QUOTATION (Hyderabad / Telangana):\n` +
      `Total Depth: ${depth} Feet\n` +
      `Casing Depth: ${casingDepth} Feet\n` +
      `--------------------------------\n` +
      `1. Drilling Cost: ${formatCurrency(drillCost)}\n` +
      `2. Casing Pipes & Cap: ${formatCurrency(casingCost)}\n` +
      `3. Rig Transport, Flush & Geologist: ${formatCurrency(operationsCost)}\n` +
      `4. Motor Pump, Cable & Column Pipes: ${formatCurrency(motorAndPipes)}\n` +
      `--------------------------------\n` +
      `💰 TOTAL ESTIMATED BUDGET: ${formatCurrency(totalProjectCost)}\n` +
      `📏 Average Cost: ₹${avgPerFoot}/foot\n` +
      `⚡ Recommended Motor: ${recHp}`;

    document.getElementById('bw-copy').onclick = () => copyText(quotation);
    document.getElementById('bw-share').onclick = () => shareWhatsApp(quotation);
  });
}

// BOUNDARY WALL & WIRE FENCING
function renderFencingTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🚧 సరిహద్దు గోడ & ముళ్లకంచె ఖర్చు (Boundary Wall & Fencing)' : '🚧 Boundary Wall & Wire Fencing Cost'}</h3>
        <p>${isTe ? 'ప్లాట్ చుట్టుకొలత ఆధారంగా ఇటుకల కాంపౌండ్ వాల్ లేదా ముళ్లకంచె ఖర్చు లెక్కించండి.' : 'Calculate brick/block count for boundary wall or running feet barbed wire fencing.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label>Perimeter (Running Feet):</label><input type="number" id="fc-p" class="form-control" value="200"></div>
        <div class="form-group"><label>Fencing Type:</label><select id="fc-t" class="select-control"><option value="wall">Brick Compound Wall (5 ft high)</option><option value="wire">Barbed Wire Fencing (5 rows + stone poles)</option></select></div>
        <div class="form-group"><label>Rate (₹ / Running Foot):</label><input type="number" id="fc-r" class="form-control" value="850"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-fc"><span>⚡</span> Calculate Fencing Budget</button>
      <div class="output-card" id="fc-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Total Boundary Cost</span><span class="output-hero-val" id="fc-tot">₹0</span></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="fc-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="fc-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-fc').addEventListener('click', () => {
    const p = parseFloat(document.getElementById('fc-p').value) || 0;
    const r = parseFloat(document.getElementById('fc-r').value) || 0;
    const totalCost = p * r;
    document.getElementById('fc-tot').textContent = formatCurrency(totalCost);
    document.getElementById('fc-output').style.display = 'flex';
    saveHistory(`Fencing: ${p} ft`, formatCurrency(totalCost));

    const summary = `🚧 AgroCalc - Boundary Wall & Fencing Budget:\n` +
      `-----------------------------------\n` +
      `Perimeter: ${p.toLocaleString()} Running Feet\n` +
      `Rate: ₹${r.toLocaleString()} / Running Foot\n` +
      `👉 Total Boundary Cost: ${formatCurrency(totalCost)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('fc-copy').onclick = () => copyText(summary);
    document.getElementById('fc-share').onclick = () => shareWhatsApp(summary);
  });
}

// WATER BILL
function renderWaterBillTool(container, isTe) {
  const wbCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.waterSlabs) || { domesticFlatInr: 350, commercialFlatInr: 1200, meteredMinInr: 150, meteredRatePerKlInr: 15 };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '💧 మున్సిపల్ నీళ్ల బిల్లు (Water Bill)' : '💧 Municipal Water Bill Calculator'}</h3>
        <p>${isTe ? 'నల్లా కనెక్షన్ నెలవారీ ఛార్జీలు లేదా మీటర్ వినియోగ బిల్లు.' : 'Calculate domestic flat tariff or metered consumption water bill.'}</p>
      </div>

      <div class="form-grid-2">
        <div class="form-group"><label>Connection Type:</label><select id="wb-t" class="select-control"><option value="flat">Domestic Flat Rate (₹350/mo)</option><option value="meter">Metered (KL / Kilo Liters)</option><option value="comm">Commercial Connection (₹1200/mo)</option></select></div>
        <div class="form-group"><label>Consumed (KL - if metered):</label><input type="number" id="wb-u" class="form-control" value="20"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-wb"><span>⚡</span> Calculate Water Bill</button>
      <div class="output-card" id="wb-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Total Water Bill</span><span class="output-hero-val" id="wb-tot">₹0</span></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="wb-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="wb-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-wb').addEventListener('click', () => {
    const t = document.getElementById('wb-t').value;
    const u = parseFloat(document.getElementById('wb-u').value) || 0;
    let bill = wbCfg.domesticFlatInr;
    if (t === 'comm') bill = wbCfg.commercialFlatInr;
    else if (t === 'meter') bill = Math.max(wbCfg.meteredMinInr, u * wbCfg.meteredRatePerKlInr);

    document.getElementById('wb-tot').textContent = formatCurrency(bill);
    document.getElementById('wb-output').style.display = 'flex';
    saveHistory(`Water Bill (${t})`, formatCurrency(bill));

    const summary = `💧 AgroCalc - Municipal Water Bill:\n` +
      `-----------------------------------\n` +
      `Connection Type: ${t === 'flat' ? 'Domestic Flat' : t === 'comm' ? 'Commercial' : 'Metered Consumption'}\n` +
      `Consumption Units: ${u} KL\n` +
      `👉 Total Monthly Water Bill: ${formatCurrency(bill)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('wb-copy').onclick = () => copyText(summary);
    document.getElementById('wb-share').onclick = () => shareWhatsApp(summary);
  });
}

// GROCERY MARKET BILL
// GROCERY & MARKET PRICE (KG / GRAMS)
function renderGroceryTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <h3 style="margin:0;">${isTe ? '🌾 కూరగాయలు & కిరాణా ధరల లెక్కింపు (కిలోలు / గ్రాములు)' : '🌾 Grocery & Market Price (Kg / Grams)'}</h3>
          <span class="tool-tag-pill badge-warn" style="padding:4px 10px; border-radius:999px; font-size:0.75rem; font-weight:700;">Village & Daily</span>
        </div>
        <p>${isTe ? 'గ్రాముల వారీగా ఖచ్చితమైన కూరగాయల ధరలు (50గ్రా, 100గ్రా, పావు కిలో, అర కిలో) లేదా బడ్జెట్‌కు ఎంత బరువు వస్తుందో లెక్కించండి.' : 'Calculate exact vegetable and grocery prices for grams (50g, 100g, 250g paavu, 500g half kg) or budget to weight.'}</p>
      </div>

      <div class="form-group" style="margin-top:1rem;">
        <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'లెక్కింపు విధానం (CALCULATION MODE):' : 'CALCULATION MODE'}</label>
        <select id="gr-mode" class="select-control">
          <option value="weight" selected>Weight to Price (I want X grams)</option>
          <option value="budget">Budget to Weight (I have ₹ X budget)</option>
        </select>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? '1 కిలో ధర (PRICE PER 1 KILOGRAM ₹):' : 'PRICE PER 1 KILOGRAM (₹)'}</label>
          <input type="number" id="gr-rate-kg" class="form-control" value="80">
          <div class="preset-row" style="margin-top:6px;">
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-rate-kg').value='40'; document.getElementById('gr-rate-kg').dispatchEvent(new Event('input'));">₹40/kg</button>
            <button type="button" class="preset-pill active" onclick="document.getElementById('gr-rate-kg').value='80'; document.getElementById('gr-rate-kg').dispatchEvent(new Event('input'));">₹80/kg</button>
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-rate-kg').value='120'; document.getElementById('gr-rate-kg').dispatchEvent(new Event('input'));">₹120/kg</button>
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-rate-kg').value='200'; document.getElementById('gr-rate-kg').dispatchEvent(new Event('input'));">₹200/kg</button>
          </div>
        </div>

        <div class="form-group" id="gr-sec-weight">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'కొనవలసిన బరువు (WEIGHT TO BUY GRAMS):' : 'WEIGHT TO BUY (GRAMS)'}</label>
          <input type="number" id="gr-buy-g" class="form-control" value="250">
          <div class="preset-row" style="margin-top:6px;">
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-buy-g').value='100'; document.getElementById('gr-buy-g').dispatchEvent(new Event('input'));">100g</button>
            <button type="button" class="preset-pill active" onclick="document.getElementById('gr-buy-g').value='250'; document.getElementById('gr-buy-g').dispatchEvent(new Event('input'));">250g (Paavu)</button>
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-buy-g').value='500'; document.getElementById('gr-buy-g').dispatchEvent(new Event('input'));">500g (Half kg)</button>
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-buy-g').value='1000'; document.getElementById('gr-buy-g').dispatchEvent(new Event('input'));">1 kg</button>
          </div>
        </div>

        <div class="form-group" id="gr-sec-budget" style="display:none;">
          <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'బడ్జెట్ మొత్తం (BUDGET AMOUNT ₹):' : 'BUDGET AMOUNT (₹)'}</label>
          <input type="number" id="gr-budget-in" class="form-control" value="50">
          <div class="preset-row" style="margin-top:6px;">
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-budget-in').value='20'; document.getElementById('gr-budget-in').dispatchEvent(new Event('input'));">₹20</button>
            <button type="button" class="preset-pill active" onclick="document.getElementById('gr-budget-in').value='50'; document.getElementById('gr-budget-in').dispatchEvent(new Event('input'));">₹50</button>
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-budget-in').value='100'; document.getElementById('gr-budget-in').dispatchEvent(new Event('input'));">₹100</button>
            <button type="button" class="preset-pill" onclick="document.getElementById('gr-budget-in').value='200'; document.getElementById('gr-budget-in').dispatchEvent(new Event('input'));">₹200</button>
          </div>
        </div>
      </div>

      <div id="gr-output" style="margin-top:1.25rem;"></div>
    </div>
  `;

  function update() {
    const mode = document.getElementById('gr-mode').value;
    const rateKg = parseFloat(document.getElementById('gr-rate-kg').value) || 0;
    const outCard = document.getElementById('gr-output');
    if (!outCard) return;

    // Quick common weights price lookup
    const p50g = Math.round((rateKg * 0.05) * 100) / 100;
    const p100g = Math.round((rateKg * 0.10) * 100) / 100;
    const p250g = Math.round((rateKg * 0.25) * 100) / 100;
    const p500g = Math.round((rateKg * 0.50) * 100) / 100;
    const p750g = Math.round((rateKg * 0.75) * 100) / 100;

    let heroMain = '';
    let heroSub = '';
    let selectedRowLabel = '';
    let selectedRowVal = '';
    let totalRowLabel = '';
    let totalRowVal = '';
    let summaryText = '';

    if (mode === 'weight') {
      const buyG = parseFloat(document.getElementById('gr-buy-g').value) || 0;
      const buyKg = buyG / 1000;
      const totalPrice = Math.round((buyKg * rateKg) * 100) / 100;

      heroMain = `₹ ${Number(totalPrice).toLocaleString('en-IN')}`;
      heroSub = `${buyG} grams at ₹ ${rateKg}/kg`;
      selectedRowLabel = 'Selected Weight';
      selectedRowVal = `${buyG} g (${buyKg.toFixed(3)} kg)`;
      totalRowLabel = 'Total Price to Pay';
      totalRowVal = `₹ ${Number(totalPrice).toLocaleString('en-IN')}`;

      summaryText = `🌾 AgroCalc - Grocery & Market Price:\n` +
        `-----------------------------------\n` +
        `Rate per 1 kg: ₹ ${rateKg}\n` +
        `Selected Weight: ${buyG} g (${buyKg.toFixed(3)} kg)\n` +
        `👉 Total Price to Pay: ₹ ${Number(totalPrice).toLocaleString('en-IN')}\n` +
        `Quick Rates: 100g = ₹${p100g} | 250g = ₹${p250g} | 500g = ₹${p500g}\n` +
        `-----------------------------------\n` +
        `📲 Calculated on AgroCalc`;
    } else {
      const budget = parseFloat(document.getElementById('gr-budget-in').value) || 0;
      const weightKg = rateKg > 0 ? budget / rateKg : 0;
      const weightG = Math.round(weightKg * 1000);

      heroMain = `${weightG >= 1000 ? `${(weightG / 1000).toFixed(2)} kg` : `${weightG} grams`}`;
      heroSub = `₹ ${budget} budget at ₹ ${rateKg}/kg`;
      selectedRowLabel = 'Budget Amount';
      selectedRowVal = `₹ ${budget.toLocaleString('en-IN')}`;
      totalRowLabel = 'Total Weight You Get';
      totalRowVal = `${weightG} g (${weightKg.toFixed(3)} kg)`;

      summaryText = `🌾 AgroCalc - Grocery & Market Budget to Weight:\n` +
        `-----------------------------------\n` +
        `Rate per 1 kg: ₹ ${rateKg}\n` +
        `Budget Amount: ₹ ${budget}\n` +
        `👉 Weight You Get: ${weightG} g (${weightKg.toFixed(3)} kg)\n` +
        `-----------------------------------\n` +
        `📲 Calculated on AgroCalc`;
    }

    outCard.innerHTML = `
      <div class="res-hero-box">
        <div class="res-hero-main">${heroMain}</div>
        <div class="res-hero-sub">${heroSub}</div>
      </div>

      <div class="breakdown-table-card">
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Rate per 1 kg</span>
          <span class="breakdown-row-val">₹ ${rateKg.toLocaleString('en-IN')}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${selectedRowLabel}</span>
          <span class="breakdown-row-val">${selectedRowVal}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">50 grams</span>
          <span class="breakdown-row-val">₹ ${p50g}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">100 grams</span>
          <span class="breakdown-row-val">₹ ${p100g}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">250 grams (Paavu)</span>
          <span class="breakdown-row-val">₹ ${p250g}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">500 grams (Half kg)</span>
          <span class="breakdown-row-val">₹ ${p500g}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">750 grams (Muppaavu)</span>
          <span class="breakdown-row-val">₹ ${p750g}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">${totalRowLabel}</span>
          <span class="breakdown-row-val" style="color:#10b981; font-weight:800; font-size:1.05rem;">${totalRowVal}</span>
        </div>
      </div>

      <div class="tool-action-trio">
        <button class="btn-action-save" id="gr-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
        <button class="btn-action-copy" id="gr-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
        <button class="btn-action-whatsapp" id="gr-btn-whatsapp">💬 WhatsApp</button>
      </div>
    `;

    document.getElementById('gr-btn-save').onclick = () => saveHistory(`Grocery: ₹${rateKg}/kg`, `${heroMain} (${heroSub})`);
    document.getElementById('gr-btn-copy').onclick = () => copyText(summaryText);
    document.getElementById('gr-btn-whatsapp').onclick = () => shareWhatsApp(summaryText);
  }

  // Handle Mode Toggle
  const modeSelect = document.getElementById('gr-mode');
  modeSelect.addEventListener('change', () => {
    const isW = modeSelect.value === 'weight';
    document.getElementById('gr-sec-weight').style.display = isW ? 'block' : 'none';
    document.getElementById('gr-sec-budget').style.display = isW ? 'none' : 'block';
    update();
  });

  // Attach live input listeners
  const allInputs = container.querySelectorAll('input, select');
  allInputs.forEach(el => {
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });

  update();
}

// 9. DEDICATED BANK FIXED DEPOSIT (FD) CALCULATOR
function renderFdTool(container, isTe) {
  const bankCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.fdRdDefaults) || { fdGeneralPct: 7.0, fdSeniorBonusPct: 0.5 };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🏛️ బ్యాంక్ ఫిక్స్‌డ్ డిపాజిట్ (FD) లెక్కింపు' : '🏛️ Bank Fixed Deposit (FD) Calculator'}</h3>
        <p>${isTe ? 'ఫిక్స్‌డ్ డిపాజిట్ మొత్తం, త్రైమాసిక చక్రవడ్డీ రాబడి, సీనియర్ సిటిజన్ అదనపు వడ్డీ మరియు నెలవారీ వడ్డీ చెల్లింపు.' : 'Calculate Fixed Deposit maturity with quarterly compounding returns, senior citizen rates (+0.5%), and monthly payout options.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'డిపాజిట్ మొత్తం (Principal ₹):' : 'Deposit Principal (₹):'}</label>
          <input type="number" id="fd-p" class="form-control" value="100000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fd-p', '25000', this)">₹25k</button>
            <button type="button" class="preset-pill" onclick="setPreset('fd-p', '50000', this)">₹50k</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fd-p', '100000', this)">₹1 Lakh</button>
            <button type="button" class="preset-pill" onclick="setPreset('fd-p', '500000', this)">₹5 Lakh</button>
            <button type="button" class="preset-pill" onclick="setPreset('fd-p', '1000000', this)">₹10 Lakh</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'వడ్డీ రేటు (% p.a. - Custom Edit):' : 'Annual Interest Rate (% - Editable):'}</label>
          <input type="number" step="0.05" id="fd-r" class="form-control" value="7.25">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fd-r', '6.80', this)">6.8% (SBI)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fd-r', '7.10', this)">7.1% (PO)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fd-r', '7.25', this)">7.25%</button>
            <button type="button" class="preset-pill" onclick="setPreset('fd-r', '7.75', this)">7.75%</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కాలపరిమితి (Tenure - Years):' : 'Tenure (Years):'}</label>
          <input type="number" step="0.5" id="fd-y" class="form-control" value="3">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fd-y', '1', this)">1 Yr</button>
            <button type="button" class="preset-pill" onclick="setPreset('fd-y', '2', this)">2 Yrs</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fd-y', '3', this)">3 Yrs</button>
            <button type="button" class="preset-pill" onclick="setPreset('fd-y', '5', this)">5 Yrs</button>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'ఖాతాదారుని వర్గం (Citizen Category):' : 'Customer Category:'}</label>
          <select id="fd-cit" class="select-control">
            <option value="gen" selected>${isTe ? 'జనరల్ సిటిజన్ (సాధారణ రేటు)' : 'General Citizen (Standard Rate)'}</option>
            <option value="sr">${isTe ? 'సీనియర్ సిటిజన్ (+0.50% అదనపు వడ్డీ)' : 'Senior Citizen (+0.50% Extra Rate)'}</option>
          </select>
        </div>
        <div class="form-group">
          <label>${isTe ? 'వడ్డీ చెల్లింపు విధానం (Payout Option):' : 'Compounding / Payout Option:'}</label>
          <select id="fd-pay" class="select-control">
            <option value="cum" selected>${isTe ? 'క్యుములేటివ్ (మెచ్యూరిటీ వద్ద త్రైమాసిక చక్రవడ్డీ)' : 'Cumulative (Quarterly Compounding at Maturity)'}</option>
            <option value="mo">${isTe ? 'నెలవారీ వడ్డీ ఖాతాలో జమ (Monthly Payout)' : 'Non-Cumulative (Monthly Interest Payout)'}</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-fd"><span>⚡</span> ${isTe ? 'FD రాబడి లెక్కించు' : 'Calculate FD Returns'}</button>

      <div class="output-card" id="fd-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం మెచ్యూరిటీ విలువ (Maturity Amount)' : 'Final Maturity Value'}</span>
          <span class="output-hero-val" id="fd-tot">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Principal Invested</span><span class="breakdown-val" id="fd-prin">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Total Interest Earned</span><span class="breakdown-val" id="fd-int">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Applied Interest Rate</span><span class="breakdown-val" id="fd-rate-disp">0%</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Monthly Interest Payout</span><span class="breakdown-val" id="fd-mo-pay">--</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Effective Annual Yield</span><span class="breakdown-val" id="fd-yield">0%</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="fd-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="fd-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-fd').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('fd-p').value) || 0;
    let ratePct = parseFloat(document.getElementById('fd-r').value) || 0;
    const t = parseFloat(document.getElementById('fd-y').value) || 0;
    const cit = document.getElementById('fd-cit').value;
    const pay = document.getElementById('fd-pay').value;

    if (cit === 'sr') ratePct += 0.5;
    const r = ratePct / 100;

    let maturity = 0;
    let intEarned = 0;
    let monthlyPayout = 0;

    if (pay === 'cum') {
      // Quarterly compounding: A = P * (1 + r/4)^(4*t)
      maturity = P * Math.pow(1 + (r / 4), 4 * t);
      intEarned = maturity - P;
      monthlyPayout = (P * r) / 12;
    } else {
      // Non-cumulative simple monthly payout
      monthlyPayout = (P * r) / 12;
      intEarned = monthlyPayout * 12 * t;
      maturity = P;
    }

    const effYield = t > 0 ? ((intEarned / P) / t) * 100 : 0;

    document.getElementById('fd-tot').textContent = formatCurrency(maturity);
    document.getElementById('fd-prin').textContent = formatCurrency(P);
    document.getElementById('fd-int').textContent = `+${formatCurrency(intEarned)}`;
    document.getElementById('fd-rate-disp').textContent = `${ratePct.toFixed(2)}% p.a.${cit === 'sr' ? ' (Sr. Citizen)' : ''}`;
    document.getElementById('fd-mo-pay').textContent = `${formatCurrency(monthlyPayout)} / mo`;
    document.getElementById('fd-yield').textContent = `${effYield.toFixed(2)}% p.a.`;
    document.getElementById('fd-output').style.display = 'flex';

    saveHistory(`Bank FD: ${formatCurrency(P)} (${t}y @ ${ratePct}%)`, formatCurrency(maturity));

    const summary = `🏛️ AgroCalc - Bank Fixed Deposit (FD) Report:\n` +
      `-----------------------------------\n` +
      `Principal Deposit: ${formatCurrency(P)}\n` +
      `Interest Rate: ${ratePct.toFixed(2)}% p.a. (${cit === 'sr' ? 'Senior Citizen +0.5%' : 'General'})\n` +
      `Tenure: ${t} Years\n` +
      `Option: ${pay === 'cum' ? 'Quarterly Compounded' : 'Monthly Payout'}\n` +
      `Total Interest Accrued: +${formatCurrency(intEarned)}\n` +
      `👉 Final Maturity Value: ${formatCurrency(maturity)}\n` +
      `Monthly Interest Credit: ${formatCurrency(monthlyPayout)} / month\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('fd-copy').onclick = () => copyText(summary);
    document.getElementById('fd-share').onclick = () => shareWhatsApp(summary);
  });
}

// 10. DEDICATED BANK RECURRING DEPOSIT (RD) CALCULATOR
function renderBankRdTool(container, isTe) {
  const bankCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.fdRdDefaults) || { rdGeneralPct: 7.0, rdSeniorBonusPct: 0.5 };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🏦 బ్యాంక్ రికరింగ్ డిపాజిట్ (RD) లెక్కింపు' : '🏦 Bank Recurring Deposit (RD) Calculator'}</h3>
        <p>${isTe ? 'నెలవారీ క్రమబద్ధ పొదుపుతో త్రైమాసిక చక్రవడ్డీతో బ్యాంక్ ఆర్డీ మెచ్యూరిటీ సంపద.' : 'Calculate Bank Recurring Deposit maturity wealth with monthly installments and quarterly compounding.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'నెలవారీ డిపాజిట్ (Monthly ₹):' : 'Monthly Deposit (₹):'}</label>
          <input type="number" id="brd-m" class="form-control" value="5000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('brd-m', '1000', this)">₹1k</button>
            <button type="button" class="preset-pill" onclick="setPreset('brd-m', '2000', this)">₹2k</button>
            <button type="button" class="preset-pill active" onclick="setPreset('brd-m', '5000', this)">₹5k</button>
            <button type="button" class="preset-pill" onclick="setPreset('brd-m', '10000', this)">₹10k</button>
            <button type="button" class="preset-pill" onclick="setPreset('brd-m', '25000', this)">₹25k</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'వడ్డీ రేటు (% p.a. - Custom Edit):' : 'Annual Interest Rate (% - Editable):'}</label>
          <input type="number" step="0.1" id="brd-r" class="form-control" value="7.0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('brd-r', '6.5', this)">6.5%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('brd-r', '7.0', this)">7.0%</button>
            <button type="button" class="preset-pill" onclick="setPreset('brd-r', '7.25', this)">7.25%</button>
            <button type="button" class="preset-pill" onclick="setPreset('brd-r', '7.5', this)">7.5%</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కాలపరిమితి (నెలలు - Months):' : 'Tenure (Months):'}</label>
          <select id="brd-n" class="select-control">
            <option value="6">6 Months</option>
            <option value="12" selected>12 Months (1 Year)</option>
            <option value="24">24 Months (2 Years)</option>
            <option value="36">36 Months (3 Years)</option>
            <option value="60">60 Months (5 Years)</option>
            <option value="120">120 Months (10 Years)</option>
          </select>
        </div>
      </div>

      <div class="form-group">
        <label>${isTe ? 'ఖాతాదారుని వర్గం:' : 'Citizen Category:'}</label>
        <select id="brd-cit" class="select-control">
          <option value="gen" selected>${isTe ? 'సాధారణ పౌరుడు (General Citizen)' : 'General Citizen'}</option>
          <option value="sr">${isTe ? 'సీనియర్ సిటిజన్ (+0.50% అదనపు వడ్డీ)' : 'Senior Citizen (+0.50% Extra Rate)'}</option>
        </select>
      </div>

      <button class="btn-calc-large" id="btn-run-brd"><span>⚡</span> ${isTe ? 'RD మెచ్యూరిటీ లెక్కించు' : 'Calculate RD Maturity'}</button>

      <div class="output-card" id="brd-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం మెచ్యూరిటీ రాబడి (RD Maturity Value)' : 'Final RD Maturity Value'}</span>
          <span class="output-hero-val" id="brd-tot">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Total Monthly Invested</span><span class="breakdown-val" id="brd-inv">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Interest Earned</span><span class="breakdown-val" id="brd-int">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Applicable Rate</span><span class="breakdown-val" id="brd-rate">0%</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Duration</span><span class="breakdown-val" id="brd-dur">--</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="brd-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="brd-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-brd').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('brd-m').value) || 0;
    let ratePct = parseFloat(document.getElementById('brd-r').value) || 0;
    const months = parseInt(document.getElementById('brd-n').value) || 12;
    const cit = document.getElementById('brd-cit').value;

    if (cit === 'sr') ratePct += 0.5;

    // Standard Indian Bank RD formula with quarterly compounding
    // Each month's deposit compounds for remaining quarters
    let maturity = 0;
    const r = ratePct / 100;
    for (let m = 1; m <= months; m++) {
      const remainingMonths = months - m + 1;
      const t = remainingMonths / 12;
      maturity += P * Math.pow(1 + (r / 4), 4 * t);
    }

    const totalInvested = P * months;
    const intEarned = maturity - totalInvested;

    document.getElementById('brd-tot').textContent = formatCurrency(maturity);
    document.getElementById('brd-inv').textContent = formatCurrency(totalInvested);
    document.getElementById('brd-int').textContent = `+${formatCurrency(intEarned)}`;
    document.getElementById('brd-rate').textContent = `${ratePct.toFixed(2)}% p.a.`;
    document.getElementById('brd-dur').textContent = `${months} Months (${(months/12).toFixed(1)} Yrs)`;
    document.getElementById('brd-output').style.display = 'flex';

    saveHistory(`Bank RD: ${formatCurrency(P)}/mo (${months}m)`, formatCurrency(maturity));

    const summary = `🏦 AgroCalc - Bank Recurring Deposit (RD) Report:\n` +
      `-----------------------------------\n` +
      `Monthly Deposit: ${formatCurrency(P)} / month\n` +
      `Tenure: ${months} Months (${(months/12).toFixed(1)} Years)\n` +
      `Interest Rate: ${ratePct.toFixed(2)}% p.a. (Quarterly Compounding)\n` +
      `Total Deposited: ${formatCurrency(totalInvested)}\n` +
      `Total Interest Earned: +${formatCurrency(intEarned)}\n` +
      `👉 Final Maturity Payoff: ${formatCurrency(maturity)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('brd-copy').onclick = () => copyText(summary);
    document.getElementById('brd-share').onclick = () => shareWhatsApp(summary);
  });
}



function renderStatsTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:6px;">
          <h3 style="margin:0;">${isTe ? '📊 సగటు, మధ్యగతం & గణాంకాలు' : '📊 Average, Median & Statistics'}</h3>
          <span class="tool-tag-pill" style="background:#ede9fe; color:#6d28d9; padding:4px 10px; border-radius:999px; font-size:0.75rem; font-weight:700;">Math & Science</span>
        </div>
        <p>${isTe ? 'సంఖ్యల సగటు (Mean), మధ్యగతం (Median), మొత్తం (Sum), కనిష్ట-గరిష్ట మరియు శ్రేణి లెక్కించండి.' : 'Calculate mean, median, mode, range, min, max, and sum from numbers.'}</p>
      </div>

      <div class="form-group" style="margin-top:1rem;">
        <label style="font-weight:700; font-size:0.82rem; letter-spacing:0.5px; color:var(--text-sub); text-transform:uppercase;">${isTe ? 'సంఖ్యలు (కామా లేదా స్పేస్‌తో వేరుచేయండి):' : 'NUMBERS (COMMA OR SPACE SEPARATED)'}</label>
        <input type="text" id="st-in" class="form-control" value="12, 15, 18, 22, 25, 28, 30" placeholder="12, 15, 18, 22, 25, 28, 30" style="font-size:1.05rem;">
        <div class="preset-row" style="margin-top:6px;">
          <button type="button" class="preset-pill" onclick="document.getElementById('st-in').value='10, 20, 30, 40, 50'; document.getElementById('st-in').dispatchEvent(new Event('input'));">10-50</button>
          <button type="button" class="preset-pill active" onclick="document.getElementById('st-in').value='12, 15, 18, 22, 25, 28, 30'; document.getElementById('st-in').dispatchEvent(new Event('input'));">Sample 7</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('st-in').value='85, 92, 78, 95, 88, 76, 90'; document.getElementById('st-in').dispatchEvent(new Event('input'));">Exam Marks</button>
          <button type="button" class="preset-pill" onclick="document.getElementById('st-in').value='1200, 1500, 1100, 1800, 1650'; document.getElementById('st-in').dispatchEvent(new Event('input'));">Monthly Rates</button>
        </div>
      </div>

      <div id="st-output" style="margin-top:1.25rem;"></div>
    </div>
  `;

  function update() {
    const raw = document.getElementById('st-in').value;
    const nums = raw.split(/[\s,;]+/).map(n => parseFloat(n)).filter(n => !isNaN(n)).sort((a,b)=>a-b);
    const outCard = document.getElementById('st-output');
    if (!outCard) return;

    if (!nums.length) {
      outCard.innerHTML = `<div style="text-align:center; padding:1.5rem; color:var(--text-sub); font-size:0.9rem;">Please enter numbers above to view statistical calculations.</div>`;
      return;
    }

    const n = nums.length;
    const sum = nums.reduce((a,b)=>a+b, 0);
    const mean = sum / n;
    const med = n % 2 !== 0 ? nums[Math.floor(n/2)] : (nums[n/2 - 1] + nums[n/2]) / 2;
    const minVal = nums[0];
    const maxVal = nums[n - 1];
    const range = maxVal - minVal;

    const summary = `📊 AgroCalc - Average, Median & Statistics Report:\n` +
      `-----------------------------------\n` +
      `Numbers Sample: ${raw}\n` +
      `Count of Numbers: ${n}\n` +
      `Sum Total: ${sum}\n` +
      `👉 Mean (Average): ${mean.toFixed(4)}\n` +
      `👉 Median: ${med.toFixed(2)}\n` +
      `Minimum: ${minVal} | Maximum: ${maxVal}\n` +
      `Range (Max - Min): ${range}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    outCard.innerHTML = `
      <div class="res-hero-box">
        <div class="res-hero-main">Mean: ${mean.toFixed(2)}</div>
        <div class="res-hero-sub">Median: ${med.toFixed(2)} | Sum: ${sum}</div>
      </div>

      <div class="breakdown-table-card">
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Count of Numbers</span>
          <span class="breakdown-row-val">${n}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Sum Total</span>
          <span class="breakdown-row-val">${sum}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Mean (Average)</span>
          <span class="breakdown-row-val">${mean.toFixed(4)}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Median</span>
          <span class="breakdown-row-val">${med.toFixed(2)}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Minimum Value</span>
          <span class="breakdown-row-val">${minVal}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Maximum Value</span>
          <span class="breakdown-row-val">${maxVal}</span>
        </div>
        <div class="breakdown-table-row">
          <span class="breakdown-row-label">Range (Max - Min)</span>
          <span class="breakdown-row-val">${range}</span>
        </div>
      </div>

      <div class="tool-action-trio">
        <button class="btn-action-save" id="st-btn-save">💾 ${isTe ? 'సేవ్ చేయండి' : 'Save Record'}</button>
        <button class="btn-action-copy" id="st-btn-copy">📋 ${isTe ? 'సారాంశం కాపీ' : 'Copy Summary'}</button>
        <button class="btn-action-whatsapp" id="st-btn-whatsapp">💬 WhatsApp</button>
      </div>
    `;

    document.getElementById('st-btn-save').onclick = () => saveHistory(`Stats (${n} items)`, `Mean: ${mean.toFixed(2)} | Median: ${med.toFixed(2)}`);
    document.getElementById('st-btn-copy').onclick = () => copyText(summary);
    document.getElementById('st-btn-whatsapp').onclick = () => shareWhatsApp(summary);
  }

  document.getElementById('st-in').addEventListener('input', update);
  update();
}

// GEOMETRY (2D & 3D)
function renderGeomTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '📐 2D వైశాల్యం & 3D ఘనపరిమాణం (Geometry)' : '📐 2D Area & 3D Volume Geometry'}</h3>
        <p>${isTe ? 'వృత్తం, త్రిభుజం, దీర్ఘచతురస్రం, స్థూపం, గోళం కొలతలు.' : 'Calculate Area, Perimeter, Volume, and Surface Area for standard geometric shapes.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group"><label>Shape:</label><select id="gm-shape" class="select-control"><option value="circle">Circle (Area & Circumference)</option><option value="cylinder">Cylinder (Volume & Surface Area)</option><option value="sphere">Sphere (Volume & Area)</option><option value="box">Box / Cuboid (Volume)</option></select></div>
        <div class="form-group"><label>Radius / Length (r / l):</label><input type="number" id="gm-r" class="form-control" value="5"></div>
        <div class="form-group"><label>Height (h - if 3D):</label><input type="number" id="gm-h" class="form-control" value="10"></div>
      </div>

      <button class="btn-calc-large" id="btn-run-gm"><span>⚡</span> Calculate Geometry</button>
      <div class="output-card" id="gm-output" style="display:none;">
        <div class="output-hero"><span class="output-hero-label">Primary Result</span><span class="output-hero-val" id="gm-res">0</span></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="gm-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="gm-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('btn-run-gm').addEventListener('click', () => {
    const s = document.getElementById('gm-shape').value;
    const r = parseFloat(document.getElementById('gm-r').value) || 0;
    const h = parseFloat(document.getElementById('gm-h').value) || 0;

    let res = '';
    if (s === 'circle') res = `Area = ${(Math.PI * r * r).toFixed(2)} | Circumference = ${(2 * Math.PI * r).toFixed(2)}`;
    else if (s === 'cylinder') res = `Volume = ${(Math.PI * r * r * h).toFixed(2)} | Surface = ${(2*Math.PI*r*(h+r)).toFixed(2)}`;
    else if (s === 'sphere') res = `Volume = ${((4/3) * Math.PI * Math.pow(r,3)).toFixed(2)} | Surface = ${(4*Math.PI*r*r).toFixed(2)}`;
    else res = `Volume = ${(r * h).toFixed(2)}`;

    document.getElementById('gm-res').textContent = res;
    document.getElementById('gm-output').style.display = 'flex';
    saveHistory(`Geometry (${s})`, res);

    const summary = `📐 AgroCalc - Geometric Calculation:\n` +
      `-----------------------------------\n` +
      `Shape: ${s.toUpperCase()}\n` +
      `Parameters: r/l = ${r}, h = ${h}\n` +
      `👉 Result: ${res}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('gm-copy').onclick = () => copyText(summary);
    document.getElementById('gm-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// DEDICATED UNMERGED TOOLS
// ===================================================================

// Complete 160+ World Currencies & Two-Way Forex Engine

const WORLD_CURRENCIES = [
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', flag: '🇸🇬', country: 'Singapore' },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', flag: '🇮🇳', country: 'India, Bhutan, Nepal' },
  { code: 'USD', name: 'US Dollar', symbol: '$', flag: '🇺🇸', country: 'United States, America, Puerto Rico, Ecuador, El Salvador, Panama, Guam' },
  { code: 'EUR', name: 'Euro', symbol: '€', flag: '🇪🇺', country: 'Eurozone, Germany, France, Italy, Spain, Netherlands, Ireland, Belgium, Austria, Portugal, Greece, Finland' },
  { code: 'GBP', name: 'British Pound', symbol: '£', flag: '🇬🇧', country: 'United Kingdom, UK, Great Britain, England, Scotland, Wales, Northern Ireland' },
  { code: 'AED', name: 'UAE Dirham', symbol: 'د.إ', flag: '🇦🇪', country: 'United Arab Emirates, Dubai, Abu Dhabi, Sharjah, Ajman, Ras Al Khaimah' },
  { code: 'SAR', name: 'Saudi Riyal', symbol: '﷼', flag: '🇸🇦', country: 'Saudi Arabia, Riyadh, Jeddah, Mecca, Medina, Dammam' },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KD', flag: '🇰🇼', country: 'Kuwait, Kuwait City' },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QR', flag: '🇶🇦', country: 'Qatar, Doha' },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', flag: '🇨🇦', country: 'Canada, Toronto, Vancouver, Montreal, Ottawa' },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', flag: '🇦🇺', country: 'Australia, Sydney, Melbourne, Brisbane, Perth' },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', flag: '🇲🇾', country: 'Malaysia, Kuala Lumpur, Penang, Johor' },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', flag: '🇯🇵', country: 'Japan, Tokyo, Osaka, Kyoto' },
  { code: 'OMR', name: 'Omani Rial', symbol: 'OMR', flag: '🇴🇲', country: 'Oman, Muscat' },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: 'BD', flag: '🇧🇭', country: 'Bahrain, Manama' },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', flag: '🇹🇭', country: 'Thailand, Bangkok, Phuket, Pattaya' },
  { code: 'CNY', name: 'Chinese Yuan Renminbi', symbol: '¥', flag: '🇨🇳', country: 'China, Beijing, Shanghai, Shenzhen, Guangzhou' },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', flag: '🇳🇿', country: 'New Zealand, Auckland, Wellington' },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', flag: '🇨🇭', country: 'Switzerland, Zurich, Geneva, Basel, Liechtenstein' },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$', flag: '🇭🇰', country: 'Hong Kong' },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', flag: '🇿🇦', country: 'South Africa, Johannesburg, Cape Town, Pretoria' },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', flag: '🇰🇷', country: 'South Korea, Seoul, Busan, Incheon' },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr', flag: '🇸🇪', country: 'Sweden, Stockholm, Gothenburg' },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr', flag: '🇳🇴', country: 'Norway, Oslo, Bergen' },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr', flag: '🇩🇰', country: 'Denmark, Copenhagen, Greenland' },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł', flag: '🇵🇱', country: 'Poland, Warsaw, Krakow' },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', flag: '🇹🇷', country: 'Turkey, Istanbul, Ankara, Antalya' },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽', flag: '🇷🇺', country: 'Russia, Moscow, Saint Petersburg' },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', flag: '🇧🇷', country: 'Brazil, Sao Paulo, Rio de Janeiro' },
  { code: 'MXN', name: 'Mexican Peso', symbol: '$', flag: '🇲🇽', country: 'Mexico, Mexico City, Cancun' },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', flag: '🇮🇩', country: 'Indonesia, Jakarta, Bali' },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫', flag: '🇻🇳', country: 'Vietnam, Hanoi, Ho Chi Minh City' },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱', flag: '🇵🇭', country: 'Philippines, Manila, Cebu' },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', flag: '🇵🇰', country: 'Pakistan, Islamabad, Karachi, Lahore' },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', flag: '🇧🇩', country: 'Bangladesh, Dhaka, Chittagong' },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs', flag: '🇱🇰', country: 'Sri Lanka, Colombo, Kandy' },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: 'रू', flag: '🇳🇵', country: 'Nepal, Kathmandu, Pokhara' },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', flag: '🇪🇬', country: 'Egypt, Cairo, Alexandria' },
  { code: 'ILS', name: 'Israeli New Shekel', symbol: '₪', flag: '🇮🇱', country: 'Israel, Jerusalem, Tel Aviv' },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft', flag: '🇭🇺', country: 'Hungary, Budapest' },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč', flag: '🇨🇿', country: 'Czech Republic, Prague' },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei', flag: '🇷🇴', country: 'Romania, Bucharest' },
  { code: 'CLP', name: 'Chilean Peso', symbol: '$', flag: '🇨🇱', country: 'Chile, Santiago' },
  { code: 'COP', name: 'Colombian Peso', symbol: '$', flag: '🇨🇴', country: 'Colombia, Bogota, Medellin' },
  { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/', flag: '🇵🇪', country: 'Peru, Lima' },
  { code: 'ARS', name: 'Argentine Peso', symbol: '$', flag: '🇦🇷', country: 'Argentina, Buenos Aires' },
  { code: 'TWD', name: 'New Taiwan Dollar', symbol: 'NT$', flag: '🇹🇼', country: 'Taiwan, Taipei' },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', flag: '🇰🇪', country: 'Kenya, Nairobi, Mombasa' },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', flag: '🇳🇬', country: 'Nigeria, Lagos, Abuja' },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵', flag: '🇬🇭', country: 'Ghana, Accra' },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'MAD', flag: '🇲🇦', country: 'Morocco, Casablanca, Marrakech, Rabat' },
  { code: 'IQD', name: 'Iraqi Dinar', symbol: 'ع.د', flag: '🇮🇶', country: 'Iraq, Baghdad, Erbil' },
  { code: 'JOD', name: 'Jordanian Dinar', symbol: 'JD', flag: '🇯🇴', country: 'Jordan, Amman' },
  { code: 'LBP', name: 'Lebanese Pound', symbol: 'L£', flag: '🇱🇧', country: 'Lebanon, Beirut' },
  { code: 'KZT', name: 'Kazakhstani Tenge', symbol: '₸', flag: '🇰🇿', country: 'Kazakhstan, Almaty, Astana' },
  { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴', flag: '🇺🇦', country: 'Ukraine, Kyiv' },
  { code: 'BGN', name: 'Bulgarian Lev', symbol: 'лв', flag: '🇧🇬', country: 'Bulgaria, Sofia' },
  { code: 'HRK', name: 'Croatian Kuna', symbol: 'kn', flag: '🇭🇷', country: 'Croatia, Zagreb' },
  { code: 'RSD', name: 'Serbian Dinar', symbol: 'din', flag: '🇷🇸', country: 'Serbia, Belgrade' },
  { code: 'DZD', name: 'Algerian Dinar', symbol: 'DA', flag: '🇩🇿', country: 'Algeria, Algiers' },
  { code: 'TND', name: 'Tunisian Dinar', symbol: 'DT', flag: '🇹🇳', country: 'Tunisia, Tunis' },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TSh', flag: '🇹🇿', country: 'Tanzania, Dar es Salaam, Zanzibar' },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'USh', flag: '🇺🇬', country: 'Uganda, Kampala' },
  { code: 'ETB', name: 'Ethiopian Birr', symbol: 'Br', flag: '🇪🇹', country: 'Ethiopia, Addis Ababa' },
  { code: 'MMK', name: 'Myanmar Kyat', symbol: 'K', flag: '🇲🇲', country: 'Myanmar, Burma, Yangon' },
  { code: 'KHR', name: 'Cambodian Riel', symbol: '៛', flag: '🇰🇭', country: 'Cambodia, Phnom Penh' },
  { code: 'LAK', name: 'Laotian Kip', symbol: '₭', flag: '🇱🇦', country: 'Laos, Vientiane' },
  { code: 'MNT', name: 'Mongolian Tugrik', symbol: '₮', flag: '🇲🇳', country: 'Mongolia, Ulaanbaatar' },
  { code: 'BND', name: 'Brunei Dollar', symbol: 'B$', flag: '🇧🇳', country: 'Brunei, Bandar Seri Begawan' },
  { code: 'FJD', name: 'Fijian Dollar', symbol: 'FJ$', flag: '🇫🇯', country: 'Fiji, Suva' },
  { code: 'PGK', name: 'Papua New Guinean Kina', symbol: 'K', flag: '🇵🇬', country: 'Papua New Guinea, Port Moresby' },
  { code: 'WST', name: 'Samoan Tala', symbol: 'WS$', flag: '🇼🇸', country: 'Samoa, Apia' },
  { code: 'TOP', name: 'Tongan Paʻanga', symbol: 'T$', flag: '🇹🇴', country: 'Tonga, Nukuʻalofa' },
  { code: 'VUV', name: 'Vanuatu Vatu', symbol: 'VT', flag: '🇻🇺', country: 'Vanuatu, Port Vila' },
  { code: 'SBD', name: 'Solomon Islands Dollar', symbol: 'SI$', flag: '🇸🇧', country: 'Solomon Islands, Honiara' },
  { code: 'MVR', name: 'Maldivian Rufiyaa', symbol: 'Rf', flag: '🇲🇻', country: 'Maldives, Male' },
  { code: 'BTN', name: 'Bhutanese Ngultrum', symbol: 'Nu.', flag: '🇧🇹', country: 'Bhutan, Thimphu' },
  { code: 'AFN', name: 'Afghan Afghani', symbol: '؋', flag: '🇦🇫', country: 'Afghanistan, Kabul' },
  { code: 'UZS', name: 'Uzbekistani Som', symbol: "so'm", flag: '🇺🇿', country: 'Uzbekistan, Tashkent' },
  { code: 'KGS', name: 'Kyrgystani Som', symbol: 'с', flag: '🇰🇬', country: 'Kyrgyzstan, Bishkek' },
  { code: 'TJS', name: 'Tajikistani Somoni', symbol: 'SM', flag: '🇹🇯', country: 'Tajikistan, Dushanbe' },
  { code: 'TMT', name: 'Turkmenistani Manat', symbol: 'T', flag: '🇹🇲', country: 'Turkmenistan, Ashgabat' },
  { code: 'AZN', name: 'Azerbaijani Manat', symbol: '₼', flag: '🇦🇿', country: 'Azerbaijan, Baku' },
  { code: 'AMD', name: 'Armenian Dram', symbol: '֏', flag: '🇦🇲', country: 'Armenia, Yerevan' },
  { code: 'GEL', name: 'Georgian Lari', symbol: '₾', flag: '🇬🇪', country: 'Georgia, Tbilisi' },
  { code: 'MDL', name: 'Moldovan Leu', symbol: 'L', flag: '🇲🇩', country: 'Moldova, Chisinau' },
  { code: 'BYN', name: 'Belarusian Ruble', symbol: 'Br', flag: '🇧🇾', country: 'Belarus, Minsk' },
  { code: 'ALL', name: 'Albanian Lek', symbol: 'Lek', flag: '🇦🇱', country: 'Albania, Tirana' },
  { code: 'MKD', name: 'Macedonian Denar', symbol: 'ден', flag: '🇲🇰', country: 'North Macedonia, Skopje' },
  { code: 'BAM', name: 'Bosnia-Herzegovina Convertible Mark', symbol: 'KM', flag: '🇧🇦', country: 'Bosnia and Herzegovina, Sarajevo' },
  { code: 'ISK', name: 'Icelandic Krona', symbol: 'kr', flag: '🇮🇸', country: 'Iceland, Reykjavik' },
  { code: 'MUR', name: 'Mauritian Rupee', symbol: '₨', flag: '🇲🇺', country: 'Mauritius, Port Louis' },
  { code: 'SCR', name: 'Seychellois Rupee', symbol: 'SR', flag: '🇸🇨', country: 'Seychelles, Victoria' },
  { code: 'MGA', name: 'Malagasy Ariary', symbol: 'Ar', flag: '🇲🇬', country: 'Madagascar, Antananarivo' },
  { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZK', flag: '🇿🇲', country: 'Zambia, Lusaka' },
  { code: 'BWP', name: 'Botswana Pula', symbol: 'P', flag: '🇧🇼', country: 'Botswana, Gaborone' },
  { code: 'NAD', name: 'Namibian Dollar', symbol: 'N$', flag: '🇳🇦', country: 'Namibia, Windhoek' },
  { code: 'MZN', name: 'Mozambican Metical', symbol: 'MT', flag: '🇲🇿', country: 'Mozambique, Maputo' },
  { code: 'AOA', name: 'Angolan Kwanza', symbol: 'Kz', flag: '🇦🇴', country: 'Angola, Luanda' },
  { code: 'RWF', name: 'Rwandan Franc', symbol: 'FRw', flag: '🇷🇼', country: 'Rwanda, Kigali' },
  { code: 'BIF', name: 'Burundian Franc', symbol: 'FBu', flag: '🇧🇮', country: 'Burundi, Gitega' },
  { code: 'DJF', name: 'Djiboutian Franc', symbol: 'Fdj', flag: '🇩🇯', country: 'Djibouti' },
  { code: 'SOS', name: 'Somali Shilling', symbol: 'Sh.So.', flag: '🇸🇴', country: 'Somalia, Mogadishu' },
  { code: 'SDG', name: 'Sudanese Pound', symbol: 'SDG', flag: '🇸🇩', country: 'Sudan, Khartoum' },
  { code: 'SSP', name: 'South Sudanese Pound', symbol: 'SS£', flag: '🇸🇸', country: 'South Sudan, Juba' },
  { code: 'LYD', name: 'Libyan Dinar', symbol: 'LD', flag: '🇱🇾', country: 'Libya, Tripoli' },
  { code: 'XOF', name: 'West African CFA Franc', symbol: 'CFA', flag: '🌍', country: 'Senegal, Ivory Coast, Mali, Burkina Faso, Benin, Togo, Niger, Guinea-Bissau' },
  { code: 'XAF', name: 'Central African CFA Franc', symbol: 'FCFA', flag: '🌍', country: 'Cameroon, Chad, Central African Republic, Congo, Equatorial Guinea, Gabon' },
  { code: 'CDF', name: 'Congolese Franc', symbol: 'FC', flag: '🇨🇩', country: 'Democratic Republic of the Congo, Kinshasa' },
  { code: 'GNF', name: 'Guinean Franc', symbol: 'FG', flag: '🇬🇳', country: 'Guinea, Conakry' },
  { code: 'SLL', name: 'Sierra Leonean Leone', symbol: 'Le', flag: '🇸🇱', country: 'Sierra Leone, Freetown' },
  { code: 'LRD', name: 'Liberian Dollar', symbol: 'L$', flag: '🇱🇷', country: 'Liberia, Monrovia' },
  { code: 'GMD', name: 'Gambian Dalasi', symbol: 'D', flag: '🇬🇲', country: 'Gambia, Banjul' },
  { code: 'CVE', name: 'Cape Verdean Escudo', symbol: 'Esc', flag: '🇨🇻', country: 'Cape Verde, Praia' },
  { code: 'STN', name: 'Sao Tome and Principe Dobra', symbol: 'Db', flag: '🇸🇹', country: 'Sao Tome and Principe' },
  { code: 'KMF', name: 'Comorian Franc', symbol: 'CF', flag: '🇰🇲', country: 'Comoros, Moroni' },
  { code: 'SZL', name: 'Eswatini Lilangeni', symbol: 'E', flag: '🇸🇿', country: 'Eswatini, Swaziland, Mbabane' },
  { code: 'LSL', name: 'Lesotho Loti', symbol: 'L', flag: '🇱🇸', country: 'Lesotho, Maseru' },
  { code: 'MWK', name: 'Malawian Kwacha', symbol: 'MK', flag: '🇲🇼', country: 'Malawi, Lilongwe' },
  { code: 'ZWL', name: 'Zimbabwean Dollar', symbol: 'Z$', flag: '🇿🇼', country: 'Zimbabwe, Harare' },
  { code: 'UYU', name: 'Uruguayan Peso', symbol: '$U', flag: '🇺🇾', country: 'Uruguay, Montevideo' },
  { code: 'PYG', name: 'Paraguayan Guarani', symbol: '₲', flag: '🇵🇾', country: 'Paraguay, Asuncion' },
  { code: 'BOB', name: 'Bolivian Boliviano', symbol: 'Bs', flag: '🇧🇴', country: 'Bolivia, La Paz, Sucre' },
  { code: 'VES', name: 'Venezuelan Bolivar', symbol: 'Bs.S', flag: '🇻🇪', country: 'Venezuela, Caracas' },
  { code: 'GYD', name: 'Guyanese Dollar', symbol: 'G$', flag: '🇬🇾', country: 'Guyana, Georgetown' },
  { code: 'SRD', name: 'Surinamese Dollar', symbol: 'Sr$', flag: '🇸🇷', country: 'Suriname, Paramaribo' },
  { code: 'CUP', name: 'Cuban Peso', symbol: '$', flag: '🇨🇺', country: 'Cuba, Havana' },
  { code: 'DOP', name: 'Dominican Peso', symbol: 'RD$', flag: '🇩🇴', country: 'Dominican Republic, Santo Domingo' },
  { code: 'HTG', name: 'Haitian Gourde', symbol: 'G', flag: '🇭🇹', country: 'Haiti, Port-au-Prince' },
  { code: 'JMD', name: 'Jamaican Dollar', symbol: 'J$', flag: '🇯🇲', country: 'Jamaica, Kingston' },
  { code: 'TTD', name: 'Trinidad and Tobago Dollar', symbol: 'TT$', flag: '🇹🇹', country: 'Trinidad and Tobago, Port of Spain' },
  { code: 'BBD', name: 'Barbadian Dollar', symbol: 'Bds$', flag: '🇧🇧', country: 'Barbados, Bridgetown' },
  { code: 'BSD', name: 'Bahamian Dollar', symbol: 'B$', flag: '🇧🇸', country: 'Bahamas, Nassau' },
  { code: 'BZD', name: 'Belize Dollar', symbol: 'BZ$', flag: '🇧🇿', country: 'Belize, Belmopan' },
  { code: 'GTQ', name: 'Guatemalan Quetzal', symbol: 'Q', flag: '🇬🇹', country: 'Guatemala, Guatemala City' },
  { code: 'HNL', name: 'Honduran Lempira', symbol: 'L', flag: '🇭🇳', country: 'Honduras, Tegucigalpa' },
  { code: 'NIO', name: 'Nicaraguan Cordoba', symbol: 'C$', flag: '🇳🇮', country: 'Nicaragua, Managua' },
  { code: 'CRC', name: 'Costa Rican Colon', symbol: '₡', flag: '🇨🇷', country: 'Costa Rica, San Jose' },
  { code: 'PAB', name: 'Panamanian Balboa', symbol: 'B/.', flag: '🇵🇦', country: 'Panama, Panama City' },
  { code: 'XCD', name: 'East Caribbean Dollar', symbol: 'EC$', flag: '🇦🇬', country: 'Antigua and Barbuda, Dominica, Grenada, Saint Kitts, Saint Lucia, Saint Vincent' },
  { code: 'AWG', name: 'Aruban Florin', symbol: 'Afl.', flag: '🇦🇼', country: 'Aruba, Oranjestad' },
  { code: 'ANG', name: 'Netherlands Antillean Guilder', symbol: 'NAƒ', flag: '🇨🇼', country: 'Curacao, Sint Maarten' },
  { code: 'BMD', name: 'Bermudian Dollar', symbol: 'BD$', flag: '🇧🇲', country: 'Bermuda, Hamilton' },
  { code: 'KYD', name: 'Cayman Islands Dollar', symbol: 'CI$', flag: '🇰🇾', country: 'Cayman Islands, George Town' },
  { code: 'FKP', name: 'Falkland Islands Pound', symbol: 'FK£', flag: '🇫🇰', country: 'Falkland Islands, Stanley' },
  { code: 'GIP', name: 'Gibraltar Pound', symbol: 'GIP£', flag: '🇬🇮', country: 'Gibraltar' },
  { code: 'SHP', name: 'Saint Helena Pound', symbol: 'SH£', flag: '🇸🇭', country: 'Saint Helena, Jamestown' },
  { code: 'JEP', name: 'Jersey Pound', symbol: 'J£', flag: '🇯🇪', country: 'Jersey' },
  { code: 'GGP', name: 'Guernsey Pound', symbol: 'G£', flag: '🇬🇬', country: 'Guernsey' },
  { code: 'IMP', name: 'Isle of Man Pound', symbol: 'IM£', flag: '🇮🇲', country: 'Isle of Man' },
  { code: 'SYP', name: 'Syrian Pound', symbol: 'LS', flag: '🇸🇾', country: 'Syria, Damascus' },
  { code: 'YER', name: 'Yemeni Rial', symbol: '﷼', flag: '🇾🇪', country: 'Yemen, Sanaa' }
];

// 1. DEDICATED GLOBAL CURRENCY CONVERTER & TWO-WAY FOREX ENGINE (160+ WORLD CURRENCIES)
function renderCurrencyTool(container, isTe) {
  const getPairRate = (fromCode, toCode) => {
    if (fromCode === toCode) return 1;
    const rates = LIVE_RATES.forexRates;
    const fromRate = rates?.[fromCode];
    const toRate = rates?.[toCode];
    return Number.isFinite(fromRate) && Number.isFinite(toRate) && fromRate > 0 && toRate > 0
      ? toRate / fromRate
      : null;
  };

  const renderOptions = (selectedCode, filterKeyword = '') => {
    const q = filterKeyword.trim().toLowerCase();
    const filtered = q
      ? WORLD_CURRENCIES.filter(c =>
          c.code.toLowerCase().includes(q) ||
          c.name.toLowerCase().includes(q) ||
          c.country.toLowerCase().includes(q)
        )
      : WORLD_CURRENCIES;

    // If selected code is not in filtered list, still include it
    const list = [...filtered];
    if (selectedCode && !list.find(c => c.code === selectedCode)) {
      const found = WORLD_CURRENCIES.find(c => c.code === selectedCode);
      if (found) list.unshift(found);
    }

    return list.map(c => `
      <option value="${c.code}" ${c.code === selectedCode ? 'selected' : ''}>
        ${c.flag} ${c.code} - ${c.name} (${c.symbol})
      </option>
    `).join('');
  };

  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? 'కరెన్సీ మార్పిడి' : 'Currency converter'}</h3>
        <p>${isTe ? 'ప్రదాత రోజువారీ రేటును ఉపయోగించండి లేదా మీ బ్యాంకు రేటును నమోదు చేయండి.' : 'Convert with a daily ExchangeRate-API quote or enter your bank’s rate.'}</p>
      </div>

      <!-- Currency Pair Selector with 1-Tap Swap -->
      <div class="curr-pair-grid">
        <div class="form-group" style="margin-bottom:0;">
          <label for="cr-from"><strong>${isTe ? 'నుండి' : 'From'}</strong></label>
          <select id="cr-from" class="select-control">
            ${renderOptions('SGD')}
          </select>
        </div>

        <div class="curr-swap-wrapper">
          <button type="button" class="btn-swap-curr" id="btn-swap-curr" aria-label="${isTe ? 'కరెన్సీలను పరస్పరం మార్చు' : 'Swap currencies'}"><span aria-hidden="true">⇄</span></button>
        </div>

        <div class="form-group" style="margin-bottom:0;">
          <label for="cr-to"><strong>${isTe ? 'కు' : 'To'}</strong></label>
          <select id="cr-to" class="select-control">
            ${renderOptions('INR')}
          </select>
        </div>
      </div>

      <!-- Amount Input & Quick Preset Pills -->
      <div class="form-grid-2" style="margin-top: 1rem;">
        <div class="form-group">
          <label for="cr-v">${isTe ? 'మొత్తం (Amount):' : 'Amount / Value:'}</label>
          <input type="number" step="any" id="cr-v" class="form-control" value="1.00">
          <div class="preset-row">
            <button type="button" class="preset-pill active" onclick="setPreset('cr-v', '1', this)">1</button>
            <button type="button" class="preset-pill" onclick="setPreset('cr-v', '10', this)">10</button>
            <button type="button" class="preset-pill" onclick="setPreset('cr-v', '50', this)">50</button>
            <button type="button" class="preset-pill" onclick="setPreset('cr-v', '100', this)">100</button>
            <button type="button" class="preset-pill" onclick="setPreset('cr-v', '500', this)">500</button>
            <button type="button" class="preset-pill" onclick="setPreset('cr-v', '1000', this)">1,000</button>
            <button type="button" class="preset-pill" onclick="setPreset('cr-v', '5000', this)">5,000</button>
            <button type="button" class="preset-pill" onclick="setPreset('cr-v', '10000', this)">10,000</button>
          </div>
        </div>

        <div class="form-group">
          <div style="display:flex; justify-content:space-between; align-items:center;">
            <label for="cr-custom" style="margin-bottom:0;">${isTe ? 'మీ రేటు (ఐచ్ఛికం)' : 'Custom rate (optional)'}</label>
            <button type="button" id="btn-cr-reset-rate" style="background:none; border:none; color:var(--primary-color); font-size:0.75rem; font-weight:600; cursor:pointer; text-decoration:underline;">
              ${isTe ? 'ప్రదాత రేటు వాడు' : 'Use provider rate'}
            </button>
          </div>
          <input type="number" step="0.0001" id="cr-custom" class="form-control" placeholder="${isTe ? 'మీ మార్పిడి రేటు' : 'Enter a quoted rate'}">
          <small style="color:var(--text-muted); font-size:0.75rem; display:block; margin-top:0.35rem;">
            ${isTe ? 'మీ బ్యాంక్, రెమిటెన్స్ (ఉదా. 63.80) లేదా మనీ ఛేంజర్ కౌంటర్ రేటును నేరుగా మార్చవచ్చు.' : 'Optional: Specify custom remittance rate (e.g. 63.80) or bank counter rate.'}
          </small>
        </div>
      </div>

      <details class="currency-more">
        <summary>${isTe ? 'కరెన్సీ శోధన, షార్ట్‌కట్‌లు' : 'Currency search and shortcuts'}</summary>
      <!-- Quick Country / Currency Search Bar -->
      <div class="form-group" style="margin-bottom: 0.85rem;">
        <label for="cr-search"><strong> ${isTe ? 'దేశం లేదా కరెన్సీ శోధించండి (Search Country / Currency):' : 'Search Any Country, Currency or ISO Code:'}</strong></label>
        <div style="position:relative;">
          <input type="text" id="cr-search" class="form-control" placeholder="e.g. Singapore, USD, or Euro" autocomplete="off" style="padding-left:2.2rem;">
          <span style="position:absolute; left:0.75rem; top:50%; transform:translateY(-50%); font-size:1rem; opacity:0.6;">🔍</span>
        </div>
      </div>

      <!-- Quick Country Chips -->
      <div style="margin-bottom:1rem;">
        <div style="font-size:0.75rem; font-weight:700; color:var(--text-muted); text-transform:uppercase; margin-bottom:0.4rem;">
          ${isTe ? 'ప్రసిద్ధ కరెన్సీలు (Popular Shortcuts):' : 'Popular Currencies (1-Tap Apply):'}
        </div>
        <div class="preset-row" style="flex-wrap:wrap; gap:0.35rem;">
          <button type="button" class="preset-pill active" onclick="setCurrencyPair('SGD', 'INR')">🇸🇬 SGD ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('USD', 'INR')">🇺🇸 USD ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('EUR', 'INR')">🇪🇺 EUR ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('GBP', 'INR')">🇬🇧 GBP ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('AED', 'INR')">🇦🇪 AED ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('SAR', 'INR')">🇸🇦 SAR ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('KWD', 'INR')">🇰🇼 KWD ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('CAD', 'INR')">🇨🇦 CAD ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('AUD', 'INR')">🇦🇺 AUD ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('JPY', 'INR')">🇯🇵 JPY ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('MYR', 'INR')">🇲🇾 MYR ➔ 🇮🇳 INR</button>
          <button type="button" class="preset-pill" onclick="setCurrencyPair('QAR', 'INR')">🇶🇦 QAR ➔ 🇮🇳 INR</button>
        </div>
      </div>

      </details>

      <button class="btn-calc-large" id="btn-run-cr"><span>⚡</span> ${isTe ? 'కరెన్సీ మార్చు & రేటు లెక్కించు' : 'Convert'}</button>

      <!-- Live Results Card -->
      <div class="output-card" id="cr-output" style="display:flex; flex-direction:column; gap:1rem; margin-top:1.25rem;">
        <div class="output-hero">
          <span class="output-hero-label" id="cr-hero-label">${isTe ? 'మార్పిడి ఫలితం (Converted Amount)' : 'Converted Amount'}</span>
          <span class="output-hero-val" id="cr-res">—</span>
          <div id="cr-hero-sub">
            —
          </div>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ఎక్స్ఛేంజ్ రేటు' : 'Exchange Rate'}</span>
            <span class="breakdown-val" id="cr-rate-info">—</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ఇన్వర్స్ రేటు (Inverse)' : 'Inverse Rate'}</span>
            <span class="breakdown-val" id="cr-inv">—</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'రేటు స్థితి' : 'Rate Status'}</span>
            <span class="breakdown-val" id="cr-stat">—</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'చివరి అప్‌డేట్' : 'Last Updated'}</span>
            <span class="breakdown-val" id="cr-upd">—</span>
          </div>
        </div>

        <!-- Mid-Market Tag -->
        <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:0.5rem; padding:0.5rem 0.75rem; background:rgba(34, 197, 94, 0.08); border:1px solid rgba(34, 197, 94, 0.2); border-radius:8px;">
          <span class="curr-midmarket-badge">
            <strong id="cr-midmarket-txt"><a href="https://www.exchangerate-api.com">${isTe ? 'ExchangeRate-API రోజువారీ రేట్లు' : 'Daily rates by ExchangeRate-API'}</a></strong>
          </span>
          <span style="font-size:0.75rem; color:var(--text-muted);" id="cr-midmarket-sub">
            ${isTe ? 'బ్యాంకు రేట్లు, రుసుములు మారవచ్చు.' : 'Your bank’s rate and fees may differ.'}
          </span>
        </div>

        <!-- Multi-Denomination Quick Reference Grid -->
        <div class="curr-denom-container">
          <div class="curr-denom-title" id="cr-denom-title">
            ${isTe ? 'త్వరిత మార్పిడి పట్టిక (Quick Denominations)' : 'Quick Conversion Breakdown'}
          </div>
          <div class="curr-denom-grid" id="cr-denom-grid"></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="cr-copy">📋 ${isTe ? 'కాపీ సారాంశం' : 'Copy Forex Slip'}</button>
          <button class="btn-share" id="cr-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const amountInput = document.getElementById('cr-v');
  const fromSelect = document.getElementById('cr-from');
  const toSelect = document.getElementById('cr-to');
  const swapBtn = document.getElementById('btn-swap-curr');
  const customInput = document.getElementById('cr-custom');
  const runBtn = document.getElementById('btn-run-cr');
  const searchInput = document.getElementById('cr-search');
  const resetRateBtn = document.getElementById('btn-cr-reset-rate');

  if (fromSelect && !fromSelect.value) fromSelect.value = 'SGD';
  if (toSelect && !toSelect.value) toSelect.value = 'INR';
  if (amountInput && !amountInput.value) amountInput.value = '1.00';

  // Global helper for quick pair buttons
  window.setCurrencyPair = (fromC, toC) => {
    if (searchInput) searchInput.value = '';
    fromSelect.innerHTML = renderOptions(fromC);
    toSelect.innerHTML = renderOptions(toC);
    if (customInput) customInput.value = '';
    recalculate();
  };

  // Search filtering
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      const q = e.target.value;
      const currentFrom = fromSelect.value;
      const currentTo = toSelect.value;
      fromSelect.innerHTML = renderOptions(currentFrom, q);
      toSelect.innerHTML = renderOptions(currentTo, q);
    });
  }

  if (resetRateBtn) {
    resetRateBtn.addEventListener('click', () => {
      if (customInput) customInput.value = '';
      recalculate();
    });
  }

  const recalculate = () => {
    const fromC = fromSelect.value || 'SGD';
    const toC = toSelect.value || 'INR';
    const amount = amountInput.valueAsNumber;
    const customRate = customInput.valueAsNumber;
    const usesCustom = customInput.value !== '';

    const fromObj = WORLD_CURRENCIES.find(c => c.code === fromC) || { code: fromC, symbol: fromC, flag: '🌐', name: fromC };
    const toObj = WORLD_CURRENCIES.find(c => c.code === toC) || { code: toC, symbol: toC, flag: '🌐', name: toC };

    const effectiveRate = usesCustom ? customRate : getPairRate(fromC, toC);
    const converted = amount * effectiveRate;
    const valid = Number.isFinite(effectiveRate) && effectiveRate > 0 && Number.isFinite(converted);
    const inverseRate = valid ? 1 / effectiveRate : 0;
    const timestamp = valid && !usesCustom && fromC !== toC && Number.isFinite(Date.parse(LIVE_RATES.forexUpdatedAt))
      ? new Date(LIVE_RATES.forexUpdatedAt).toLocaleString(isTe ? 'te-IN' : 'en-IN', { timeZone: 'Asia/Kolkata', timeZoneName: 'short' })
      : '—';
    const status = !valid ? (isTe ? 'రేటు లేదా మొత్తం తనిఖీ చేయండి' : 'Check the rate and amount')
      : usesCustom ? (isTe ? 'మీరు ఇచ్చిన రేటు' : 'Entered rate')
      : fromC === toC ? (isTe ? 'ఒకే కరెన్సీ' : 'Same currency')
      : LIVE_RATES.forexStatus === 'live' && LIVE_RATES.isOnline ? (isTe ? 'ప్రదాత రేటు' : 'Provider quote')
      : (isTe ? 'భద్రపరచిన ప్రదాత రేటు' : 'Cached provider quote');

    const copyBtn = document.getElementById('cr-copy');
    const shareBtn = document.getElementById('cr-share');
    if (copyBtn) copyBtn.disabled = !valid;
    if (shareBtn) shareBtn.disabled = !valid;

    // Formatting
    const formatCurr = (val, sym) => {
      const isWhole = Math.abs(val - Math.round(val)) < 0.0001;
      const formattedNum = val.toLocaleString('en-IN', {
        minimumFractionDigits: isWhole ? 2 : 2,
        maximumFractionDigits: val < 1 ? 4 : 2
      });
      return `${sym} ${formattedNum}`;
    };

    document.getElementById('cr-res').textContent = valid ? formatCurr(converted, toObj.symbol) : '—';
    document.getElementById('cr-hero-label').textContent = `${isTe ? 'మార్పిడి ఫలితం' : 'Converted Result'} (${fromObj.flag} ${fromC} ➔ ${toObj.flag} ${toC})`;
    document.getElementById('cr-hero-sub').textContent = valid
      ? `${amount.toFixed(2)} ${fromC} = ${converted.toLocaleString('en-IN', { maximumFractionDigits: 6 })} ${toC}`
      : (isTe ? 'ప్రదాత రేటు లేనప్పుడు మీకు ఇచ్చిన రేటును నమోదు చేయండి.' : 'Enter a quoted rate if the provider has no rate.');

    document.getElementById('cr-rate-info').textContent = valid ? `1 ${fromC} = ${effectiveRate.toFixed(4)} ${toC}` : '—';
    document.getElementById('cr-inv').textContent = valid ? `1 ${toC} = ${inverseRate.toFixed(6)} ${fromC}` : '—';
    document.getElementById('cr-stat').textContent = status;
    document.getElementById('cr-upd').textContent = timestamp;
    if (!valid) {
      document.getElementById('cr-denom-grid').replaceChildren();
      return;
    }

    // Denominations table
    const denoms = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 5000];
    const denomGrid = document.getElementById('cr-denom-grid');
    if (denomGrid) {
      denomGrid.innerHTML = denoms.map(d => {
        const val = d * effectiveRate;
        return `
          <div class="curr-denom-cell">
            <span class="curr-denom-from">${fromObj.symbol} ${d.toLocaleString('en-IN')}</span>
            <span class="curr-denom-arrow">➔</span>
            <span class="curr-denom-to">${toObj.symbol} ${val.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
          </div>
        `;
      }).join('');
    }

    saveHistory(`Currency: ${amount} ${fromC} ➔ ${toC}`, `${toObj.symbol} ${converted.toFixed(2)}`);

    const summary = `💱 AgroCalc - Global Currency Conversion:\n` +
      `-----------------------------------\n` +
      `${amount.toFixed(2)} ${fromC} (${fromObj.name}) = ${converted.toLocaleString('en-IN', { maximumFractionDigits: 2 })} ${toC} (${toObj.name})\n` +
      `👉 Rate: 1 ${fromC} = ${effectiveRate.toFixed(4)} ${toC}\n` +
      `Inverse: 1 ${toC} = ${inverseRate.toFixed(6)} ${fromC}\n` +
      `Rate Status: ${status}\n` +
      `Source publication: ${timestamp}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;

    if (copyBtn) copyBtn.onclick = () => copyText(summary);
    if (shareBtn) shareBtn.onclick = () => shareWhatsApp(summary);
  };

  if (swapBtn) {
    swapBtn.addEventListener('click', () => {
      const curFrom = fromSelect.value;
      const curTo = toSelect.value;
      window.setCurrencyPair(curTo, curFrom);
    });
  }

  fromSelect.addEventListener('change', () => {
    if (customInput) customInput.value = '';
    recalculate();
  });
  toSelect.addEventListener('change', () => {
    if (customInput) customInput.value = '';
    recalculate();
  });
  amountInput.addEventListener('input', recalculate);
  if (customInput) customInput.addEventListener('input', recalculate);
  if (runBtn) runBtn.addEventListener('click', recalculate);

  recalculate();
}


// 2. DEDICATED VEHICLE MILEAGE & FUEL ECONOMY CONVERTER
function renderFuelEconomyTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '⛽ వాహన మైలేజ్ & ఇంధన పొదుపు కన్వర్టర్' : '⛽ Vehicle Mileage & Fuel Economy Converter'}</h3>
        <p>${isTe ? 'KM/L, US MPG, UK MPG మరియు L/100km మధ్య మైలేజ్ మార్పిడి మరియు కిలోమీటరుకు ఖర్చయ్యే పెట్రోల్/డీజిల్ డబ్బులు.' : 'Convert vehicle fuel efficiency between KM/L, US MPG, UK MPG, and L/100km, plus fuel cost per KM / Mile.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మైలేజ్ విలువ (Mileage Value):' : 'Mileage Value:'}</label>
          <input type="number" step="0.1" id="fe-val" class="form-control" value="18">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fe-val', '12', this)">12 (SUV)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fe-val', '18', this)">18 (Sedan)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fe-val', '22', this)">22 (Hatch)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fe-val', '45', this)">45 (Bike)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fe-val', '60', this)">60 (Commuter)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'మార్పిడి రకం (Conversion):' : 'Conversion Mode:'}</label>
          <select id="fe-mode" class="select-control">
            <option value="kml_us_mpg" selected>KM/L ➔ US MPG (Miles/Gallon)</option>
            <option value="kml_uk_mpg">KM/L ➔ UK Imperial MPG</option>
            <option value="kml_l100k">KM/L ➔ Liters per 100 KM (L/100km)</option>
            <option value="us_mpg_kml">US MPG ➔ KM/L</option>
            <option value="uk_mpg_kml">UK Imperial MPG ➔ KM/L</option>
            <option value="l100k_kml">L/100km ➔ KM/L</option>
          </select>
        </div>
        <div class="form-group">
          <label>${isTe ? 'ఇంధన ధర (Fuel Price ₹/L):' : 'Fuel Price (₹/Liter):'}</label>
          <input type="number" step="0.1" id="fe-price" class="form-control" value="105">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('fe-price', '95', this)">₹95 (Diesel)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('fe-price', '105', this)">₹105 (Petrol)</button>
            <button type="button" class="preset-pill" onclick="setPreset('fe-price', '85', this)">₹85 (CNG)</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-fe"><span>⚡</span> ${isTe ? 'మైలేజ్ & ఖర్చు లెక్కించు' : 'Convert & Calculate Running Cost'}</button>

      <div class="output-card" id="fe-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మార్పిడి ఫలితం (Converted Mileage)' : 'Converted Mileage'}</span>
          <span class="output-hero-val" id="fe-res">0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Running Cost per KM</span><span class="breakdown-val" id="fe-cost-km">₹0.00 / KM</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Cost for 100 KM Drive</span><span class="breakdown-val" id="fe-cost-100km">₹0.00</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Equivalent KM/L</span><span class="breakdown-val" id="fe-eq-kml">--</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Equivalent US MPG</span><span class="breakdown-val" id="fe-eq-usmpg">--</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Equivalent L/100km</span><span class="breakdown-val" id="fe-eq-l100">--</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Fuel for 500 KM Trip</span><span class="breakdown-val" id="fe-fuel-500">--</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="fe-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="fe-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-fe').addEventListener('click', () => {
    const val = parseFloat(document.getElementById('fe-val').value) || 0;
    const mode = document.getElementById('fe-mode').value;
    const fuelPrice = parseFloat(document.getElementById('fe-price').value) || 105;

    let kml = 18;
    let convertedStr = '';

    if (mode === 'kml_us_mpg') {
      kml = val;
      const usMpg = val * 2.35215;
      convertedStr = `${usMpg.toFixed(2)} US MPG`;
    } else if (mode === 'kml_uk_mpg') {
      kml = val;
      const ukMpg = val * 2.82481;
      convertedStr = `${ukMpg.toFixed(2)} UK MPG`;
    } else if (mode === 'kml_l100k') {
      kml = val;
      const l100 = val > 0 ? (100 / val) : 0;
      convertedStr = `${l100.toFixed(2)} L/100km`;
    } else if (mode === 'us_mpg_kml') {
      kml = val / 2.35215;
      convertedStr = `${kml.toFixed(2)} KM/L`;
    } else if (mode === 'uk_mpg_kml') {
      kml = val / 2.82481;
      convertedStr = `${kml.toFixed(2)} KM/L`;
    } else if (mode === 'l100k_kml') {
      kml = val > 0 ? (100 / val) : 0;
      convertedStr = `${kml.toFixed(2)} KM/L`;
    }

    const costPerKm = kml > 0 ? (fuelPrice / kml) : 0;
    const cost100Km = costPerKm * 100;
    const usMpgEq = kml * 2.35215;
    const l100Eq = kml > 0 ? (100 / kml) : 0;
    const fuel500 = kml > 0 ? (500 / kml) : 0;

    document.getElementById('fe-res').textContent = convertedStr;
    document.getElementById('fe-cost-km').textContent = `₹${costPerKm.toFixed(2)} / KM`;
    document.getElementById('fe-cost-100km').textContent = `₹${cost100Km.toFixed(0)}`;
    document.getElementById('fe-eq-kml').textContent = `${kml.toFixed(1)} KM/L`;
    document.getElementById('fe-eq-usmpg').textContent = `${usMpgEq.toFixed(1)} MPG`;
    document.getElementById('fe-eq-l100').textContent = `${l100Eq.toFixed(1)} L/100km`;
    document.getElementById('fe-fuel-500').textContent = `${fuel500.toFixed(1)} Liters (₹${(fuel500 * fuelPrice).toFixed(0)})`;
    document.getElementById('fe-output').style.display = 'flex';

    saveHistory(`Mileage: ${val} (${mode})`, `${convertedStr} (₹${costPerKm.toFixed(2)}/KM)`);

    const summary = `⛽ AgroCalc - Vehicle Mileage & Fuel Economy:\n` +
      `-----------------------------------\n` +
      `Input: ${val} (${mode})\n` +
      `👉 Converted Efficiency: ${convertedStr}\n` +
      `Fuel Running Cost: ₹${costPerKm.toFixed(2)} per KM (at ₹${fuelPrice}/L)\n` +
      `100 KM Trip Fuel Cost: ₹${cost100Km.toFixed(0)}\n` +
      `500 KM Long Drive: ${fuel500.toFixed(1)} Liters (₹${(fuel500 * fuelPrice).toFixed(0)})\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('fe-copy').onclick = () => copyText(summary);
    document.getElementById('fe-share').onclick = () => shareWhatsApp(summary);
  });
}


// ===================================================================
// 1. DAILY LOAN / METER VADDI (డైలీ మీటర్ వడ్డీ)
// ===================================================================
function renderMeterVaddiTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '⚡ డైలీ మీటర్ వడ్డీ (Daily Loan / Meter Vaddi)' : '⚡ Daily Loan / Meter Vaddi Calculator'}</h3>
        <p>${isTe ? 'మార్కెట్ రోజువారీ మైక్రో-ఫైనాన్స్ వడ్డీ (ఉదా. ₹1,000 అప్పుకు రోజుకు ₹100 చొప్పున 12 రోజులు) & నిజమైన వార్షిక APR %.' : 'Daily market micro-loan interest (e.g. ₹1,000 repaid ₹100 daily for 12 days) & true equivalent APR %.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'అసలు అప్పు (Principal ₹):' : 'Loan Principal (₹):'}</label>
          <input type="number" id="mv-p" class="form-control" value="10000">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('mv-p').value='1000'">₹1k</button>
            <button class="preset-pill" onclick="document.getElementById('mv-p').value='5000'">₹5k</button>
            <button class="preset-pill" onclick="document.getElementById('mv-p').value='10000'">₹10k</button>
            <button class="preset-pill" onclick="document.getElementById('mv-p').value='20000'">₹20k</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'రోజువారీ వాయిదా (Daily Payment ₹):' : 'Daily Installment (₹/day):'}</label>
          <input type="number" id="mv-d" class="form-control" value="100">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('mv-d').value='50'">₹50</button>
            <button class="preset-pill" onclick="document.getElementById('mv-d').value='100'">₹100</button>
            <button class="preset-pill" onclick="document.getElementById('mv-d').value='200'">₹200</button>
            <button class="preset-pill" onclick="document.getElementById('mv-d').value='500'">₹500</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'మొత్తం రోజుల గడువు (Total Days):' : 'Repayment Period (Days):'}</label>
          <input type="number" id="mv-days" class="form-control" value="120">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('mv-days').value='12'">12 Days</button>
            <button class="preset-pill" onclick="document.getElementById('mv-days').value='30'">30 Days</button>
            <button class="preset-pill" onclick="document.getElementById('mv-days').value='100'">100 Days</button>
            <button class="preset-pill" onclick="document.getElementById('mv-days').value='120'">120 Days</button>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'మొదట్లోనే మినహాయించిన కమీషన్/కటింగ్ (Upfront Cut ₹):' : 'Upfront Deduction / Cut (₹, optional):'}</label>
          <input type="number" id="mv-cut" class="form-control" value="0" placeholder="0">
        </div>
        <div class="form-group">
          <label>${isTe ? 'రుణ ఉద్దేశం / నోట్:' : 'Loan Purpose / Vendor Note:'}</label>
          <input type="text" id="mv-note" class="form-control" placeholder="${isTe ? 'మార్కెట్ వ్యాపారం / ఆటో' : 'Market stall / Daily finance'}" value="Vegetable Stall">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-mv">
        <span>⚡</span> ${isTe ? 'మీటర్ వడ్డీ లెక్కించు (Calculate Meter Vaddi)' : 'Calculate Daily Loan & True APR'}
      </button>

      <div class="output-card" id="mv-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం తిరిగి చెల్లించిన మొత్తం (Total Repaid)' : 'Total Amount Repaid'}</span>
          <span class="output-hero-val" id="mv-total">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'చేతికి వచ్చిన అసలు (Net Cash in Hand)' : 'Actual Cash Received'}</span>
            <span class="breakdown-val" id="mv-net-cash">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'చెల్లించిన మొత్తం వడ్డీ (Total Interest)' : 'Total Interest Paid'}</span>
            <span class="breakdown-val" id="mv-interest">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నెలవారీ సమాన వడ్డీ (Monthly Vaddi Equivalent)' : 'Equivalent Monthly Rate'}</span>
            <span class="breakdown-val" id="mv-monthly-rate">₹0 / ₹100/mo</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నిజమైన వార్షిక వడ్డీ రేటు (True Annual APR)' : 'True Annual APR %'}</span>
            <span class="breakdown-val" id="mv-apr" style="color:var(--danger);">0%</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'రోజువారీ భారం (Daily Cost)' : 'Daily Cost on Principal'}</span>
            <span class="breakdown-val" id="mv-daily-cost">0%</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం వాయిదాలు' : 'Installments Count'}</span>
            <span class="breakdown-val" id="mv-inst-count">0</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="mv-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="mv-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-mv').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('mv-p').value) || 0;
    const dailyPay = parseFloat(document.getElementById('mv-d').value) || 0;
    const days = parseInt(document.getElementById('mv-days').value, 10) || 1;
    const cut = parseFloat(document.getElementById('mv-cut').value) || 0;

    const totalRepaid = dailyPay * days;
    const netReceived = Math.max(1, P - cut);
    const interest = totalRepaid - netReceived;
    const flatPct = (interest / netReceived) * 100;
    const monthlyRateEquiv = days > 0 ? (flatPct / (days / 30)) : 0;
    const apr = days > 0 ? (flatPct / days) * 365 : 0;
    const dailyCostPct = P > 0 ? (dailyPay / P) * 100 : 0;

    document.getElementById('mv-total').textContent = formatCurrency(totalRepaid);
    document.getElementById('mv-net-cash').textContent = formatCurrency(netReceived);
    document.getElementById('mv-interest').textContent = formatCurrency(interest);
    document.getElementById('mv-monthly-rate').textContent = `₹${monthlyRateEquiv.toFixed(2)} per ₹100/mo`;
    document.getElementById('mv-apr').textContent = `${apr.toFixed(1)}% p.a.`;
    document.getElementById('mv-daily-cost').textContent = `${dailyCostPct.toFixed(2)}% per day`;
    document.getElementById('mv-inst-count').textContent = `${days} Days (${formatCurrency(dailyPay)}/day)`;
    document.getElementById('mv-output').style.display = 'flex';

    saveHistory(`Meter Vaddi: ₹${P} @ ₹${dailyPay}/day x ${days}d`, `Total: ${formatCurrency(totalRepaid)} (Int: ${formatCurrency(interest)}, APR: ${apr.toFixed(1)}%)`);

    const summary = `⚡ Meter Vaddi Calculation:\nPrincipal: ₹${P}\nDaily: ₹${dailyPay} for ${days} days\nTotal Repaid: ${formatCurrency(totalRepaid)}\nTotal Interest: ${formatCurrency(interest)}\nMonthly Equivalent: ₹${monthlyRateEquiv.toFixed(2)} per ₹100/mo\nTrue APR: ${apr.toFixed(1)}%`;
    document.getElementById('mv-copy').onclick = () => copyText(summary);
    document.getElementById('mv-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 3. DEDICATED FERTILIZER NPK DOSAGE CALCULATOR
function renderFertilizerTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🌱 పంట ఎరువుల NPK మోతాదు లెక్కింపు' : '🌱 Crop Fertilizer NPK Dosage Calculator'}</h3>
        <p>${isTe ? 'ఎకరాలు, గుంటల వారీగా వరి, పత్తి, మిర్చి, మొక్కజొన్న పంటలకు కావాల్సిన యూరియా, డీఏపీ, పొటాష్ బస్తాలు & షెడ్యూల్.' : 'Calculate exact Bags of Urea (45kg), DAP (50kg), and MOP Potash (50kg) per acre and guntha by crop.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ఎకరాలు (Acres):' : 'Land Acres:'}</label>
          <input type="number" id="ft-acres" class="form-control" value="2" min="0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ft-acres', '1', this)">1 Acre</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ft-acres', '2', this)">2 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('ft-acres', '3', this)">3 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('ft-acres', '5', this)">5 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('ft-acres', '10', this)">10 Acres</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'అదనపు గుంటలు (0-39 Guntas):' : 'Additional Guntas (0-39):'}</label>
          <input type="number" id="ft-guntas" class="form-control" value="0" min="0" max="39">
        </div>
        <div class="form-group">
          <label>${isTe ? 'పంట రకం (Select Crop):' : 'Select Crop:'}</label>
          <select id="ft-crop" class="select-control">
            <option value="paddy" selected>${isTe ? 'వరి (Paddy / Rice)' : 'Paddy / Rice (వరి)'}</option>
            <option value="cotton">${isTe ? 'పత్తి (Cotton / Kapas)' : 'Cotton / Kapas (పత్తి)'}</option>
            <option value="mirchi">${isTe ? 'మిర్చి (Chilli / Mirchi)' : 'Chilli / Mirchi (మిర్చి)'}</option>
            <option value="maize">${isTe ? 'మొక్కజొన్న (Maize / Corn)' : 'Maize / Corn (మొక్కజొన్న)'}</option>
            <option value="groundnut">${isTe ? 'వేరుశనగ (Groundnut)' : 'Groundnut (వేరుశనగ)'}</option>
            <option value="custom">${isTe ? 'కస్టమ్ పంట (Custom NPK మోతాదు)' : 'Custom Crop (Editable Dosage)'}</option>
          </select>
        </div>
      </div>

      <div id="ft-custom-row" class="form-grid-3" style="display:none; margin-top:8px; padding:12px; background:var(--bg-card-alt); border-radius:var(--radius-md); border:1px dashed var(--border-color);">
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'యూరియా బస్తాలు/ఎకరం (Urea Bags/Ac):' : 'Urea Bags / Acre:'}</label>
          <input type="number" step="0.1" id="ft-cust-u" class="form-control" value="2.5">
        </div>
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'డీఏపీ బస్తాలు/ఎకరం (DAP Bags/Ac):' : 'DAP Bags / Acre:'}</label>
          <input type="number" step="0.1" id="ft-cust-d" class="form-control" value="1.0">
        </div>
        <div class="form-group">
          <label style="font-size:0.8rem;">${isTe ? 'పొటాష్ బస్తాలు/ఎకరం (Potash Bags/Ac):' : 'Potash Bags / Acre:'}</label>
          <input type="number" step="0.1" id="ft-cust-p" class="form-control" value="1.0">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-ft"><span>⚡</span> ${isTe ? 'ఎరువుల బస్తాలు లెక్కించు' : 'Calculate Fertilizer Bags'}</button>

      <div class="output-card" id="ft-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం ఎరువుల బస్తాలు (Total Fertilizer Bags)' : 'Total Fertilizer Bags'}</span>
          <span class="output-hero-val" id="ft-hero-bags">0 Bags</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Urea (యూరియా - 45kg Bags)</span><span class="breakdown-val" id="ft-urea">0 Bags</span></div>
          <div class="breakdown-item"><span class="breakdown-label">DAP (డీఏపీ - 50kg Bags)</span><span class="breakdown-val" id="ft-dap">0 Bags</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Potash (MOP - 50kg Bags)</span><span class="breakdown-val" id="ft-potash">0 Bags</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Zinc Sulphate (జింక్)</span><span class="breakdown-val" id="ft-zinc">0 KG</span></div>
        </div>
        <div class="output-highlight-box" id="ft-schedule" style="margin-top:12px; font-size:13px; line-height:1.5;"></div>
        <div class="output-actions-row">
          <button class="btn-copy" id="ft-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ft-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  const cropSel = document.getElementById('ft-crop');
  const custRow = document.getElementById('ft-custom-row');
  if (cropSel && custRow) {
    cropSel.addEventListener('change', () => {
      custRow.style.display = cropSel.value === 'custom' ? 'grid' : 'none';
    });
  }

  document.getElementById('btn-run-ft').addEventListener('click', () => {
    const ac = parseFloat(document.getElementById('ft-acres').value) || 0;
    const gn = parseFloat(document.getElementById('ft-guntas').value) || 0;
    const crop = document.getElementById('ft-crop').value;

    const totalAcres = ac + (gn / 40);
    if (totalAcres <= 0) return alert('Please enter land acres or guntas.');

    // Recommendations per acre
    let uPerAc = 2.5, dPerAc = 1.0, pPerAc = 0.8, znPerAc = 10;
    let cropName = 'Paddy / Rice';

    if (crop === 'paddy') {
      uPerAc = 2.5; dPerAc = 1.0; pPerAc = 0.8; znPerAc = 10;
      cropName = isTe ? 'వరి (Paddy)' : 'Paddy / Rice';
    } else if (crop === 'cotton') {
      uPerAc = 3.2; dPerAc = 1.5; pPerAc = 1.0; znPerAc = 10;
      cropName = isTe ? 'పత్తి (Cotton)' : 'Cotton (పత్తి)';
    } else if (crop === 'mirchi') {
      uPerAc = 4.0; dPerAc = 2.0; pPerAc = 1.5; znPerAc = 15;
      cropName = isTe ? 'మిర్చి (Chilli)' : 'Chilli (మిర్చి)';
    } else if (crop === 'maize') {
      uPerAc = 3.0; dPerAc = 1.2; pPerAc = 0.8; znPerAc = 10;
      cropName = isTe ? 'మొక్కజొన్న (Maize)' : 'Maize (మొక్కజొన్న)';
    } else if (crop === 'groundnut') {
      uPerAc = 1.0; dPerAc = 1.5; pPerAc = 1.0; znPerAc = 10;
      cropName = isTe ? 'వేరుశనగ (Groundnut)' : 'Groundnut (వేరుశనగ)';
    } else if (crop === 'custom') {
      uPerAc = parseFloat(document.getElementById('ft-cust-u').value) || 2.5;
      dPerAc = parseFloat(document.getElementById('ft-cust-d').value) || 1.0;
      pPerAc = parseFloat(document.getElementById('ft-cust-p').value) || 1.0;
      znPerAc = 10;
      cropName = isTe ? 'కస్టమ్ పంట (Custom Crop)' : 'Custom Crop';
    }

    const ureaBags = roundUpQuantity(totalAcres * uPerAc * 10) / 10;
    const dapBags = roundUpQuantity(totalAcres * dPerAc * 10) / 10;
    const potashBags = roundUpQuantity(totalAcres * pPerAc * 10) / 10;
    const zincKg = Math.round(totalAcres * znPerAc);
    const totalBags = (ureaBags + dapBags + potashBags).toFixed(1);

    document.getElementById('ft-hero-bags').textContent = `${totalBags} Bags`;
    document.getElementById('ft-urea').textContent = `${ureaBags} Bags (45kg)`;
    document.getElementById('ft-dap').textContent = `${dapBags} Bags (50kg)`;
    document.getElementById('ft-potash').textContent = `${potashBags} Bags (50kg)`;
    document.getElementById('ft-zinc').textContent = `${zincKg} KG`;

    const schedText = isTe
      ? `📅 <b>ఎరువుల వేసే సమయాలు (Schedule):</b><br>` +
        `• <b>దుక్కిలో (Basal):</b> 100% DAP (${dapBags} బస్తాలు) + 33% యూరియా (${(ureaBags*0.33).toFixed(1)} బస్తాలు) + 50% పొటాష్.<br>` +
        `• <b>మొదటి దఫా (25-30 రోజులకు):</b> 33% యూరియా (${(ureaBags*0.33).toFixed(1)} బస్తాలు).<br>` +
        `• <b>రెండవ దఫా (45-50 రోజులకు):</b> మిగిలిన 34% యూరియా + 50% పొటాష్.`
      : `📅 <b>Application Schedule:</b><br>` +
        `• <b>At Sowing (Basal):</b> 100% DAP (${dapBags} bags) + 33% Urea (${(ureaBags*0.33).toFixed(1)} bags) + 50% Potash.<br>` +
        `• <b>1st Top Dress (25-30 days):</b> 33% Urea (${(ureaBags*0.33).toFixed(1)} bags).<br>` +
        `• <b>2nd Top Dress (45-50 days):</b> Remaining 34% Urea + 50% Potash.`;

    document.getElementById('ft-schedule').innerHTML = schedText;
    document.getElementById('ft-output').style.display = 'flex';

    saveHistory(`Fertilizer: ${totalAcres.toFixed(2)} Ac (${crop})`, `${totalBags} Bags (Urea:${ureaBags}, DAP:${dapBags}, MOP:${potashBags})`);

    const summary = `🌱 AgroCalc - Fertilizer NPK Dosage Report:\n` +
      `-----------------------------------\n` +
      `Crop: ${cropName} | Area: ${ac} Acres ${gn} Guntas (${totalAcres.toFixed(2)} Acres)\n` +
      `👉 Urea (45kg): ${ureaBags} Bags\n` +
      `👉 DAP (50kg): ${dapBags} Bags\n` +
      `👉 MOP Potash (50kg): ${potashBags} Bags\n` +
      `👉 Zinc Sulphate: ${zincKg} KG\n` +
      `Total Fertilizer Bags: ${totalBags} Bags\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('ft-copy').onclick = () => copyText(summary);
    document.getElementById('ft-share').onclick = () => shareWhatsApp(summary);
  });
}

// 4. DEDICATED PESTICIDE & SPRAY PUMP DOSAGE CALCULATOR
function renderSprayTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🚜 పురుగుమందు మోతాదు & స్ప్రే పంపుల సంఖ్య' : '🚜 Pesticide & Sprayer Pump Dosage Calculator'}</h3>
        <p>${isTe ? 'ఎకరానికి కావాల్సిన 16L/20L వీపున తగిలించే స్ప్రే ట్యాంకుల సంఖ్య, మందు మోతాదు (మి.లీ/గ్రాములు) మరియు మొత్తం నీరు.' : 'Calculate number of 16L/20L backpack spray tanks, pesticide chemical volume, and total water required.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ఎకరాలు (Acres):' : 'Land Acres:'}</label>
          <input type="number" id="sp-acres" class="form-control" value="2" min="0">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('sp-acres', '1', this)">1 Acre</button>
            <button type="button" class="preset-pill active" onclick="setPreset('sp-acres', '2', this)">2 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-acres', '3', this)">3 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-acres', '5', this)">5 Acres</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'అదనపు గుంటలు (0-39):' : 'Additional Guntas (0-39):'}</label>
          <input type="number" id="sp-guntas" class="form-control" value="0" min="0" max="39">
        </div>
        <div class="form-group">
          <label>${isTe ? 'స్ప్రే ట్యాంక్ సైజు (Liters - Custom Edit):' : 'Sprayer Tank Size (Liters - Editable):'}</label>
          <input type="number" id="sp-tank-size" class="form-control" value="16">
          <div class="preset-row">
            <button type="button" class="preset-pill active" onclick="setPreset('sp-tank-size', '16', this)">16 L (Backpack)</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-tank-size', '20', this)">20 L (Battery)</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-tank-size', '25', this)">25 L (Engine)</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-tank-size', '50', this)">50 L (Trolley)</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-tank-size', '200', this)">200 L (Drum)</button>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'మందు మోతాదు (డబ్బాపై రాసినట్లు):' : 'Chemical Dosage on Bottle:'}</label>
          <div style="display:flex; gap:8px;">
            <input type="number" step="0.1" id="sp-chem-dose" class="form-control" value="35" style="flex:1;">
            <select id="sp-dose-unit" class="select-control" style="width:130px;">
              <option value="per_tank_ml" selected>ml / Tank</option>
              <option value="per_tank_gm">gm / Tank</option>
              <option value="per_liter_ml">ml / Liter</option>
              <option value="per_acre_ml">ml / Acre</option>
            </select>
          </div>
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('sp-chem-dose', '20', this)">20</button>
            <button type="button" class="preset-pill active" onclick="setPreset('sp-chem-dose', '35', this)">35</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-chem-dose', '50', this)">50</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-chem-dose', '100', this)">100</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'స్ప్రే పంపులు/ఎకరం (సాధారణంగా):' : 'Estimated Tanks per Acre:'}</label>
          <input type="number" id="sp-tanks-per-ac" class="form-control" value="10">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('sp-tanks-per-ac', '8', this)">8</button>
            <button type="button" class="preset-pill active" onclick="setPreset('sp-tanks-per-ac', '10', this)">10 (Std)</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-tanks-per-ac', '12', this)">12</button>
            <button type="button" class="preset-pill" onclick="setPreset('sp-tanks-per-ac', '15', this)">15</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-spray"><span>⚡</span> ${isTe ? 'స్ప్రే ట్యాంకులు & మందు లెక్కించు' : 'Calculate Spray Tanks & Medicine'}</button>

      <div class="output-card" id="sp-output-box" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'కావాల్సిన మొత్తం స్ప్రే ట్యాంకులు (Total Spray Pumps)' : 'Total Spray Pumps Needed'}</span>
          <span class="output-hero-val" id="sp-tot-tanks">0 Pumps</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Pesticide Medicine Volume</span><span class="breakdown-val" id="sp-tot-chem">0 ml</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Bottles to Buy (approx)</span><span class="breakdown-val" id="sp-bottles">0 Bottles</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Total Water Required</span><span class="breakdown-val" id="sp-tot-water">0 Liters</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Dose per Single Tank</span><span class="breakdown-val" id="sp-single-dose">0 ml</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="sp-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="sp-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-spray').addEventListener('click', () => {
    const ac = parseFloat(document.getElementById('sp-acres').value) || 0;
    const gn = parseFloat(document.getElementById('sp-guntas').value) || 0;
    const tankSize = parseFloat(document.getElementById('sp-tank-size').value) || 16;
    const dose = parseFloat(document.getElementById('sp-chem-dose').value) || 0;
    const doseUnit = document.getElementById('sp-dose-unit').value;
    const tanksPerAc = parseFloat(document.getElementById('sp-tanks-per-ac').value) || 10;

    const totalAcres = ac + (gn / 40);
    if (totalAcres <= 0) return alert('Please enter acres or guntas.');

    const totalTanks = Math.ceil(totalAcres * tanksPerAc);
    const totalWater = totalTanks * tankSize;

    let totalChem = 0;
    let singleDose = 0;
    let isGm = doseUnit.includes('gm');

    if (doseUnit === 'per_tank_ml' || doseUnit === 'per_tank_gm') {
      singleDose = dose;
      totalChem = singleDose * totalTanks;
    } else if (doseUnit === 'per_liter_ml') {
      singleDose = dose * tankSize;
      totalChem = dose * totalWater;
    } else if (doseUnit === 'per_acre_ml') {
      totalChem = dose * totalAcres;
      singleDose = totalTanks > 0 ? (totalChem / totalTanks) : 0;
    }

    const unitLabel = isGm ? 'grams' : 'ml';
    let chemDisplay = '';
    let bottlesDisplay = '';

    if (!isGm && totalChem >= 1000) {
      chemDisplay = `${(totalChem / 1000).toFixed(2)} Liters (${Math.round(totalChem)} ml)`;
      bottlesDisplay = `${Math.ceil(totalChem / 1000)} x 1L or ${Math.ceil(totalChem / 500)} x 500ml`;
    } else {
      chemDisplay = `${Math.round(totalChem)} ${unitLabel}`;
      if (totalChem <= 250) bottlesDisplay = `1 x 250 ${unitLabel} Bottle`;
      else if (totalChem <= 500) bottlesDisplay = `1 x 500 ${unitLabel} Bottle`;
      else bottlesDisplay = `${Math.ceil(totalChem / 250)} x 250 ${unitLabel} Bottles`;
    }

    document.getElementById('sp-tot-tanks').textContent = `${totalTanks} Pumps`;
    document.getElementById('sp-tot-chem').textContent = chemDisplay;
    document.getElementById('sp-bottles').textContent = bottlesDisplay;
    document.getElementById('sp-tot-water').textContent = `${totalWater} Liters`;
    document.getElementById('sp-single-dose').textContent = `${singleDose.toFixed(1)} ${unitLabel} / Tank`;
    document.getElementById('sp-output-box').style.display = 'flex';

    saveHistory(`Sprayer: ${totalAcres.toFixed(2)} Ac`, `${totalTanks} Tanks (${chemDisplay})`);

    const summary = `🚜 AgroCalc - Pesticide Sprayer Report:\n` +
      `-----------------------------------\n` +
      `Land Area: ${ac} Acres ${gn} Guntas (${totalAcres.toFixed(2)} Acres)\n` +
      `Tank Size: ${tankSize} Liters\n` +
      `👉 Total Spray Pumps Needed: ${totalTanks} Tanks\n` +
      `👉 Total Medicine / Chemical: ${chemDisplay}\n` +
      `Single Tank Dose: ${singleDose.toFixed(1)} ${unitLabel} per pump\n` +
      `Total Water: ${totalWater} Liters\n` +
      `Recommended Packaging: ${bottlesDisplay}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('sp-copy').onclick = () => copyText(summary);
    document.getElementById('sp-share').onclick = () => shareWhatsApp(summary);
  });
}


// ===================================================================
// 3. COTTON & MIRCHI MARKET YARD KAATA DEDUCTION
// ===================================================================
function renderMirchiTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🌶️ పత్తి & మిర్చి మార్కెట్ కాటా తరుగు (Yard Kaata Deduction)' : '🌶️ Cotton & Chilli (Mirchi) Market Yard Kaata'}</h3>
        <p>${isTe ? 'వరంగల్, ఖమ్మం, ఏనుమాముల యార్డుల పద్ధతి: బస్తా తరుగు, తేమ శాతం, హమాలీ, కాటా ఖర్చులు & నికర నగదు.' : 'Warangal & Khammam yard standards: moisture deduction, tare weight, weighing hamali & farmer net take-home.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'పంట ఎంచుకోండి (Crop):' : 'Market Crop:'}</label>
          <select id="mc-crop" class="select-control">
            <option value="mirchi" selected>${isTe ? 'తేజ మిర్చి (Chilli / Mirchi)' : 'Chilli / Mirchi (తేజ మిర్చి)'}</option>
            <option value="cotton">${isTe ? 'పత్తి (Cotton / Kapas)' : 'Cotton / Kapas (పత్తి)'}</option>
          </select>
        </div>

        <div class="form-group">
          <label>${isTe ? 'బస్తాల సంఖ్య (Number of Bags):' : 'Total Bags Count:'}</label>
          <input type="number" id="mc-bags" class="form-control" value="50">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('mc-bags', '20', this)">20</button>
            <button type="button" class="preset-pill active" onclick="setPreset('mc-bags', '50', this)">50</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-bags', '100', this)">100</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'సగటు బస్తా బరువు (Avg Bag Weight KG):' : 'Avg Weight per Bag (KG):'}</label>
          <input type="number" step="0.5" id="mc-bag-wt" class="form-control" value="50">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('mc-bag-wt', '40', this)">40 kg</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-bag-wt', '45', this)">45 kg</button>
            <button type="button" class="preset-pill active" onclick="setPreset('mc-bag-wt', '50', this)">50 kg</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-bag-wt', '55', this)">55 kg</button>
          </div>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మార్కెట్ రేటు (₹/క్వింటాల్):' : 'Yard Price (₹ per Quintal):'}</label>
          <input type="number" id="mc-rate" class="form-control" value="18500">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('mc-rate', '7500', this)">₹7.5k</button>
            <button type="button" class="preset-pill active" onclick="setPreset('mc-rate', '18500', this)">₹18.5k</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-rate', '22000', this)">₹22k (Teja)</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-rate', '25000', this)">₹25k</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'తేమ శాతం (Moisture % - standard 12%):' : 'Moisture % (12% standard):'}</label>
          <input type="number" step="0.5" id="mc-moist" class="form-control" value="13.5">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('mc-moist', '12.0', this)">12% (Std)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('mc-moist', '13.5', this)">13.5%</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-moist', '15.0', this)">15%</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'గన్నీ బస్తా తరుగు (Tare KG per bag):' : 'Bag Tare Cut (KG/bag):'}</label>
          <input type="number" step="0.1" id="mc-tare" class="form-control" value="1.2">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('mc-tare', '1.0', this)">1.0 kg</button>
            <button type="button" class="preset-pill active" onclick="setPreset('mc-tare', '1.2', this)">1.2 kg</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-tare', '1.5', this)">1.5 kg</button>
            <button type="button" class="preset-pill" onclick="setPreset('mc-tare', '2.0', this)">2.0 kg</button>
          </div>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'హమాలీ & కాటా ఛార్జీలు (₹ per bag):' : 'Hamali & Weighing (₹ per bag):'}</label>
          <input type="number" id="mc-hamali" class="form-control" value="15">
        </div>
        <div class="form-group">
          <label>${isTe ? 'మార్కెట్ సెస్ / కమీషన్ (%):' : 'Market Yard Cess / Commission %:'}</label>
          <input type="number" step="0.5" id="mc-cess" class="form-control" value="1.0">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-mc">
        <span>⚡</span> ${isTe ? 'నికర రైతు చెల్లింపు లెక్కించు' : 'Calculate Farmer Net Settlement'}
      </button>

      <div class="output-card" id="mc-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'రైతు చేతికొచ్చే నికర నగదు (Farmer Take-Home Cash)' : 'Net Payable to Farmer'}</span>
          <span class="output-hero-val" id="mc-net-cash">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం స్థూల బరువు' : 'Gross Total Weight'}</span>
            <span class="breakdown-val" id="mc-gross-wt">0 Qnt</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'గన్నీ బస్తా తరుగు' : 'Bag Tare Deduction'}</span>
            <span class="breakdown-val" id="mc-tare-ded">0 KG</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'తేమ కోత (Moisture Cut)' : 'Moisture Deduction'}</span>
            <span class="breakdown-val" id="mc-moist-ded">0 KG</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నికర బిల్లు బరువు' : 'Net Billable Weight'}</span>
            <span class="breakdown-val" id="mc-net-wt">0 Qnt</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం స్థూల విలువ' : 'Gross Yield Value'}</span>
            <span class="breakdown-val" id="mc-gross-val">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'హమాలీ & సెస్ ఖర్చులు' : 'Hamali & Yard Deductions'}</span>
            <span class="breakdown-val" id="mc-exp">₹0</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="mc-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="mc-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('mc-crop').addEventListener('change', (e) => {
    if (e.target.value === 'cotton') {
      document.getElementById('mc-rate').value = '7520';
      document.getElementById('mc-bag-wt').value = '45';
      document.getElementById('mc-moist').value = '10';
    } else {
      document.getElementById('mc-rate').value = '18500';
      document.getElementById('mc-bag-wt').value = '50';
      document.getElementById('mc-moist').value = '13.5';
    }
  });

  document.getElementById('btn-run-mc').addEventListener('click', () => {
    const crop = document.getElementById('mc-crop').value;
    const bags = parseFloat(document.getElementById('mc-bags').value) || 0;
    const bagWt = parseFloat(document.getElementById('mc-bag-wt').value) || 0;
    const rate = parseFloat(document.getElementById('mc-rate').value) || 0;
    const moist = parseFloat(document.getElementById('mc-moist').value) || 12;
    const tarePerBag = parseFloat(document.getElementById('mc-tare').value) || 1.2;
    const hamaliPerBag = readNumberOrDefault('mc-hamali', 15);
    const cessPct = parseFloat(document.getElementById('mc-cess').value) || 0;

    const grossKg = bags * bagWt;
    const grossQnt = grossKg / 100;

    const tareTotalKg = bags * tarePerBag;
    const wtAfterTare = Math.max(0, grossKg - tareTotalKg);

    const excessMoisturePct = Math.max(0, moist - 12);
    const moistureCutKg = wtAfterTare * (excessMoisturePct / 100);

    const netBillableKg = Math.max(0, wtAfterTare - moistureCutKg);
    const netBillableQnt = netBillableKg / 100;

    const grossValue = netBillableQnt * rate;
    const hamaliTotal = bags * hamaliPerBag;
    const cessTotal = grossValue * (cessPct / 100);
    const totalDeductions = hamaliTotal + cessTotal;
    const netPayable = Math.max(0, grossValue - totalDeductions);

    document.getElementById('mc-net-cash').textContent = formatCurrency(netPayable);
    document.getElementById('mc-gross-wt').textContent = `${grossQnt.toFixed(2)} Qnt (${grossKg} KG)`;
    document.getElementById('mc-tare-ded').textContent = `-${tareTotalKg.toFixed(1)} KG (${tarePerBag} kg/bag)`;
    document.getElementById('mc-moist-ded').textContent = `-${moistureCutKg.toFixed(1)} KG (${excessMoisturePct.toFixed(1)}% cut)`;
    document.getElementById('mc-net-wt').textContent = `${netBillableQnt.toFixed(2)} Quintals (${netBillableKg.toFixed(1)} KG)`;
    document.getElementById('mc-gross-val').textContent = formatCurrency(grossValue);
    document.getElementById('mc-exp').textContent = `-` + formatCurrency(totalDeductions) + ` (Hamali: ₹${hamaliTotal}, Cess: ₹${Math.round(cessTotal)})`;
    document.getElementById('mc-output').style.display = 'flex';

    saveHistory(`Yard Settlement: ${netBillableQnt.toFixed(2)} Qnt (${crop}) @ ₹${rate}`, `Net Farmer Pay: ${formatCurrency(netPayable)}`);

    const summary = `🌶️ Market Yard Kaata Settlement (${crop.toUpperCase()}):\nTotal: ${bags} bags (${grossQnt.toFixed(2)} Quintals)\nBag Tare Deducted: ${tareTotalKg.toFixed(1)} KG\nMoisture Cut: ${moistureCutKg.toFixed(1)} KG\nNet Billable: ${netBillableQnt.toFixed(2)} Quintals @ ₹${rate}/Qnt\nGross: ${formatCurrency(grossValue)}\nHamali & Cess: ${formatCurrency(totalDeductions)}\n👉 Net Payable to Farmer: ${formatCurrency(netPayable)}`;
    document.getElementById('mc-copy').onclick = () => copyText(summary);
    document.getElementById('mc-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 4. TELANGANA DHARANI LAND UNIT CONVERTER
// ===================================================================
function telanganaLandArea(acres, guntas) {
  const units = window.AGRO_RATES_CONFIG?.unitConstants;
  const acreGuntas = units?.acreGuntas ?? 40;
  const guntaSqYd = units?.gunthaSqYd ?? 121;
  const totalGuntas = acres * acreGuntas + guntas;
  return { acres: totalGuntas / acreGuntas, guntas: totalGuntas, sqYd: totalGuntas * guntaSqYd, acreGuntas };
}

function renderDharaniTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🗺️ ధరణి భూమి కొలతల మార్పిడి (Dharani Land Units)' : '🗺️ Telangana Dharani Land Unit Converter & Cost'}</h3>
        <p>${isTe ? 'గుంటలు, గజాలు, ఎకరాలు, సెంట్లు, అంకణాలు, బిఘాలు క్షణాల్లో మార్పిడి & ధరణి రిజిస్ట్రేషన్ ఫీజు అంచనా.' : 'Convert land units and estimate fees using your quoted charges. Bigha and ankanam can vary by region.'}</p>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'కొలత విలువ (Enter Land Value):' : 'Enter Land Area:'}</label>
          <input type="number" step="0.01" id="dh-val" class="form-control" value="1">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('dh-val').value='1'; document.getElementById('dh-unit').value='acre';">1 Acre</button>
            <button class="preset-pill" onclick="document.getElementById('dh-val').value='5'; document.getElementById('dh-unit').value='gunta';">5 Guntas</button>
            <button class="preset-pill" onclick="document.getElementById('dh-val').value='200'; document.getElementById('dh-unit').value='gajam';">200 Gajalu</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'యూనిట్ (Select Unit):' : 'Selected Unit:'}</label>
          <select id="dh-unit" class="select-control">
            <option value="gunta" selected>${isTe ? 'గుంటలు (Guntas - 121 గజాలు)' : 'Guntas (121 Sq. Yd / 1,089 sq ft)'}</option>
            <option value="gajam">${isTe ? 'గజాలు / చదరపు గజాలు (Gajam / Sq. Yards)' : 'Gajam / Sq. Yards (9 sq ft)'}</option>
            <option value="acre">${isTe ? 'ఎకరాలు (Acres - 40 గుంటలు)' : 'Acres (40 Guntas / 4,840 sq yd)'}</option>
            <option value="cent">${isTe ? 'సెంట్లు (Cents - 48.4 గజాలు)' : 'Cents (48.4 Sq. Yd / 435.6 sq ft)'}</option>
            <option value="ankanam">${isTe ? 'అంకణాలు (Ankanam - 8 గజాలు)' : 'Ankanam (8 Sq. Yd / 72 sq ft)'}</option>
            <option value="bigha">${isTe ? 'బిఘా (ఉదాహరణకు 2,500 చదరపు గజాలు)' : 'Bigha (2,500 sq yd example)'}</option>
            <option value="sqft">${isTe ? 'చదరపు అడుగులు (Square Feet)' : 'Square Feet (Sq. Ft)'}</option>
          </select>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'మార్కెట్ రేటు (₹, ఐచ్ఛికం):' : 'Rate per Selected Unit (₹, Optional):'}</label>
          <input type="number" id="dh-rate" class="form-control" placeholder="e.g. 500000 per gunta" value="500000">
        </div>
        <div class="form-group">
          <label for="dh-fee-rate">${isTe ? 'మీకు తెలిపిన రిజిస్ట్రేషన్ రేటు (%, ఐచ్ఛికం)' : 'Quoted registration rate (%, optional)'}</label>
          <input type="number" id="dh-fee-rate" class="form-control" min="0" max="100" step="any">
        </div>
        <div class="form-group">
          <label for="dh-extra-fee">${isTe ? 'ఇతర రుసుములు (₹, ఐచ్ఛికం)' : 'Other quoted fees (₹, optional)'}</label>
          <input type="number" id="dh-extra-fee" class="form-control" min="0" step="any">
          <a href="https://www.bhubharati.telangana.gov.in/Citizen">${isTe ? 'భూ భారతి అధికారిక రుసుములు' : 'Official Bhu Bharati fee lookup'}</a>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-dh">
        <span>⚡</span> ${isTe ? 'ధరణి కొలతలు & ఫీజు మార్పిడి' : 'Convert Land Units & Estimate Fees'}
      </button>

      <div class="output-card" id="dh-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'గజాలు మరియు గుంటల్లో మొత్తం' : 'Standard Equivalent'}</span>
          <span class="output-hero-val" id="dh-hero-val">0 Gajalu</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'గుంటలు (Guntas)' : 'Guntas (1 Gunta = 121 Gajam)'}</span>
            <span class="breakdown-val" id="dh-res-guntas">0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'గజాలు (Gajam / Sq. Yards)' : 'Gajam (Sq. Yards)'}</span>
            <span class="breakdown-val" id="dh-res-gajam">0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ఎకరాలు (Acres)' : 'Acres (40 Guntas)'}</span>
            <span class="breakdown-val" id="dh-res-acres">0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'సెంట్లు (Cents)' : 'Cents (100 Cents = 1 Acre)'}</span>
            <span class="breakdown-val" id="dh-res-cents">0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'అంకణాలు (Ankanam)' : 'Ankanam (8 Gajalu)'}</span>
            <span class="breakdown-val" id="dh-res-ankanam">0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'చదరపు అడుగులు (Sq. Feet)' : 'Square Feet'}</span>
            <span class="breakdown-val" id="dh-res-sqft">0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం భూమి విలువ (Total Cost)' : 'Total Land Value'}</span>
            <span class="breakdown-val" id="dh-res-cost">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'అంచనా మొత్తం రుసుము' : 'Estimated total fee'}</span>
            <span class="breakdown-val" id="dh-res-stamp">₹0</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="dh-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="dh-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-dh').addEventListener('click', () => {
    const rawVal = document.getElementById('dh-val').value.trim();
    const val = parseFloat(rawVal);
    if (!rawVal || !Number.isFinite(val) || val <= 0) {
      document.getElementById('dh-output').style.display = 'none';
      showToast(isTe ? 'దయచేసి 0 కంటే ఎక్కువ భూమి కొలతను నమోదు చేయండి.' : 'Please enter a positive land area.');
      return;
    }
    const unit = document.getElementById('dh-unit').value;
    const rate = Math.max(0, parseFloat(document.getElementById('dh-rate').value) || 0);

    // Convert everything to base: Gajam (Sq. Yards) from AGRO_RATES_CONFIG
    const uCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.unitConstants) || {
      gunthaSqYd: 121, acreSqYd: 4840, centSqYd: 48.4, ankanamSqYd: 8, bighaSqYd: 2500
    };
    let gajam = 0;
    if (unit === 'gunta') gajam = val * uCfg.gunthaSqYd;
    else if (unit === 'gajam') gajam = val;
    else if (unit === 'acre') gajam = val * uCfg.acreSqYd;
    else if (unit === 'cent') gajam = val * uCfg.centSqYd;
    else if (unit === 'ankanam') gajam = val * uCfg.ankanamSqYd;
    else if (unit === 'bigha') gajam = val * uCfg.bighaSqYd;
    else if (unit === 'sqft') gajam = val / 9;

    const guntas = gajam / uCfg.gunthaSqYd;
    const acres = gajam / uCfg.acreSqYd;
    const cents = gajam / uCfg.centSqYd;
    const ankanam = gajam / uCfg.ankanamSqYd;
    const sqft = gajam * 9;

    const totalCost = val * rate;
    const feeRate = document.getElementById('dh-fee-rate');
    const extraFee = document.getElementById('dh-extra-fee');
    const hasQuote = feeRate.value !== '' || extraFee.value !== '';
    if (!feeRate.checkValidity() || !extraFee.checkValidity() || !Number.isFinite(totalCost) || !Number.isFinite(sqft)) {
      document.getElementById('dh-output').style.display = 'none';
      showToast(isTe ? 'కొలత, ధర, రుసుములను తనిఖీ చేయండి.' : 'Check the area, rate and fees.');
      return;
    }
    const estimatedFee = hasQuote ? formatCurrency(totalCost * (Number(feeRate.value) / 100) + Number(extraFee.value)) : '—';

    document.getElementById('dh-hero-val').textContent = `${gajam.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Gajalu (${guntas.toFixed(2)} Guntas)`;
    document.getElementById('dh-res-guntas').textContent = `${guntas.toFixed(3)} Guntas`;
    document.getElementById('dh-res-gajam').textContent = `${gajam.toLocaleString('en-IN', { maximumFractionDigits: 2 })} Gajalu`;
    document.getElementById('dh-res-acres').textContent = `${acres.toFixed(4)} Acres`;
    document.getElementById('dh-res-cents').textContent = `${cents.toFixed(2)} Cents`;
    document.getElementById('dh-res-ankanam').textContent = `${ankanam.toFixed(2)} Ankanam`;
    document.getElementById('dh-res-sqft').textContent = `${sqft.toLocaleString('en-IN', { maximumFractionDigits: 1 })} Sq. Ft`;
    document.getElementById('dh-res-cost').textContent = formatCurrency(totalCost);
    document.getElementById('dh-res-stamp').textContent = estimatedFee;
    document.getElementById('dh-output').style.display = 'flex';

    saveHistory(`Dharani: ${val} ${unit}`, `${guntas.toFixed(2)} Guntas = ${gajam.toFixed(1)} Gajalu (${formatCurrency(totalCost)})`);

    const summary = `🗺️ Telangana Dharani Land Units:\nInput: ${val} ${unit}\n= ${guntas.toFixed(2)} Guntas\n= ${gajam.toFixed(2)} Gajalu (Sq. Yds)\n= ${acres.toFixed(4)} Acres\n= ${cents.toFixed(2)} Cents\n= ${sqft.toFixed(0)} Sq. Feet\nTotal Land Cost: ${formatCurrency(totalCost)}\nEstimated fee from entered quote: ${estimatedFee}`;
    document.getElementById('dh-copy').onclick = () => copyText(summary);
    document.getElementById('dh-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 5. SHEEP & CATTLE LIVESTOCK WEIGHT & MEAT YIELD
// ===================================================================
function renderLivestockTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🐑 గొర్రెలు & పశువుల సజీవ బరువు - మాంసం దిగుబడి' : '🐑 Livestock Live Weight & Meat Yield Calculator'}</h3>
        <p>${isTe ? 'సంతలో జీవాల సజీవ బరువు (Live Weight) నుంచి డ్రెస్సింగ్ మాంసం శాతం, తలకాళ్ల విలువ & వ్యాపార లాభం.' : 'Estimate dressed meat yield from live sheep, goat, or cattle weight with dressing % and market valuation.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'జీవం రకం (Animal Type):' : 'Animal Type:'}</label>
          <select id="ls-type" class="select-control">
            <option value="sheep" selected>${isTe ? 'పొట్టేలు / గొర్రె (Sheep/Ram - ~50% Meat)' : 'Sheep / Ram (~50% Dressing)'}</option>
            <option value="goat">${isTe ? 'మేక / బోకడ (Goat - ~48% Meat)' : 'Goat / Buck (~48% Dressing)'}</option>
            <option value="cattle">${isTe ? 'ఎద్దు / గేదె (Cattle/Buffalo - ~52% Meat)' : 'Cattle / Buffalo (~52% Dressing)'}</option>
          </select>
        </div>

        <div class="form-group">
          <label>${isTe ? 'సజీవ బరువు (Live Weight KG):' : 'Live Body Weight (KG):'}</label>
          <input type="number" step="0.5" id="ls-wt" class="form-control" value="35">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('ls-wt').value='25'">25 kg</button>
            <button class="preset-pill" onclick="document.getElementById('ls-wt').value='35'">35 kg</button>
            <button class="preset-pill" onclick="document.getElementById('ls-wt').value='50'">50 kg</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'డ్రెస్సింగ్ శాతం (Dressing %):' : 'Dressing % (Meat Yield):'}</label>
          <input type="number" step="0.5" id="ls-dress" class="form-control" value="50">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'కొనుగోలు ధర (Animal Cost ₹):' : 'Animal Purchase Price (₹):'}</label>
          <input type="number" id="ls-cost" class="form-control" value="12000">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('ls-cost').value='8000'">₹8k</button>
            <button class="preset-pill" onclick="document.getElementById('ls-cost').value='12000'">₹12k</button>
            <button class="preset-pill" onclick="document.getElementById('ls-cost').value='15000'">₹15k</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'మటన్ అమ్మకపు ధర (₹/KG):' : 'Retail Meat Rate (₹/KG):'}</label>
          <input type="number" id="ls-retail" class="form-control" value="800">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('ls-retail').value='700'">₹700</button>
            <button class="preset-pill" onclick="document.getElementById('ls-retail').value='800'">₹800</button>
            <button class="preset-pill" onclick="document.getElementById('ls-retail').value='900'">₹900</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'తల, కాళ్లు, చర్మం విలువ (Offal & Skin ₹):' : 'Head, Trotters & Skin (₹):'}</label>
          <input type="number" id="ls-byprod" class="form-control" value="1200">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-ls">
        <span>⚡</span> ${isTe ? 'మాంసం దిగుబడి & లాభం లెక్కించు' : 'Calculate Meat Yield & Profit'}
      </button>

      <div class="output-card" id="ls-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'నికర శుభ్రమైన మాంసం (Dressed Meat Yield)' : 'Clean Dressed Meat Yield'}</span>
          <span class="output-hero-val" id="ls-meat-wt">0 KG</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'సజీవ కిలో ధర (Live Cost/KG)' : 'Live Weight Cost/KG'}</span>
            <span class="breakdown-val" id="ls-live-cost">₹0 / KG</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మాంసం రీటైల్ విలువ' : 'Meat Retail Value'}</span>
            <span class="breakdown-val" id="ls-meat-val">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'తల, కాళ్లు, ఉప-ఉత్పత్తులు' : 'Head, Paya & By-products'}</span>
            <span class="breakdown-val" id="ls-byprod-val">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం అమ్మకపు రాబడి' : 'Total Gross Revenue'}</span>
            <span class="breakdown-val" id="ls-gross-rev">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'వ్యాపారి నికర లాభం' : 'Net Trader Profit'}</span>
            <span class="breakdown-val" id="ls-profit" style="color:var(--success);">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'లాభం శాతం (Margin %)' : 'Profit Margin %'}</span>
            <span class="breakdown-val" id="ls-margin">0%</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="ls-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ls-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('ls-type').addEventListener('change', (e) => {
    const t = e.target.value;
    if (t === 'sheep') document.getElementById('ls-dress').value = '50';
    else if (t === 'goat') document.getElementById('ls-dress').value = '48';
    else if (t === 'cattle') document.getElementById('ls-dress').value = '52';
  });

  document.getElementById('btn-run-ls').addEventListener('click', () => {
    const type = document.getElementById('ls-type').value;
    const liveWt = parseFloat(document.getElementById('ls-wt').value) || 0;
    const dressPct = parseFloat(document.getElementById('ls-dress').value) || 50;
    const animalCost = parseFloat(document.getElementById('ls-cost').value) || 0;
    const retailRate = parseFloat(document.getElementById('ls-retail').value) || 0;
    const byProductVal = parseFloat(document.getElementById('ls-byprod').value) || 0;

    const dressedMeatKg = liveWt * (dressPct / 100);
    const meatRetailVal = dressedMeatKg * retailRate;
    const grossRevenue = meatRetailVal + byProductVal;
    const netProfit = grossRevenue - animalCost;
    const profitMargin = animalCost > 0 ? (netProfit / animalCost) * 100 : 0;
    const liveCostPerKg = liveWt > 0 ? (animalCost / liveWt) : 0;

    document.getElementById('ls-meat-wt').textContent = `${dressedMeatKg.toFixed(1)} KG Meat (${dressPct}% dressing)`;
    document.getElementById('ls-live-cost').textContent = `₹${liveCostPerKg.toFixed(1)} / KG live`;
    document.getElementById('ls-meat-val').textContent = formatCurrency(meatRetailVal);
    document.getElementById('ls-byprod-val').textContent = formatCurrency(byProductVal);
    document.getElementById('ls-gross-rev').textContent = formatCurrency(grossRevenue);
    document.getElementById('ls-profit').textContent = `${netProfit >= 0 ? '+' : '−'}${formatCurrency(Math.abs(netProfit))}`;
    document.getElementById('ls-profit').style.color = netProfit >= 0 ? 'var(--success)' : 'var(--danger)';
    document.getElementById('ls-margin').textContent = `${profitMargin.toFixed(1)}%`;
    document.getElementById('ls-output').style.display = 'flex';

    saveHistory(`Livestock: ${liveWt}kg ${type}`, `${dressedMeatKg.toFixed(1)}kg Meat -> Profit: ${formatCurrency(netProfit)} (${profitMargin.toFixed(1)}%)`);

    const summary = `🐑 Livestock Meat Yield:\nAnimal: ${type.toUpperCase()} (Live: ${liveWt} KG)\nDressing: ${dressPct}%\nClean Meat: ${dressedMeatKg.toFixed(1)} KG\nPurchase Cost: ${formatCurrency(animalCost)}\nGross Sales: ${formatCurrency(grossRevenue)}\nNet Profit: ${formatCurrency(netProfit)} (${profitMargin.toFixed(1)}%)`;
    document.getElementById('ls-copy').onclick = () => copyText(summary);
    document.getElementById('ls-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 6. LAYOUT PLOTTING & ROAD DEDUCTION
// ===================================================================
function renderLayoutTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🛣️ లేఅవుట్ ప్లాటింగ్ & రోడ్ల మినహాయింపు (Layout Plotting)' : '🛣️ Real Estate Layout Plotting & Road Deduction'}</h3>
        <p>${isTe ? 'DTCP / HMDA నిబంధనల ప్రకారం 30%-40% రోడ్లు & పార్కుల మినహాయింపు పోను నికర ప్లాట్ల సంఖ్య & ప్రాజెక్ట్ లాభం.' : 'Net usable residential plottable area after HMDA/DTCP 30%-40% road & park space deductions.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మొత్తం స్థలం ఎకరాలు (Acres):' : 'Total Land (Acres):'}</label>
          <input type="number" id="ly-acres" class="form-control" value="2">
        </div>
        <div class="form-group">
          <label>${isTe ? 'అదనపు గుంటలు (Guntas):' : 'Additional Guntas (0-39):'}</label>
          <input type="number" id="ly-guntas" class="form-control" value="0">
        </div>
        <div class="form-group">
          <label>${isTe ? 'ప్లాట్ సైజు (Plot Size Sq. Yd):' : 'Preferred Plot Size (Gajam):'}</label>
          <select id="ly-plotsize" class="select-control">
            <option value="150">150 Sq. Yds (30 x 45)</option>
            <option value="200" selected>200 Sq. Yds (36 x 50)</option>
            <option value="267">267 Sq. Yds (40 x 60)</option>
            <option value="300">300 Sq. Yds</option>
          </select>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'రోడ్ల మినహాయింపు (% Roads):' : 'Roads Deduction %:'}</label>
          <input type="number" step="0.5" id="ly-roads" class="form-control" value="30">
        </div>
        <div class="form-group">
          <label>${isTe ? 'పార్కులు & ఓపెన్ స్పేస్ (% Parks):' : 'Parks & Open Space %:'}</label>
          <input type="number" step="0.5" id="ly-parks" class="form-control" value="10">
        </div>
        <div class="form-group">
          <label>${isTe ? 'యుటిలిటీస్ / సోషల్ (% Utilities):' : 'Utilities & Social %:'}</label>
          <input type="number" step="0.5" id="ly-util" class="form-control" value="2.5">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'భూమి కొనుగోలు ఖర్చు (₹/Acre):' : 'Land Cost (₹ per Acre):'}</label>
          <input type="number" id="ly-landcost" class="form-control" value="8000000">
        </div>
        <div class="form-group">
          <label>${isTe ? 'అభివృద్ధి ఖర్చు (₹/Sq. Yd Dev):' : 'Dev Cost (₹/Sq. Yd):'}</label>
          <input type="number" id="ly-devcost" class="form-control" value="1500">
        </div>
        <div class="form-group">
          <label>${isTe ? 'ప్లాట్ అమ్మకపు రేటు (₹/Sq. Yd Sale):' : 'Selling Rate (₹/Sq. Yd):'}</label>
          <input type="number" id="ly-salerate" class="form-control" value="12500">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-ly">
        <span>⚡</span> ${isTe ? 'ప్లాట్ల విస్తీర్ణం & ప్రాజెక్ట్ లాభం లెక్కించు' : 'Calculate Usable Plots & Project ROI'}
      </button>

      <div class="output-card" id="ly-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం అమ్మదగిన నికర ప్లాట్లు' : 'Total Usable Residential Plots'}</span>
          <span class="output-hero-val" id="ly-plot-count">0 Plots</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'స్థూల విస్తీర్ణం (Gross Gajalu)' : 'Gross Land Area'}</span>
            <span class="breakdown-val" id="ly-gross-gajam">0 Gajalu</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం మినహాయింపు (% Deduction)' : 'Total Public Deductions'}</span>
            <span class="breakdown-val" id="ly-ded-pct">0%</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నికర అమ్మదగిన విస్తీర్ణం' : 'Net Plottable Gajalu'}</span>
            <span class="breakdown-val" id="ly-net-gajam">0 Gajalu</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం ప్రాజెక్ట్ ఖర్చు (Land + Dev)' : 'Total Project Investment'}</span>
            <span class="breakdown-val" id="ly-invest">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం ప్లాట్ల సేల్స్ రాబడి' : 'Gross Sales Revenue'}</span>
            <span class="breakdown-val" id="ly-sales">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నికర డెవలపర్ లాభం (Net Profit & ROI)' : 'Net Profit & ROI %'}</span>
            <span class="breakdown-val" id="ly-profit" style="color:var(--success);">₹0 (0% ROI)</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="ly-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ly-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-ly').addEventListener('click', () => {
    const acres = parseFloat(document.getElementById('ly-acres').value) || 0;
    const guntas = parseFloat(document.getElementById('ly-guntas').value) || 0;
    const plotSize = parseFloat(document.getElementById('ly-plotsize').value) || 200;
    const roadsPct = readNumberOrDefault('ly-roads', 30);
    const parksPct = readNumberOrDefault('ly-parks', 10);
    const utilPct = readNumberOrDefault('ly-util', 2.5);

    const landCostPerAcre = parseFloat(document.getElementById('ly-landcost').value) || 0;
    const devCostPerSqYd = parseFloat(document.getElementById('ly-devcost').value) || 0;
    const saleRatePerSqYd = parseFloat(document.getElementById('ly-salerate').value) || 0;

    const { acres: totalAcres, sqYd: grossGajam } = telanganaLandArea(acres, guntas);
    const totalDedPct = roadsPct + parksPct + utilPct;
    if (!Number.isFinite(grossGajam) || acres < 0 || guntas < 0 || plotSize <= 0 ||
        [roadsPct, parksPct, utilPct].some((rate) => rate < 0) || totalDedPct > 100) {
      document.getElementById('ly-output').style.display = 'none';
      showToast(isTe ? 'విస్తీర్ణం, ప్లాట్ పరిమాణం, తగ్గింపులను తనిఖీ చేయండి.' : 'Check the area, plot size and deductions (0% to 100% in total).');
      return;
    }
    const netGajam = grossGajam * (1 - (totalDedPct / 100));
    const plotCount = Math.floor(netGajam / plotSize);

    const totalLandCost = totalAcres * landCostPerAcre;
    const totalDevCost = grossGajam * devCostPerSqYd;
    const totalInvestment = totalLandCost + totalDevCost;
    const totalSales = netGajam * saleRatePerSqYd;
    const netProfit = totalSales - totalInvestment;
    const roi = totalInvestment > 0 ? (netProfit / totalInvestment) * 100 : 0;

    document.getElementById('ly-plot-count').textContent = `${plotCount} Plots (${plotSize} Sq. Yds each)`;
    document.getElementById('ly-gross-gajam').textContent = `${grossGajam.toLocaleString()} Gajalu (${totalAcres.toFixed(2)}A)`;
    document.getElementById('ly-ded-pct').textContent = `${totalDedPct.toFixed(1)}% (${(grossGajam * totalDedPct / 100).toFixed(0)} Gajalu Roads/Parks)`;
    document.getElementById('ly-net-gajam').textContent = `${Math.round(netGajam).toLocaleString()} Gajalu (${(100 - totalDedPct).toFixed(1)}%)`;
    document.getElementById('ly-invest').textContent = formatCurrency(totalInvestment);
    document.getElementById('ly-sales').textContent = formatCurrency(totalSales);
    document.getElementById('ly-profit').textContent = `${formatCurrency(netProfit)} (${roi.toFixed(1)}% ROI)`;
    document.getElementById('ly-profit').style.color = netProfit >= 0 ? 'var(--success)' : 'var(--danger)';
    document.getElementById('ly-output').style.display = 'flex';

    saveHistory(`Layout: ${totalAcres.toFixed(2)}A -> ${plotCount} Plots`, `Net Profit: ${formatCurrency(netProfit)} (${roi.toFixed(1)}% ROI)`);

    const summary = `🛣️ Layout Plotting Breakdown:\nLand Area: ${totalAcres.toFixed(2)} Acres (${grossGajam.toLocaleString()} Gajalu)\nRoads/Parks Deduction: ${totalDedPct.toFixed(1)}%\nNet Sellable Area: ${Math.round(netGajam).toLocaleString()} Gajalu\nTotal Plots: ${plotCount} plots (${plotSize} sq yd)\nTotal Project Cost: ${formatCurrency(totalInvestment)}\nProjected Sales: ${formatCurrency(totalSales)}\nNet Profit: ${formatCurrency(netProfit)} (ROI: ${roi.toFixed(1)}%)`;
    document.getElementById('ly-copy').onclick = () => copyText(summary);
    document.getElementById('ly-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 11. DEDICATED POST OFFICE 5-YEAR RD CALCULATOR
function renderPostOfficeTool(container, isTe) {
  renderPostOfficeRDTool(container, isTe);
}

function renderPostOfficeRDTool(container, isTe) {
  const poCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.postOfficeRd) || { interestPct: 6.7, tenureMonths: 60, loanEligiblePct: 50 };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '📮 పోస్ట్ ఆఫీస్ 5-ఏళ్ళ RD లెక్కింపు' : '📮 Post Office 5-Year RD Calculator'}</h3>
        <p>${isTe ? 'నేషనల్ సేవింగ్స్ 5 ఏళ్ల రికరింగ్ డిపాజిట్ (6.7% త్రైమాసిక చక్రవడ్డీ), గ్యారెంటీడ్ రాబడి & లోన్ సదుపాయం.' : 'National Savings 5-Year Recurring Deposit (6.7% quarterly compounded) with government guaranteed sovereign safety.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'నెలవారీ డిపాజిట్ (Monthly ₹):' : 'Monthly Deposit (₹):'}</label>
          <input type="number" id="po-amt" class="form-control" value="5000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('po-amt', '1000', this)">₹1k</button>
            <button type="button" class="preset-pill" onclick="setPreset('po-amt', '2000', this)">₹2k</button>
            <button type="button" class="preset-pill active" onclick="setPreset('po-amt', '5000', this)">₹5k</button>
            <button type="button" class="preset-pill" onclick="setPreset('po-amt', '10000', this)">₹10k</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'వడ్డీ రేటు (% p.a. - Govt Rate):' : 'Interest Rate (% p.a.):'}</label>
          <input type="number" step="0.1" id="po-rate" class="form-control" value="${poCfg.interestPct}">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('po-rate', '6.5', this)">6.5%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('po-rate', '${poCfg.interestPct}', this)">${poCfg.interestPct}% (Govt)</button>
            <button type="button" class="preset-pill" onclick="setPreset('po-rate', '7.0', this)">7.0%</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'కాలపరిమితి:' : 'Tenure (Fixed):'}</label>
          <input type="text" class="form-control" value="5 Years (60 Months)" readonly style="background:var(--bg-card-alt);">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-pord"><span>⚡</span> ${isTe ? 'పోస్ట్ ఆఫీస్ మెచ్యూరిటీ లెక్కించు' : 'Calculate Post Office RD Maturity'}</button>

      <div class="output-card" id="po-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం మెచ్యూరిటీ రాబడి (Final Maturity Corpus)' : 'Final Maturity Corpus'}</span>
          <span class="output-hero-val" id="po-maturity">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Total Amount Deposited</span><span class="breakdown-val" id="po-invested">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Total Interest Earned</span><span class="breakdown-val" id="po-interest">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Quarterly Compounding Rate</span><span class="breakdown-val" id="po-rate-disp">6.7% p.a.</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Loan Facility (50% after 1 yr)</span><span class="breakdown-val" id="po-loan">₹0</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="po-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="po-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-pord').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('po-amt').value) || 0;
    const rate = parseFloat(document.getElementById('po-rate').value) || 6.7;

    if (P <= 0) return alert('Please enter valid monthly deposit.');

    // 5 years = 60 months, quarterly compounding
    const n = 60;
    const r = rate / 100;
    let maturity = 0;

    for (let m = 1; m <= n; m++) {
      const remainingMonths = n - m + 1;
      maturity += P * Math.pow(1 + (r / 4), 4 * (remainingMonths / 12));
    }

    const totalInvested = P * 60;
    const totalInterest = maturity - totalInvested;
    const loanEligible = (P * 12) * 0.5;

    document.getElementById('po-maturity').textContent = formatCurrency(maturity);
    document.getElementById('po-invested').textContent = formatCurrency(totalInvested);
    document.getElementById('po-interest').textContent = `+${formatCurrency(totalInterest)}`;
    document.getElementById('po-rate-disp').textContent = `${rate}% p.a.`;
    document.getElementById('po-loan').textContent = `Up to ${formatCurrency(loanEligible)}`;
    document.getElementById('po-output').style.display = 'flex';

    saveHistory(`PO RD: ${formatCurrency(P)}/mo (5y)`, formatCurrency(maturity));

    const summary = `📮 AgroCalc - Post Office 5-Year RD Report:\n` +
      `-----------------------------------\n` +
      `Monthly Deposit: ${formatCurrency(P)} / month\n` +
      `Duration: 5 Years (60 Months)\n` +
      `Interest Rate: ${rate}% p.a. (Quarterly Compounding)\n` +
      `Total Deposited: ${formatCurrency(totalInvested)}\n` +
      `Total Interest Earned: +${formatCurrency(totalInterest)}\n` +
      `👉 Final Maturity Corpus: ${formatCurrency(maturity)}\n` +
      `Loan Eligibility (after 1 yr): Up to ${formatCurrency(loanEligible)}\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('po-copy').onclick = () => copyText(summary);
    document.getElementById('po-share').onclick = () => shareWhatsApp(summary);
  });
}

// 12. DEDICATED SUKANYA SAMRIDDHI YOJANA (SSY) WEALTH PLANNER
function renderSsyTool(container, isTe) {
  const ssyCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.ssy) || { interestPct: 8.2, minAnnualInr: 250, maxAnnualInr: 150000 };
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '👧 సుకన్య సమృద్ధి యోజన (SSY) సంపద ప్లానర్' : '👧 Sukanya Samriddhi Yojana (SSY) Wealth Planner'}</h3>
        <p>${isTe ? 'ఆడపిల్లల బంగారు భవిష్యత్తు కోసం కేంద్ర ప్రభుత్వ పథకం (8.2% వార్షిక చక్రవడ్డీ, 80C పన్ను మినహాయింపు & 21 ఏళ్ల మెచ్యూరిటీ సంపద).' : 'Central Govt girl-child scheme: 8.2% annual compound interest, Section 80C tax exemption, and huge 21-year maturity wealth.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'వార్షిక డిపాజిట్ (Yearly Deposit ₹):' : 'Yearly Deposit (₹):'}</label>
          <input type="number" id="ssy-amt" class="form-control" value="50000" min="250" max="150000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ssy-amt', '25000', this)">₹25k</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ssy-amt', '50000', this)">₹50k</button>
            <button type="button" class="preset-pill" onclick="setPreset('ssy-amt', '100000', this)">₹1 Lakh</button>
            <button type="button" class="preset-pill" onclick="setPreset('ssy-amt', '150000', this)">₹1.5L (Max)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'పాప ప్రస్తుత వయస్సు (0-10 Yrs):' : 'Girl Child Age (0-10 Yrs):'}</label>
          <input type="number" id="ssy-age" class="form-control" value="2" min="0" max="10">
        </div>
        <div class="form-group">
          <label>${isTe ? 'వడ్డీ రేటు (% p.a. - Govt Rate):' : 'Interest Rate (% p.a.):'}</label>
          <input type="number" step="0.1" id="ssy-rate" class="form-control" value="${ssyCfg.interestPct}">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ssy-rate', '8.0', this)">8.0%</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ssy-rate', '${ssyCfg.interestPct}', this)">${ssyCfg.interestPct}% (Govt)</button>
            <button type="button" class="preset-pill" onclick="setPreset('ssy-rate', '8.4', this)">8.4%</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-ssy"><span>⚡</span> ${isTe ? 'సుకన్య మెచ్యూరిటీ సంపద లెక్కించు' : 'Calculate SSY Maturity Wealth'}</button>

      <div class="output-card" id="ssy-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? '21 ఏళ్లకు పన్నులేని మొత్తం మెచ్యూరిటీ నిధి' : 'Tax-Free Maturity Corpus (at Age 21)'}</span>
          <span class="output-hero-val" id="ssy-maturity">₹0</span>
        </div>
        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">Total Invested (15 Years)</span><span class="breakdown-val" id="ssy-invested">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Total Compound Interest</span><span class="breakdown-val" id="ssy-interest">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Deposit Period</span><span class="breakdown-val">15 Years (Fixed)</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Maturity Period</span><span class="breakdown-val">21 Years from start</span></div>
          <div class="breakdown-item"><span class="breakdown-label">50% Education Withdrawal (at 18)</span><span class="breakdown-val" id="ssy-edu">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">Tax Status</span><span class="breakdown-val" style="color:#10b981;">100% Tax Free (EEE)</span></div>
        </div>
        <div class="output-actions-row">
          <button class="btn-copy" id="ssy-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ssy-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-ssy').addEventListener('click', () => {
    const P = parseFloat(document.getElementById('ssy-amt').value) || 0;
    const age = parseFloat(document.getElementById('ssy-age').value) || 2;
    const rate = parseFloat(document.getElementById('ssy-rate').value) || 8.2;

    if (P <= 0) return alert('Please enter annual deposit.');

    // SSY rules: Deposits made for 15 years.
    // Account matures 21 years from opening date.
    // Years 1 to 15: Add yearly deposit P and compound at rate.
    // Years 16 to 21: No deposits added, accumulated balance continues to compound at rate.
    const r = rate / 100;
    let balance = 0;
    let balAt18 = 0;

    for (let yr = 1; yr <= 21; yr++) {
      if (yr <= 15) {
        balance += P;
      }
      balance = balance * (1 + r);
      if (yr === (18 - age) || yr === 16) {
        balAt18 = balance;
      }
    }

    const totalInvested = P * 15;
    const totalInterest = balance - totalInvested;
    const eduWithdrawal = (balAt18 || balance) * 0.5;

    document.getElementById('ssy-maturity').textContent = formatCurrency(balance);
    document.getElementById('ssy-invested').textContent = formatCurrency(totalInvested);
    document.getElementById('ssy-interest').textContent = `+${formatCurrency(totalInterest)}`;
    document.getElementById('ssy-edu').textContent = `Up to ${formatCurrency(eduWithdrawal)}`;
    document.getElementById('ssy-output').style.display = 'flex';

    saveHistory(`SSY: ${formatCurrency(P)}/yr (21y)`, formatCurrency(balance));

    const summary = `👧 AgroCalc - Sukanya Samriddhi Yojana (SSY) Plan:\n` +
      `-----------------------------------\n` +
      `Girl Child Age: ${age} Years | Yearly Deposit: ${formatCurrency(P)} / yr\n` +
      `Deposit Period: 15 Years | Total Deposited: ${formatCurrency(totalInvested)}\n` +
      `Interest Rate: ${rate}% p.a. (Compounded Annually)\n` +
      `Total Compound Interest Earned: +${formatCurrency(totalInterest)}\n` +
      `👉 Final Tax-Free Corpus at 21 Yrs: ${formatCurrency(balance)}\n` +
      `Eligible 50% Higher Education Withdrawal (at 18): Up to ${formatCurrency(eduWithdrawal)}\n` +
      `Tax Benefit: 100% Tax Free under Sec 80C (EEE status)\n` +
      `-----------------------------------\n` +
      `📲 Calculated on AgroCalc`;
    document.getElementById('ssy-copy').onclick = () => copyText(summary);
    document.getElementById('ssy-share').onclick = () => shareWhatsApp(summary);
  });
}


// ===================================================================
// 8. WHOLESALE MULTI-BUY DEAL CHECKER ("3 for ₹199")
// ===================================================================
function renderMultiBuyTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🏷️ మల్టీ-బై ఆఫర్ చెక్ ("3 for ₹199" vs సింగిల్ ధర)' : '🏷️ Wholesale Multi-Buy Deal Checker ("3 for ₹199")'}</h3>
        <p>${isTe ? 'షాపింగ్ ఆఫర్లలో నిజమైన ఆదా ఎంత? కాంబో ప్యాక్ vs విడిగా కొంటే ఏది లాభమో క్షణాల్లో తెలుసుకోండి.' : 'Check true savings on bundle offers ("3 for ₹199", "Buy 1 Get 1", or pack sizes) vs regular piece price.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ఆఫర్ రకం (Offer Type):' : 'Offer Deal Type:'}</label>
          <select id="mb-type" class="select-control">
            <option value="bundle" selected>${isTe ? 'కాంబో ప్యాక్ (Bundle: N items for ₹X)' : 'Bundle Combo (e.g. 3 for ₹199)'}</option>
            <option value="bogo">${isTe ? 'బై X గెట్ Y (Buy 1 Get 1 Free / 50% Off)' : 'Buy X Get Y (Free / % Off)'}</option>
            <option value="weight">${isTe ? 'సైజుల పోలిక (250g vs 1kg Pack Size)' : 'Pack Size Comparison (g/ml vs Price)'}</option>
          </select>
        </div>

        <div class="form-group" id="mb-f1-group">
          <label id="mb-f1-label">${isTe ? 'కాంబోలో వస్తువుల సంఖ్య (Pack Quantity):' : 'Number of Items in Deal:'}</label>
          <input type="number" id="mb-f1" class="form-control" value="3">
        </div>

        <div class="form-group" id="mb-f2-group">
          <label id="mb-f2-label">${isTe ? 'కాంబో ఆఫర్ ధర (Combo Deal Price ₹):' : 'Combo Deal Price (₹):'}</label>
          <input type="number" id="mb-f2" class="form-control" value="199">
        </div>
      </div>

      <div class="form-grid-2" id="mb-extra-row">
        <div class="form-group" id="mb-f3-group">
          <label id="mb-f3-label">${isTe ? 'విడిగా ఒక్కో వస్తువు సాధారణ ధర (Single Price ₹):' : 'Regular Price Per Single Item (₹):'}</label>
          <input type="number" id="mb-f3" class="form-control" value="75">
        </div>
        <div class="form-group" id="mb-f4-group">
          <label id="mb-f4-label">${isTe ? 'వస్తువు పేరు (Item Name):' : 'Item Description:'}</label>
          <input type="text" id="mb-f4" class="form-control" value="Bath Soap (125g)">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-mb">
        <span>⚡</span> ${isTe ? 'నిజమైన ఆదా లెక్కించు' : 'Check Real Savings & Per-Unit Cost'}
      </button>

      <div class="output-card" id="mb-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'నిజమైన ఆదా సిఫార్సు (Deal Verdict)' : 'Deal Verdict & Recommendation'}</span>
          <span class="output-hero-val" id="mb-verdict">--</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'కాంబోలో ఒక్కో పీస్ ధర' : 'Effective Price Per Unit'}</span>
            <span class="breakdown-val" id="mb-eff-price">₹0 / piece</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'విడిగా కొంటే అయ్యే ఖర్చు' : 'Cost at Regular Price'}</span>
            <span class="breakdown-val" id="mb-reg-cost">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ఆదా అయిన నగదు (Net Saved)' : 'Net Money Saved'}</span>
            <span class="breakdown-val" id="mb-saved" style="color:var(--success);">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'నిజమైన డిస్కౌంట్ శాతం' : 'Real Discount %'}</span>
            <span class="breakdown-val" id="mb-disc-pct">0%</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="mb-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="mb-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('mb-type').addEventListener('change', (e) => {
    const t = e.target.value;
    const l1 = document.getElementById('mb-f1-label');
    const l2 = document.getElementById('mb-f2-label');
    const l3 = document.getElementById('mb-f3-label');
    const f1 = document.getElementById('mb-f1');
    const f2 = document.getElementById('mb-f2');
    const f3 = document.getElementById('mb-f3');

    if (t === 'bundle') {
      l1.textContent = isTe ? 'కాంబోలో వస్తువుల సంఖ్య:' : 'Number of Items in Deal:';
      l2.textContent = isTe ? 'కాంబో ఆఫర్ ధర (₹):' : 'Combo Deal Price (₹):';
      l3.textContent = isTe ? 'విడిగా ఒక్కో వస్తువు సాధారణ ధర (₹):' : 'Regular Single Item Price (₹):';
      f1.value = '3';
      f2.value = '199';
      f3.value = '75';
    } else if (t === 'bogo') {
      l1.textContent = isTe ? 'కొనాల్సిన వస్తువులు (Buy X):' : 'Buy Quantity (X):';
      l2.textContent = isTe ? 'ఉచితంగా వచ్చేవి (Get Y Free):' : 'Free Quantity (Y):';
      l3.textContent = isTe ? 'ఒక్కో వస్తువు సాధారణ ధర (₹):' : 'Regular Price Per Unit (₹):';
      f1.value = '1';
      f2.value = '1';
      f3.value = '250';
    } else if (t === 'weight') {
      l1.textContent = isTe ? 'చిన్న ప్యాక్ బరువు (grams/ml):' : 'Small Pack Size (g/ml):';
      l2.textContent = isTe ? 'చిన్న ప్యాక్ ధర (₹):' : 'Small Pack Price (₹):';
      l3.textContent = isTe ? 'పెద్ద ప్యాక్ ధర (₹ for 1000g):' : 'Large Pack Price (₹):';
      f1.value = '250';
      f2.value = '85';
      f3.value = '290';
    }
  });

  document.getElementById('btn-run-mb').addEventListener('click', () => {
    const type = document.getElementById('mb-type').value;
    const v1 = parseFloat(document.getElementById('mb-f1').value) || 1;
    const v2 = parseFloat(document.getElementById('mb-f2').value) || 0;
    const v3 = parseFloat(document.getElementById('mb-f3').value) || 0;

    let effPrice = 0;
    let regCost = 0;
    let saved = 0;
    let discPct = 0;
    let verdict = '';

    if (type === 'bundle') {
      effPrice = v2 / v1;
      regCost = v1 * v3;
      saved = regCost - v2;
      discPct = regCost > 0 ? (saved / regCost) * 100 : 0;
      verdict = saved > 0
        ? (isTe ? `🎉 లాభదాయకం! మీరు ₹${saved.toFixed(0)} (${discPct.toFixed(1)}%) ఆదా చేస్తారు` : `🎉 Great Deal! You save ₹${saved.toFixed(0)} (${discPct.toFixed(1)}%)`)
        : (isTe ? `⚠️ ఆఫర్ మోసం! విడిగా కొంటేనే మేలు` : `⚠️ No Savings! Regular price is same or cheaper`);
    } else if (type === 'bogo') {
      const totalItems = v1 + v2;
      const totalPaid = v1 * v3;
      effPrice = totalPaid / totalItems;
      regCost = totalItems * v3;
      saved = regCost - totalPaid;
      discPct = regCost > 0 ? (saved / regCost) * 100 : 0;
      verdict = isTe ? `🎉 Buy ${v1} Get ${v2}: ఒక్కో పీస్ అసలు ధర ₹${effPrice.toFixed(1)} (${discPct.toFixed(0)}% ఆఫ్)` : `🎉 Effective ${discPct.toFixed(0)}% OFF (Only ₹${effPrice.toFixed(1)} / piece)`;
    } else if (type === 'weight') {
      const costPer100gSmall = (v2 / v1) * 100;
      const costPer100gLarge = (v3 / 1000) * 100;
      effPrice = costPer100gSmall;
      regCost = costPer100gLarge * (v1 / 100);
      saved = (costPer100gSmall - costPer100gLarge) * 10;
      discPct = costPer100gSmall > 0 ? Math.abs((costPer100gSmall - costPer100gLarge) / costPer100gSmall) * 100 : 0;
      verdict = costPer100gLarge < costPer100gSmall
        ? (isTe ? `📦 పెద్ద ప్యాక్ కొనడమే లాభం! 100 గ్రాములకు ₹${(costPer100gSmall - costPer100gLarge).toFixed(1)} ఆదా` : `📦 Buy Large Pack! Cheaper by ${discPct.toFixed(1)}%`)
        : (isTe ? `📦 చిన్న ప్యాకే చౌక! పెద్ద ప్యాక్‌లో ఎక్కువ ధర ఉంది` : `📦 Small Pack is Cheaper! Large pack is overpriced`);
    }

    document.getElementById('mb-verdict').textContent = verdict;
    document.getElementById('mb-eff-price').textContent = `₹${effPrice.toFixed(2)} / unit`;
    document.getElementById('mb-reg-cost').textContent = formatCurrency(regCost);
    document.getElementById('mb-saved').textContent = saved >= 0 ? `+${formatCurrency(saved)}` : `-${formatCurrency(Math.abs(saved))}`;
    document.getElementById('mb-saved').style.color = saved >= 0 ? 'var(--success)' : 'var(--danger)';
    document.getElementById('mb-disc-pct').textContent = `${discPct.toFixed(1)}%`;
    document.getElementById('mb-output').style.display = 'flex';

    saveHistory(`Multi-Buy Check: ${v1} for ₹${v2}`, `${verdict}`);

    const summary = `🏷️ Multi-Buy Deal Check:\nDeal: ${v1} items for ₹${v2}\nSingle regular price: ₹${v3}\nEffective per unit: ₹${effPrice.toFixed(2)}\nNet Money Saved: ${formatCurrency(saved)} (${discPct.toFixed(1)}%)\nVerdict: ${verdict}`;
    document.getElementById('mb-copy').onclick = () => copyText(summary);
    document.getElementById('mb-share').onclick = () => shareWhatsApp(summary);
  });
}


// ===================================================================
// 9. JOINT LAND PARTITION & FAMILY SHARES (వారసత్వ భూమి వాటాల పంపకం)
// ===================================================================
function renderLandPartitionTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '👨‍👩‍👦 వారసత్వ భూమి వాటాల పంపకం & పరిహారం (Joint Land Partition)' : '👨‍👩‍👦 Joint Land Partition & Family Shares Calculator'}</h3>
        <p>${isTe ? 'అన్నదమ్ములు/వారసుల మధ్య వ్యవసాయ భూమి లేదా ప్లాట్ల సమాన పంపకం, రోడ్డు ముఖభాగం (Frontage) మరియు ముందు/వెనుక ప్లాట్ల నగదు పరిహారం.' : 'Divide family land among heirs/brothers with road frontage allocation and front vs back plot cash compensation.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మొత్తం భూమి ఎకరాలు (Acres):' : 'Total Land (Acres):'}</label>
          <input type="number" id="lp-acres" class="form-control" value="4">
        </div>
        <div class="form-group">
          <label>${isTe ? 'అదనపు గుంటలు (Guntas):' : 'Additional Guntas (0-39):'}</label>
          <input type="number" id="lp-guntas" class="form-control" value="20">
        </div>
        <div class="form-group">
          <label>${isTe ? 'వాటాదారుల సంఖ్య (Number of Heirs/Shares):' : 'Number of Heirs / Shares:'}</label>
          <input type="number" id="lp-shares" class="form-control" value="3" min="1">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('lp-shares').value='2'">2 Shares</button>
            <button class="preset-pill" onclick="document.getElementById('lp-shares').value='3'">3 Shares</button>
            <button class="preset-pill" onclick="document.getElementById('lp-shares').value='4'">4 Shares</button>
            <button class="preset-pill" onclick="document.getElementById('lp-shares').value='5'">5 Shares</button>
          </div>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'రోడ్డు ముఖభాగం వెడల్పు (Total Road Frontage Feet):' : 'Total Road Frontage (Feet):'}</label>
          <input type="number" id="lp-road" class="form-control" value="120">
        </div>
        <div class="form-group">
          <label>${isTe ? 'రోడ్డు వైపు ప్లాట్ రేటు (Front Plot Rate ₹/Gajam):' : 'Front Plot Rate (₹/Sq. Yd):'}</label>
          <input type="number" id="lp-fr-rate" class="form-control" value="15000">
        </div>
        <div class="form-group">
          <label>${isTe ? 'వెనుక ప్లాట్ రేటు (Back Plot Rate ₹/Gajam):' : 'Back Plot Rate (₹/Sq. Yd):'}</label>
          <input type="number" id="lp-bk-rate" class="form-control" value="9000">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-lp">
        <span>⚡</span> ${isTe ? 'భూమి వాటాలు & నగదు పరిహారం లెక్కించు' : 'Calculate Shares & Cash Compensation'}
      </button>

      <div class="output-card" id="lp-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'ఒక్కొక్కరికి వచ్చే సమాన విస్తీర్ణం (Per Share Area)' : 'Area Per Share (Equal Share)'}</span>
          <span class="output-hero-val" id="lp-share-hero">0 Guntas</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'మొత్తం స్థూల భూమి' : 'Total Gross Land'}</span>
            <span class="breakdown-val" id="lp-tot-land">0 Acres</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ఒక్కొక్కరి వాటా (గజాల్లో)' : 'Per Share (Gajalu)'}</span>
            <span class="breakdown-val" id="lp-share-gajam">0 Gajalu</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'వాటా (ఎకరాలు, గుంటలు)' : 'Per Share (Acres and Guntas)'}</span>
            <span class="breakdown-val" id="lp-share-acres-guntas"></span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'రోడ్డు ముఖభాగం (Frontage)' : 'Road Frontage / Share'}</span>
            <span class="breakdown-val" id="lp-share-front">0 Feet</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ముందు ప్లాట్ విలువ' : 'Front Plot Total Value'}</span>
            <span class="breakdown-val" id="lp-fr-val">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'వెనుక ప్లాట్ విలువ' : 'Back Plot Total Value'}</span>
            <span class="breakdown-val" id="lp-bk-val">₹0</span>
          </div>
          <div class="breakdown-item">
            <span class="breakdown-label">${isTe ? 'ముందు వాటాదారు చెల్లించాల్సిన పరిహారం' : 'Cash Compensation to Back Share'}</span>
            <span class="breakdown-val" id="lp-comp-cash" style="color:var(--success);">₹0</span>
          </div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="lp-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="lp-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-lp').addEventListener('click', () => {
    const acres = parseFloat(document.getElementById('lp-acres').value) || 0;
    const guntas = parseFloat(document.getElementById('lp-guntas').value) || 0;
    const shares = document.getElementById('lp-shares').valueAsNumber;
    const roadFront = parseFloat(document.getElementById('lp-road').value) || 0;
    const frRate = parseFloat(document.getElementById('lp-fr-rate').value) || 0;
    const bkRate = parseFloat(document.getElementById('lp-bk-rate').value) || 0;

    const { guntas: totalGuntas, sqYd: totalGajam, acreGuntas } = telanganaLandArea(acres, guntas);
    if (!Number.isSafeInteger(shares) || shares < 1 || acres < 0 || guntas < 0 || roadFront < 0 ||
        frRate < 0 || bkRate < 0 || !Number.isFinite(totalGajam * Math.max(9, frRate, bkRate))) {
      document.getElementById('lp-output').style.display = 'none';
      showToast(isTe ? 'భూమి కొలతలు, ధరలు, వాటాల సంఖ్యను తనిఖీ చేయండి.' : 'Check land measurements, rates, and the whole number of shares.');
      return;
    }
    const shareGuntas = totalGuntas / shares;
    const shareGajam = totalGajam / shares;
    const shareFrontage = roadFront > 0 ? (roadFront / shares) : 0;

    const frontVal = shareGajam * frRate;
    const backVal = shareGajam * bkRate;
    const diff = Math.max(0, frontVal - backVal);
    const compensation = diff / 2;
    const extraGajam = bkRate > 0 ? (compensation / bkRate) : 0;

    const decimal = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const roundedShareGuntas = Math.round(shareGuntas * 100) / 100;
    const shareAcresPart = Math.floor(roundedShareGuntas / acreGuntas);
    const shareGuntasPart = decimal.format(roundedShareGuntas % acreGuntas);
    const mixedShare = `${shareAcresPart} ac ${shareGuntasPart} guntas`;
    const shareYards = `${decimal.format(shareGajam)} sq yd`;
    const shareArea = `${shareYards} (${decimal.format(shareGajam * 9)} sq ft)`;
    const totalArea = `${acres} ac ${guntas} guntas (${decimal.format(totalGajam)} sq yd)`;
    const frontage = `${decimal.format(shareFrontage)} ft`;
    const frontAmount = `₹${decimal.format(frontVal)}`;
    const backAmount = `₹${decimal.format(backVal)}`;
    const cashAmount = `₹${decimal.format(compensation)}`;
    const compensationText = bkRate > 0 && compensation > 0
      ? `${cashAmount} (or +${decimal.format(extraGajam)} sq yd to back share)` : cashAmount;

    document.getElementById('lp-share-hero').textContent = shareYards;
    document.getElementById('lp-tot-land').textContent = totalArea;
    document.getElementById('lp-share-gajam').textContent = shareArea;
    document.getElementById('lp-share-acres-guntas').textContent = mixedShare;
    document.getElementById('lp-share-front').textContent = frontage;
    document.getElementById('lp-fr-val').textContent = frontAmount;
    document.getElementById('lp-bk-val').textContent = backAmount;
    document.getElementById('lp-comp-cash').textContent = compensationText;
    document.getElementById('lp-output').style.display = 'flex';

    saveHistory(`Land Partition: ${acres}A ${guntas}G / ${shares} Shares`, `Per share: ${shareArea}`);

    const summary = `Joint Land Partition\nTotal land: ${totalArea}\nShares: ${shares}\nPer share: ${shareArea} · ${mixedShare}\nRoad frontage per share: ${frontage}\nFront share value: ${frontAmount}\nBack share value: ${backAmount}\nCompensation to back share: ${compensationText}`;
    document.getElementById('lp-copy').onclick = () => copyText(summary);
    document.getElementById('lp-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 10. GOLD LOAN / GIRVI CALCULATOR (బంగారం తాకట్టు రుణం - 75% LTV)
// ===================================================================
function renderGoldLoanTool(container, isTe) {
  const glCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.goldLoan) || {
    defaultLtvPct: 75,
    ltvOptionsPct: [70, 75, 80, 85],
    defaultBankInterestPct: 9.5,
    tieredRuleNote: 'RBI Prudential Gold Loan rules apply loan-amount/purpose LTV tiers — confirm current tiers on rbi.org.in before borrowing.'
  };
  const live24k = LIVE_RATES.gold_24k_10g || 137620;
  const isVerifiedBullion = LIVE_RATES.bullionStatus === 'verified' || LIVE_RATES.bullionStatus === 'live';
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🪙 బంగారం తాకట్టు రుణం (Gold Loan / Girvi - Configurable LTV)' : '🪙 Gold Loan & Girvi Valuation Calculator'}</h3>
        <p>${isTe ? 'నగల నికర బరువు, 18K/22K నాణ్యత, RBI LTV నిబంధనల ప్రకారం గరిష్ట రుణం & నెలవారీ వడ్డీ లేదా బులెట్ రీపేమెంట్.' : 'Maximum eligible loan against gold, configurable LTV %, monthly interest vs bullet repayment, and per-gram rate.'}</p>
        <div class="source-badge-strip" style="margin-top:0.5rem;">
          <span>⚠️ ${isTe ? 'RBI గోల్డ్ లోన్ LTV నియమాలు రుణ మొత్తం ఆధారంగా స్లాబ్/టియర్లుగా మారుతాయి — rbi.org.in లో తాజా LTV స్లాబ్‌లను నిర్ధారించుకోండి.' : glCfg.tieredRuleNote}</span>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'స్థూల నగల బరువు (Gross Weight Grams):' : 'Gross Gold Weight (Grams):'}</label>
          <input type="number" step="0.01" id="gl-gross" class="form-control" value="35.0">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('gl-gross').value='16'">16g (2 Tolas)</button>
            <button class="preset-pill" onclick="document.getElementById('gl-gross').value='35'">35g</button>
            <button class="preset-pill" onclick="document.getElementById('gl-gross').value='80'">80g (10 Tolas)</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'రాళ్లు & మైనం తరుగు (Stones/Wax Deduction g):' : 'Stones & Wax Deduction (g):'}</label>
          <input type="number" step="0.01" id="gl-deduct" class="form-control" value="2.5">
        </div>

        <div class="form-group">
          <label>${isTe ? 'బంగారం నాణ్యత (Gold Purity):' : 'Gold Purity / Karat:'}</label>
          <select id="gl-pur" class="select-control">
            <option value="0.9167" selected>22 Karat (916 KDM - 91.67%)</option>
            <option value="0.8333">20 Karat (83.33%)</option>
            <option value="0.7500">18 Karat (75.00%)</option>
            <option value="0.9990">24 Karat (99.90%)</option>
          </select>
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'మార్కెట్ 24K రేటు (₹/10g):' : 'Market 24K Rate (₹/10g):'}</label>
          <input type="number" id="gl-rate" class="form-control" value="${live24k}">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('gl-rate').value='${live24k}'">Live ₹${live24k.toLocaleString()}</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'బ్యాంక్ LTV శాతం (Configurable LTV %):' : 'Loan to Value (Configurable LTV %):'}</label>
          <input type="number" id="gl-ltv" class="form-control" value="${glCfg.defaultLtvPct}">
          <div class="preset-row">
            ${glCfg.ltvOptionsPct.map((pct) => `<button type="button" class="preset-pill${pct === glCfg.defaultLtvPct ? ' active' : ''}" onclick="setPreset('gl-ltv','${pct}',this)">${pct}%</button>`).join('')}
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'వార్షిక వడ్డీ రేటు (% p.a.):' : 'Annual Interest Rate (% p.a.):'}</label>
          <input type="number" step="0.25" id="gl-int" class="form-control" value="${glCfg.defaultBankInterestPct}">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('gl-int').value='8.75'">8.75% (SBI)</button>
            <button class="preset-pill" onclick="document.getElementById('gl-int').value='9.5'">9.5% (Bank)</button>
            <button class="preset-pill" onclick="document.getElementById('gl-int').value='12.0'">12% (NBFC)</button>
          </div>
        </div>
      </div>

      <div class="form-group">
        <label>${isTe ? 'రుణ రీపేమెంట్ పద్ధతి:' : 'Repayment Scheme:'}</label>
        <select id="gl-scheme" class="select-control">
          <option value="bullet" selected>${isTe ? 'నెలవారీ వడ్డీ చెల్లింపు (Bullet: నెలకు వడ్డీ, చివర్లో అసలు)' : 'Monthly Interest Only (Principal at End)'}</option>
          <option value="emi">${isTe ? 'నెలవారీ ఈఎంఐ (Regular Monthly EMI)' : 'Regular Monthly EMI (Principal + Interest)'}</option>
        </select>
      </div>

      <button class="btn-calc-large" id="btn-run-gl">
        <span>⚡</span> ${isTe ? 'గరిష్ట గోల్డ్ లోన్ లెక్కించు' : 'Calculate Maximum Gold Loan'}
      </button>

      <div class="output-card" id="gl-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'చేతికి వచ్చే గరిష్ట రుణం (Max Eligible Loan Cash)' : 'Max Eligible Loan Amount'}</span>
          <span class="output-hero-val" id="gl-max-loan">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నికర బంగారం బరువు' : 'Net Pure Gold Weight'}</span><span class="breakdown-val" id="gl-net-wt">0 Grams</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం బంగారం మార్కెట్ విలువ' : 'Total Market Value'}</span><span class="breakdown-val" id="gl-market-val">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'గ్రాముకు బ్యాంక్ ఇచ్చే రేటు' : 'Max Loan / Gram'}</span><span class="breakdown-val" id="gl-per-gram">₹0 / g</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నెలవారీ చెల్లించాల్సిన వడ్డీ' : 'Monthly Interest'}</span><span class="breakdown-val" id="gl-mo-int" style="color:var(--danger);">₹0 / mo</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'వార్షిక మొత్తం వడ్డీ' : 'Annual Interest'}</span><span class="breakdown-val" id="gl-yr-int">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'లక్షకు నెల వడ్డీ (per ₹1 Lakh)' : 'Interest per ₹1 Lakh'}</span><span class="breakdown-val" id="gl-lakh-int">₹0 / mo</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="gl-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="gl-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-gl').addEventListener('click', () => {
    const gross = parseFloat(document.getElementById('gl-gross').value) || 0;
    const deduct = parseFloat(document.getElementById('gl-deduct').value) || 0;
    const purity = parseFloat(document.getElementById('gl-pur').value) || 0.9167;
    const rate24k = parseFloat(document.getElementById('gl-rate').value) || (LIVE_RATES.gold_24k_10g || 137620);
    const ltv = parseFloat(document.getElementById('gl-ltv').value) || 75;
    const annualInt = parseFloat(document.getElementById('gl-int').value) || 9.5;

    const netWeight = Math.max(0, gross - deduct);
    const ratePerGram24k = rate24k / 10;
    const ratePerGramPurity = ratePerGram24k * purity;
    const totalMarketVal = netWeight * ratePerGramPurity;
    const maxLoan = totalMarketVal * (ltv / 100);
    const perGramLoan = netWeight > 0 ? (maxLoan / netWeight) : 0;

    const monthlyIntRate = (annualInt / 12) / 100;
    const monthlyInterest = maxLoan * monthlyIntRate;
    const annualInterest = maxLoan * (annualInt / 100);
    const intPerLakh = 100000 * monthlyIntRate;

    document.getElementById('gl-max-loan').textContent = formatCurrency(maxLoan);
    document.getElementById('gl-net-wt').textContent = `${netWeight.toFixed(2)} g (Ded: ${deduct}g)`;
    document.getElementById('gl-market-val').textContent = formatCurrency(totalMarketVal);
    document.getElementById('gl-per-gram').textContent = `₹${Math.round(perGramLoan).toLocaleString()} / g`;
    document.getElementById('gl-mo-int').textContent = `${formatCurrency(monthlyInterest)} / mo`;
    document.getElementById('gl-yr-int').textContent = formatCurrency(annualInterest);
    document.getElementById('gl-lakh-int').textContent = `₹${Math.round(intPerLakh)} / month`;
    document.getElementById('gl-output').style.display = 'flex';

    saveHistory(`Gold Loan: ${netWeight.toFixed(1)}g @ ${ltv}% LTV`, `Eligible Cash: ${formatCurrency(maxLoan)} (Int: ${formatCurrency(monthlyInterest)}/mo)`);

    const summary = `🪙 Gold Loan / Girvi Valuation:\nNet Weight: ${netWeight.toFixed(2)} Grams\nMarket Value: ${formatCurrency(totalMarketVal)}\nMax Loan (${ltv}% LTV): ${formatCurrency(maxLoan)}\nRate per Gram: ₹${Math.round(perGramLoan)}/g\nMonthly Interest (${annualInt}% p.a.): ${formatCurrency(monthlyInterest)}/month (₹${Math.round(intPerLakh)} per ₹1 Lakh)`;
    document.getElementById('gl-copy').onclick = () => copyText(summary);
    document.getElementById('gl-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 11. CAR & BIKE ON-ROAD PRICE & LOAN EMI CALCULATOR
// ===================================================================
function renderCarLoanTool(container, isTe) {
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🚗 కార్ & బైక్ లోన్ ఆన్-రోడ్ ధర & ఈఎంఐ' : '🚗 Car & Bike Loan On-Road Price & Monthly EMI'}</h3>
        <p>${isTe ? 'ఎక్స్-షోరూమ్ ధర, RTO రోడ్ టాక్స్, ఇన్సూరెన్స్, డౌన్ పేమెంట్ మరియు నెలవారీ ఈఎంఐ లెక్కింపు.' : 'Calculate total on-road price (ex-showroom + RTO tax + insurance), down payment, loan EMI, and interest.'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'ఎక్స్-షోరూమ్ ధర (Ex-Showroom Price ₹):' : 'Ex-Showroom Price (₹):'}</label>
          <input type="number" id="cl-ex" class="form-control" value="1000000">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('cl-ex').value='120000'">₹1.2L Bike</button>
            <button class="preset-pill" onclick="document.getElementById('cl-ex').value='700000'">₹7L Car</button>
            <button class="preset-pill" onclick="document.getElementById('cl-ex').value='1200000'">₹12L SUV</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'RTO రోడ్ టాక్స్ & రిజిస్ట్రేషన్ (%):' : 'RTO Road Tax (%):'}</label>
          <input type="number" step="0.5" id="cl-rto" class="form-control" value="12">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('cl-rto').value='9'">9%</button>
            <button class="preset-pill" onclick="document.getElementById('cl-rto').value='12'">12% (Telangana)</button>
            <button class="preset-pill" onclick="document.getElementById('cl-rto').value='14'">14%</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'సమగ్ర ఇన్సూరెన్స్ (Insurance ₹):' : 'Insurance Premium (₹):'}</label>
          <input type="number" id="cl-ins" class="form-control" value="38000">
        </div>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'డౌన్ పేమెంట్ (Down Payment ₹):' : 'Down Payment (₹):'}</label>
          <input type="number" id="cl-dp" class="form-control" value="200000">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('cl-dp').value='100000'">₹1 Lakh</button>
            <button class="preset-pill" onclick="document.getElementById('cl-dp').value='200000'">₹2 Lakh</button>
            <button class="preset-pill" onclick="document.getElementById('cl-dp').value='300000'">₹3 Lakh</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'లోన్ వడ్డీ రేటు (% p.a.):' : 'Loan Interest Rate (% p.a.):'}</label>
          <input type="number" step="0.1" id="cl-rate" class="form-control" value="8.8">
          <div class="preset-row">
            <button class="preset-pill" onclick="document.getElementById('cl-rate').value='8.65'">8.65%</button>
            <button class="preset-pill" onclick="document.getElementById('cl-rate').value='8.8'">8.80%</button>
            <button class="preset-pill" onclick="document.getElementById('cl-rate').value='9.5'">9.50%</button>
          </div>
        </div>

        <div class="form-group">
          <label>${isTe ? 'లోన్ కాలవ్యవధి (Loan Tenure):' : 'Loan Tenure:'}</label>
          <select id="cl-tenure" class="select-control">
            <option value="3">3 Years (36 Months)</option>
            <option value="4">4 Years (48 Months)</option>
            <option value="5" selected>5 Years (60 Months)</option>
            <option value="7">7 Years (84 Months)</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-cl">
        <span>⚡</span> ${isTe ? 'ఆన్-రోడ్ ధర & ఈఎంఐ లెక్కించు' : 'Calculate On-Road Price & Loan EMI'}
      </button>

      <div class="output-card" id="cl-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'నెలవారీ ఈఎంఐ (Monthly EMI)' : 'Monthly Loan EMI'}</span>
          <span class="output-hero-val" id="cl-emi">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం ఆన్-రోడ్ ధర' : 'Total On-Road Price'}</span><span class="breakdown-val" id="cl-onroad">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'లోన్ ఫైనాన్స్ మొత్తం' : 'Net Loan Financed'}</span><span class="breakdown-val" id="cl-loan-amt">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం వడ్డీ చెల్లింపు' : 'Total Interest Payable'}</span><span class="breakdown-val" id="cl-tot-int">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం లోన్ రీపేమెంట్' : 'Total Loan Repaid'}</span><span class="breakdown-val" id="cl-tot-repay">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'RTO రోడ్ టాక్స్ మొత్తం' : 'RTO Tax Amount'}</span><span class="breakdown-val" id="cl-rto-amt">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'డౌన్ పేమెంట్ %' : 'Down Payment Ratio'}</span><span class="breakdown-val" id="cl-dp-pct">0%</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="cl-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="cl-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-cl').addEventListener('click', () => {
    const exShowroom = parseFloat(document.getElementById('cl-ex').value) || 0;
    const rtoInput = document.getElementById('cl-rto').value;
    const rtoPct = rtoInput === '' ? 12 : Number(rtoInput);
    const insurance = parseFloat(document.getElementById('cl-ins').value) || 0;
    const downPayment = parseFloat(document.getElementById('cl-dp').value) || 0;
    const rateInput = document.getElementById('cl-rate').value;
    const annualR = rateInput === '' ? 8.8 : Number(rateInput);
    const yrs = parseInt(document.getElementById('cl-tenure').value, 10) || 5;

    const rtoTax = exShowroom * (rtoPct / 100);
    const onRoadPrice = exShowroom + rtoTax + insurance;
    const loanAmount = Math.max(0, onRoadPrice - downPayment);

    const n = yrs * 12;
    const r = (annualR / 12) / 100;
    const emi = calculateMonthlyPayment(loanAmount, r, n);
    if (!Number.isFinite(emi * n)) {
      document.getElementById('cl-output').style.display = 'none';
      alert(isTe ? 'సరైన వడ్డీ మరియు కాలపరిమితి నమోదు చేయండి.' : 'Enter a valid non-negative rate and a positive term.');
      return;
    }
    const totalRepay = emi * n;
    const totalInterest = Math.max(0, totalRepay - loanAmount);
    const dpPct = onRoadPrice > 0 ? (downPayment / onRoadPrice) * 100 : 0;

    document.getElementById('cl-emi').textContent = `${formatCurrency(emi)} / mo`;
    document.getElementById('cl-onroad').textContent = formatCurrency(onRoadPrice);
    document.getElementById('cl-loan-amt').textContent = formatCurrency(loanAmount);
    document.getElementById('cl-tot-int').textContent = formatCurrency(totalInterest);
    document.getElementById('cl-tot-repay').textContent = formatCurrency(totalRepay);
    document.getElementById('cl-rto-amt').textContent = `${formatCurrency(rtoTax)} (${rtoPct}%)`;
    document.getElementById('cl-dp-pct').textContent = `${dpPct.toFixed(1)}% of On-Road`;
    document.getElementById('cl-output').style.display = 'flex';

    saveHistory(`Vehicle Loan: ${formatCurrency(onRoadPrice)}`, `EMI: ${formatCurrency(emi)}/mo x ${n}m (Loan: ${formatCurrency(loanAmount)})`);

    const summary = `🚗 Vehicle Loan & On-Road Price:\nEx-Showroom: ${formatCurrency(exShowroom)}\nRTO Tax (${rtoPct}%): ${formatCurrency(rtoTax)}\nInsurance: ${formatCurrency(insurance)}\nTotal On-Road: ${formatCurrency(onRoadPrice)}\nDown Payment: ${formatCurrency(downPayment)}\nLoan Amount: ${formatCurrency(loanAmount)}\n👉 Monthly EMI: ${formatCurrency(emi)} / month for ${yrs} Years (${n} months)\nTotal Interest: ${formatCurrency(totalInterest)}`;
    document.getElementById('cl-copy').onclick = () => copyText(summary);
    document.getElementById('cl-share').onclick = () => shareWhatsApp(summary);
  });
}

// ===================================================================
// 12. KISAN CREDIT CARD (KCC) CROP LOAN (రైతు పంట రుణం - 4% వడ్డీ)
// ===================================================================
function renderAgriLoanTool(container, isTe) {
  const kccCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.kcc) || {
    baseInterestPct: 7.0,
    promptSubventionPct: 3.0,
    effectivePromptPct: 4.0,
    scaleOfFinance: { paddy: 45000, cotton: 50000, mirchi: 90000, maize: 38000, groundnut: 40000, sugarcane: 70000 }
  };
  const sof = kccCfg.scaleOfFinance;
  container.innerHTML = `
    <div class="tool-detail-card">
      <div class="tool-detail-header">
        <h3>${isTe ? '🌾 రైతు పంట రుణం - కిసాన్ క్రెడిట్ కార్డ్ KCC (4% వడ్డీ)' : '🌾 Kisan Credit Card (KCC) Agri Crop Loan (4% Net Interest)'}</h3>
        <p>${isTe ? 'వరి, పత్తి, మిర్చి పంటలకు స్కేల్ ఆఫ్ ఫైనాన్స్, ప్రభుత్వ 7% వడ్డీ మరియు సకాలంలో చెల్లింపుపై 3% రాయితీతో నికర 4% వడ్డీ.' : 'Scale of finance per acre for Paddy, Cotton, Chilli with 3% prompt repayment subvention (4% net interest rate).'}</p>
      </div>

      <div class="form-grid-3">
        <div class="form-group">
          <label>${isTe ? 'భూమి విస్తీర్ణం (Acres):' : 'Land Size (Acres):'}</label>
          <input type="number" id="al-acres" class="form-control" value="3">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('al-acres', '1', this)">1 Acre</button>
            <button type="button" class="preset-pill" onclick="setPreset('al-acres', '2', this)">2 Acres</button>
            <button type="button" class="preset-pill active" onclick="setPreset('al-acres', '3', this)">3 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('al-acres', '5', this)">5 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('al-acres', '10', this)">10 Acres</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'గుంటలు (Guntas):' : 'Guntas (0-39):'}</label>
          <input type="number" id="al-guntas" class="form-control" value="0">
        </div>
        <div class="form-group">
          <label>${isTe ? 'పంట ఎంచుకోండి (Crop):' : 'Select Crop:'}</label>
          <select id="al-crop" class="select-control">
            <option value="paddy" selected>${isTe ? 'వరి (Paddy) - ₹45,000/ఎకరం' : 'Paddy (వరి) - ₹45,000/acre'}</option>
            <option value="cotton">${isTe ? 'పత్తి (Cotton) - ₹50,000/ఎకరం' : 'Cotton (పత్తి) - ₹50,000/acre'}</option>
            <option value="mirchi">${isTe ? 'మిర్చి (Chilli) - ₹90,000/ఎకరం' : 'Chilli / Mirchi (మిర్చి) - ₹90,000/acre'}</option>
            <option value="maize">${isTe ? 'మొక్కజొన్న (Maize) - ₹38,000/ఎకరం' : 'Maize (మొక్కజొన్న) - ₹38,000/acre'}</option>
            <option value="groundnut">${isTe ? 'వేరుశనగ (Groundnut) - ₹40,000/ఎకరం' : 'Groundnut (వేరుశనగ) - ₹40,000/acre'}</option>
            <option value="sugarcane">${isTe ? 'చెరకు (Sugarcane) - ₹70,000/ఎకరం' : 'Sugarcane (చెరకు) - ₹70,000/acre'}</option>
            <option value="custom">${isTe ? 'కస్టమ్ పంట (Custom Scale of Finance)' : 'Custom Crop (Editable SOF)'}</option>
          </select>
        </div>
      </div>

      <div class="form-grid-2">
        <div class="form-group">
          <label>${isTe ? 'స్కేల్ ఆఫ్ ఫైనాన్స్ (₹/ఎకరం - Custom Edit):' : 'Scale of Finance (₹/Acre - Editable):'}</label>
          <input type="number" id="al-sof" class="form-control" value="45000">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('al-sof', '38000', this)">₹38k (Maize)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('al-sof', '45000', this)">₹45k (Paddy)</button>
            <button type="button" class="preset-pill" onclick="setPreset('al-sof', '50000', this)">₹50k (Cotton)</button>
            <button type="button" class="preset-pill" onclick="setPreset('al-sof', '70000', this)">₹70k (Cane)</button>
            <button type="button" class="preset-pill" onclick="setPreset('al-sof', '90000', this)">₹90k (Mirchi)</button>
          </div>
        </div>
        <div class="form-group">
          <label>${isTe ? 'సకాలంలో చెల్లింపు రాయితీ (Prompt Repayment Subvention):' : 'Prompt Repayment Subvention:'}</label>
          <select id="al-prompt" class="select-control">
            <option value="yes" selected>${isTe ? 'అవును - 1 సంవత్సరంలోపు చెల్లింపు (Net 4% Rate)' : 'Yes - Prompt Repayment (4% Net Rate)'}</option>
            <option value="no">${isTe ? 'కాదు - సాధారణ వడ్డీ (7% Standard Rate)' : 'No - Standard Rate (7% p.a.)'}</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-al">
        <span>⚡</span> ${isTe ? 'పంట రుణం & వడ్డీ లెక్కించు' : 'Calculate KCC Crop Loan & Interest'}
      </button>

      <div class="output-card" id="al-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మంజూరయ్యే మొత్తం పంట రుణం (Sanctioned Loan Limit)' : 'Sanctioned Crop Loan Limit'}</span>
          <span class="output-hero-val" id="al-limit">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'వర్తించే నికర వడ్డీ రేటు' : 'Effective Interest Rate'}</span><span class="breakdown-val" id="al-rate-out" style="color:var(--success);">4% p.a.</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'సంవత్సరానికి మొత్తం వడ్డీ' : '1-Year Total Interest'}</span><span class="breakdown-val" id="al-int">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'ప్రభుత్వ వడ్డీ రాయితీ (3% Saved)' : 'Govt Subvention (3% Saved)'}</span><span class="breakdown-val" id="al-saved" style="color:var(--success);">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'సంవత్సరం తర్వాత మొత్తం చెల్లింపు' : 'Total 1-Year Repayment'}</span><span class="breakdown-val" id="al-repay">₹0</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="al-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="al-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('al-crop').addEventListener('change', (e) => {
    const c = e.target.value;
    const sofInput = document.getElementById('al-sof');
    if (sof[c]) sofInput.value = String(sof[c]);
  });

  document.getElementById('btn-run-al').addEventListener('click', () => {
    const acres = parseFloat(document.getElementById('al-acres').value) || 0;
    const guntas = parseFloat(document.getElementById('al-guntas').value) || 0;
    const sofVal = parseFloat(document.getElementById('al-sof').value) || sof.paddy;
    const isPrompt = document.getElementById('al-prompt').value === 'yes';

    const totalAcres = acres + (guntas / 40);
    const loanLimit = totalAcres * sofVal;

    const rate = isPrompt ? kccCfg.effectivePromptPct : kccCfg.baseInterestPct;
    const interest = loanLimit * (rate / 100);
    const subventionSavings = isPrompt ? (loanLimit * (kccCfg.promptSubventionPct / 100)) : 0;
    const totalRepay = loanLimit + interest;

    document.getElementById('al-limit').textContent = formatCurrency(loanLimit);
    document.getElementById('al-rate-out').textContent = `${rate}% p.a. ${isPrompt ? '(3% Subvention)' : ''}`;
    document.getElementById('al-int').textContent = formatCurrency(interest);
    document.getElementById('al-saved').textContent = `+${formatCurrency(subventionSavings)} Saved`;
    document.getElementById('al-repay').textContent = formatCurrency(totalRepay);
    document.getElementById('al-output').style.display = 'flex';

    saveHistory(`KCC Crop Loan: ${totalAcres.toFixed(2)}A`, `Limit: ${formatCurrency(loanLimit)} (Int @ ${rate}%: ${formatCurrency(interest)})`);

    const summary = `🌾 Kisan Credit Card (KCC) Crop Loan:\nLand: ${totalAcres.toFixed(2)} Acres @ ₹${sofVal.toLocaleString()}/acre\nSanctioned Limit: ${formatCurrency(loanLimit)}\nEffective Interest Rate: ${rate}% p.a.\nAnnual Interest: ${formatCurrency(interest)}\nGovernment ${kccCfg.promptSubventionPct}% Subvention Saved: ${formatCurrency(subventionSavings)}\n👉 Total 1-Year Repayment: ${formatCurrency(totalRepay)}`;
    document.getElementById('al-copy').onclick = () => copyText(summary);
    document.getElementById('al-share').onclick = () => shareWhatsApp(summary);
  });
}



// ===================================================================
// 63. TSMIP DRIP & SPRINKLER IRRIGATION SUBSIDY
// ===================================================================
function renderDripTool(container, isTe) {
  const dripCfg = (typeof AGRO_RATES_CONFIG !== 'undefined' && AGRO_RATES_CONFIG.tsmipDrip) || {
    scStPct: 90, bcSmallPct: 80, generalPct: 70, sprinklerPct: 65, closeSpacedCostPerAcre: 65000, wideSpacedCostPerAcre: 42000, sprinklerCostPerAcre: 28000, venturiInr: 3500
  };
  container.innerHTML = `
    <div class="calc-card">
      <div class="calc-section-title">${isTe ? '💧 TSMIP బిందు & తుంపర సేద్యం రాయితీ (Drip Subsidy)' : '💧 Telangana TSMIP Drip & Sprinkler Subsidy'}</div>
      <p class="calc-desc">${isTe ? 'తెలంగాణ సూక్ష్మ నీటిపారుదల పథకం ఆధారంగా రైతు వాటా, పైపుల అంచనా. వర్తించే రాయితీ, అర్హత, ధరను జిల్లా కార్యాలయంలో నిర్ధారించుకోండి.' : 'Estimate farmer contribution and pipes using the Telangana programme overview. Confirm the applicable subsidy, eligibility and approved price with the district office.'}</p>

      <div class="input-grid">
        <div class="input-group">
          <label>${isTe ? 'రైతు సామాజిక వర్గం / కేటగిరీ' : 'Farmer Category (TSMIP Tier)'}</label>
          <select id="drip-category">
            <option value="sc_st">${isTe ? 'SC / ST రైతు (90% అంచనా)' : 'SC / ST farmer (90% estimate)'}</option>
            <option value="bc_small" selected>${isTe ? 'BC / చిన్న, సన్నకారు రైతు (80% అంచనా)' : 'BC / small and marginal farmers (80% estimate)'}</option>
            <option value="general">${isTe ? 'ఇతర రైతులు (70% అంచనా)' : 'Other farmers (70% estimate)'}</option>
          </select>
        </div>

        <div class="input-group">
          <label>${isTe ? 'పంట రకం & బిందు సేద్యం పద్ధతి' : 'System Type & Crop Spacing'}</label>
          <select id="drip-system">
            <option value="close" selected>${isTe ? 'దగ్గరి పంటలు (మిర్చి, పత్తి, కూరగాయలు, చెరకు) - ₹65,000/ఎకరం' : 'Close Spaced (Mirchi, Cotton, Vegetables) - ₹65,000/Acre'}</option>
            <option value="wide">${isTe ? 'తోట పంటలు (మామిడి, జామ, బత్తాయి, ఆయిల్ పామ్) - ₹42,000/ఎకరం' : 'Wide Spaced Orchards (Mango, Guava, Oil Palm) - ₹42,000/Acre'}</option>
            <option value="sprinkler">${isTe ? 'తుంపర సేద్యం / స్ప్రింక్లర్ సెట్ (వేరుశనగ, పప్పుధాన్యాలు) - ₹28,000/ఎకరం' : 'Portable Sprinkler Set (Groundnut, Pulses) - ₹28,000/Acre'}</option>
            <option value="custom">${isTe ? 'కస్టమ్ ఖర్చు (Custom Cost/Acre)' : 'Custom System Cost / Acre'}</option>
          </select>
        </div>

        <div id="drip-custom-cost-row" class="input-group" style="display:none; grid-column:span 2; margin-top:8px; padding:10px; background:var(--bg-card-alt); border-radius:var(--radius-md); border:1px dashed var(--border-color);">
          <label style="font-size:0.8rem;">${isTe ? 'కస్టమ్ బెంచ్‌మార్క్ ఖర్చు (₹/ఎకరం):' : 'Custom Benchmark Cost (₹/Acre):'}</label>
          <input type="number" id="drip-cust-cost" class="form-control" value="60000">
        </div>

        <div class="input-group">
          <label>${isTe ? 'వ్యవసాయ భూమి (ఎకరాలు)' : 'Land Area (Acres)'}</label>
          <input type="number" id="drip-acres" value="2" min="0" step="0.25">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('drip-acres', '1', this)">1 Acre</button>
            <button type="button" class="preset-pill active" onclick="setPreset('drip-acres', '2', this)">2 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('drip-acres', '3', this)">3 Acres</button>
            <button type="button" class="preset-pill" onclick="setPreset('drip-acres', '5', this)">5 Acres</button>
          </div>
        </div>

        <div class="input-group">
          <label>${isTe ? 'గుంటలు (Guntas)' : 'Additional Guntas (0-39)'}</label>
          <input type="number" id="drip-guntas" value="0" min="0" max="39" step="1">
        </div>

        <div class="input-group">
          <label>${isTe ? 'ఫెర్టిగేషన్ వెంచురీ ఇంజెక్టర్' : 'Fertigation Venturi Unit'}</label>
          <select id="drip-venturi">
            <option value="yes" selected>${isTe ? 'అవును (ఎరువులు డ్రిప్‌లోనే పంపే వెంచురీ కావాలి - ₹3,500)' : 'Include Venturi Injector (+₹3,500)'}</option>
            <option value="no">${isTe ? 'వద్దు (సాధారణ డ్రిప్ సిస్టమ్ మాత్రమే)' : 'Standard Only (No Venturi)'}</option>
          </select>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-drip">💧 ${isTe ? 'సబ్సిడీ & రైతు వాటా లెక్కించు' : 'Calculate TSMIP Subsidy & Farmer Share'}</button>

      <div class="output-card" id="drip-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'రైతు చెల్లించాల్సిన నికర వాటా (Farmer Net Share)' : 'Farmer Net Contribution Payable'}</span>
          <span class="output-hero-val" id="drip-farmer-share">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం బెంచ్‌మార్క్ అంచనా వ్యయం' : 'Total System Benchmark Cost'}</span><span class="breakdown-val" id="drip-total-cost">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'తెలంగాణ ప్రభుత్వ TSMIP సబ్సిడీ' : 'Govt TSMIP Subsidy (% & ₹)'}</span><span class="breakdown-val" id="drip-subsidy-val" style="color:var(--success);">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'అవసరమైన లాటరల్ పైపుల పొడవు' : 'Estimated Lateral Pipes'}</span><span class="breakdown-val" id="drip-pipe-len">0 Meters</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'నీటి ఆదా & ఎరువుల ఆదా' : 'Estimated Water & Fertilizer Saved'}</span><span class="breakdown-val" id="drip-savings" style="color:var(--success);">45% Water / 30% Fertilizer</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="drip-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="drip-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          <button class="btn-print" id="drip-print">🖨️ ${isTe ? 'ప్రింట్ / PDF' : 'Print Slip'}</button>
        </div>
      </div>
    </div>
  `;

  const sysSelect = document.getElementById('drip-system');
  const custCostRow = document.getElementById('drip-custom-cost-row');
  if (sysSelect && custCostRow) {
    sysSelect.addEventListener('change', () => {
      custCostRow.style.display = sysSelect.value === 'custom' ? 'block' : 'none';
    });
  }

  document.getElementById('btn-run-drip').addEventListener('click', () => {
    const acres = parseFloat(document.getElementById('drip-acres').value) || 0;
    const guntas = parseFloat(document.getElementById('drip-guntas').value) || 0;
    const cat = document.getElementById('drip-category').value;
    const sys = document.getElementById('drip-system').value;
    const hasVenturi = document.getElementById('drip-venturi').value === 'yes';

    const totalAcres = acres + (guntas / 40);
    if (totalAcres <= 0) return;

    let baseRate = dripCfg.closeSpacedCostPerAcre;
    let pipeMetersPerAcre = 3500;
    if (sys === 'wide') {
      baseRate = dripCfg.wideSpacedCostPerAcre;
      pipeMetersPerAcre = 1200;
    } else if (sys === 'sprinkler') {
      baseRate = dripCfg.sprinklerCostPerAcre;
      pipeMetersPerAcre = 0;
    } else if (sys === 'custom') {
      baseRate = parseFloat(document.getElementById('drip-cust-cost').value) || 60000;
      pipeMetersPerAcre = 2500;
    }

    const venturiCost = hasVenturi ? dripCfg.venturiInr : 0;
    const totalBenchmark = Math.round((totalAcres * baseRate) + venturiCost);

    const categoryRate = cat === 'sc_st' ? dripCfg.scStPct : cat === 'bc_small' ? dripCfg.bcSmallPct : dripCfg.generalPct;
    const subPct = sys === 'sprinkler' ? dripCfg.sprinklerPct : categoryRate;
    const eligibleAcres = Math.min(totalAcres, sys === 'sprinkler' ? 2.5 : 12.5);
    const subsidyVal = Math.round(eligibleAcres * baseRate * subPct / 100);
    const farmerShare = totalBenchmark - subsidyVal;

    const lateralMeters = Math.round(totalAcres * pipeMetersPerAcre);

    document.getElementById('drip-total-cost').textContent = formatCurrency(totalBenchmark);
    document.getElementById('drip-subsidy-val').textContent = `${subPct}% (${formatCurrency(subsidyVal)})`;
    document.getElementById('drip-farmer-share').textContent = formatCurrency(farmerShare);
    document.getElementById('drip-pipe-len').textContent = sys === 'sprinkler' ? `${Math.round(totalAcres * 24)} HDPE Pipes (6m)` : `${lateralMeters.toLocaleString()} Meters`;
    document.getElementById('drip-output').style.display = 'flex';

    saveHistory(`TSMIP Drip: ${totalAcres.toFixed(2)}A`, `Farmer Share: ${formatCurrency(farmerShare)} (Subsidy: ${subPct}%)`);

    const summary = `💧 Telangana TSMIP Drip & Sprinkler Subsidy:\nLand: ${totalAcres.toFixed(2)} Acres | Category: ${cat.toUpperCase()}\nSystem: ${sys.toUpperCase()} ${hasVenturi ? '+ Venturi' : ''}\nTotal Benchmark Cost: ${formatCurrency(totalBenchmark)}\nEstimated Subsidy: ${subPct}% (${formatCurrency(subsidyVal)})\n👉 Farmer Net Contribution: ${formatCurrency(farmerShare)}\nEstimated Lateral Length: ${sys === 'sprinkler' ? `${Math.round(totalAcres * 24)} HDPE Pipes` : `${lateralMeters.toLocaleString()}m`}`;
    document.getElementById('drip-copy').onclick = () => copyText(summary);
    document.getElementById('drip-share').onclick = () => shareWhatsApp(summary);
    document.getElementById('drip-print').onclick = () => window.print();
  });
}

// ===================================================================
// 64. GRAM PANCHAYAT & MUNICIPAL PROPERTY HOUSE TAX
// ===================================================================
function renderHouseTaxTool(container, isTe) {
  container.innerHTML = `
    <div class="calc-card">
      <div class="calc-section-title">${isTe ? '🏡 గ్రామ పంచాయతీ & మున్సిపల్ ఇంటి పన్ను (House Tax)' : '🏡 Gram Panchayat & Municipal Property House Tax'}</div>
      <p class="calc-desc">${isTe ? 'తెలంగాణ పంచాయతీ రాజ్ & మున్సిపాలిటీ చట్టాల ప్రకారం ప్లింత్ ఏరియా, భవన రకం, 8% లైబ్రరీ సెస్ మరియు 5% ఎర్లీ బర్డ్ రాయితీతో వార్షిక పన్ను లెక్కింపు.' : 'Calculates annual property house tax for Telangana Gram Panchayats & Municipalities based on plinth area, structure type, 8% library cess, drainage/lighting cess, and 5% early-bird rebate.'}</p>

      <div class="input-grid">
        <div class="input-group">
          <label>${isTe ? 'స్థానిక సంస్థ రకం (Local Body)' : 'Local Authority Type'}</label>
          <select id="ht-body">
            <option value="panchayat" selected>${isTe ? 'గ్రామ పంచాయతీ (Gram Panchayat Rural)' : 'Gram Panchayat (Rural)'}</option>
            <option value="municipality">${isTe ? 'మున్సిపాలిటీ / కార్పొరేషన్ (Municipal Urban)' : 'Municipality / Urban Body'}</option>
          </select>
        </div>

        <div class="input-group">
          <label>${isTe ? 'భవన నిర్మాణం రకం (Building Type)' : 'Building Construction Type'}</label>
          <select id="ht-type">
            <option value="rcc" selected>${isTe ? 'RCC పక్కా స్లాబ్ ఇల్లు (RCC Pucca Roof)' : 'RCC Pucca Slab House'}</option>
            <option value="tiled">${isTe ? 'పెంకుటిల్లు / రేకుల షెడ్డు (Tiled / ACC Sheet)' : 'Country Tiled / ACC Sheet'}</option>
            <option value="hut">${isTe ? 'గుడిసె / కచ్చా ఇల్లు (Thatched Hut / Kuccha)' : 'Thatched Hut / Kuccha'}</option>
          </select>
        </div>

        <div class="input-group">
          <label>${isTe ? 'భవనం విస్తీర్ణం (Plinth Built-up Area)' : 'Plinth Built-up Area'}</label>
          <div class="input-with-unit">
            <input type="number" id="ht-area" value="1200" min="50" step="10">
            <select id="ht-unit" style="max-width:130px;">
              <option value="sqft" selected>${isTe ? 'చ. అడుగులు (Sq. Ft)' : 'Sq. Feet'}</option>
              <option value="gajalu">${isTe ? 'గజాలు (Sq. Yd)' : 'Gajalu (Sq. Yd)'}</option>
            </select>
          </div>
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ht-area', '600', this)">600</button>
            <button type="button" class="preset-pill" onclick="setPreset('ht-area', '1000', this)">1000</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ht-area', '1200', this)">1200</button>
            <button type="button" class="preset-pill" onclick="setPreset('ht-area', '1800', this)">1800</button>
          </div>
        </div>

        <div class="input-group">
          <label>${isTe ? 'భవన వినియోగం (Building Usage)' : 'Building Usage'}</label>
          <select id="ht-usage">
            <option value="res" selected>${isTe ? 'స్వంత నివాసం (Self-Occupied Residential)' : 'Residential (Self-Occupied)'}</option>
            <option value="rent">${isTe ? 'అద్దెకు ఇచ్చిన ఇల్లు (Rented Residential)' : 'Residential (Rented Out)'}</option>
            <option value="comm">${isTe ? 'షాప్ / వ్యాపార వాణిజ్య భవనం (Commercial Shop)' : 'Commercial / Shop / Godown'}</option>
          </select>
        </div>

        <div class="input-group">
          <label>${isTe ? 'భవనం వయస్సు (Age in Years)' : 'Building Age (Depreciation)'}</label>
          <input type="number" id="ht-age" value="5" min="0" max="60" step="1">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('ht-age', '1', this)">1 Yr (New)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('ht-age', '5', this)">5 Yrs</button>
            <button type="button" class="preset-pill" onclick="setPreset('ht-age', '10', this)">10 Yrs</button>
            <button type="button" class="preset-pill" onclick="setPreset('ht-age', '20', this)">20+ Yrs</button>
          </div>
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-ht">🏡 ${isTe ? 'వార్షిక ఇంటి పన్ను లెక్కించు' : 'Calculate Annual Property Tax'}</button>

      <div class="output-card" id="ht-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'మొత్తం చెల్లించాల్సిన వార్షిక పన్ను (Total Annual Tax)' : 'Net Annual Property Tax Payable'}</span>
          <span class="output-hero-val" id="ht-total-tax">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'ప్రాథమిక గృహ పన్ను (Basic Tax)' : 'Basic Property House Tax'}</span><span class="breakdown-val" id="ht-basic-tax">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '8% లైబ్రరీ సెస్ (Library Cess)' : '8% Telangana Library Cess'}</span><span class="breakdown-val" id="ht-library-cess">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'లైటింగ్ & డ్రైనేజ్ పన్ను' : 'Lighting & Drainage Tax'}</span><span class="breakdown-val" id="ht-lighting-cess">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '5% ఎర్లీ బర్డ్ రాయితీ (ఏప్రిల్ 30 లోపు)' : '5% Early-Bird Rebate (by April 30)'}</span><span class="breakdown-val" id="ht-early-rebate" style="color:var(--success);">₹0</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="ht-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="ht-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          <button class="btn-print" id="ht-print">🖨️ ${isTe ? 'ప్రింట్ / PDF' : 'Print Slip'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-ht').addEventListener('click', () => {
    const body = document.getElementById('ht-body').value;
    const type = document.getElementById('ht-type').value;
    let area = parseFloat(document.getElementById('ht-area').value) || 0;
    const unit = document.getElementById('ht-unit').value;
    const usage = document.getElementById('ht-usage').value;
    const age = parseFloat(document.getElementById('ht-age').value) || 0;

    const sqft = unit === 'gajalu' ? area * 9 : area;
    if (sqft <= 0) return;

    let baseRate = 1.25;
    if (body === 'panchayat') {
      if (type === 'rcc') baseRate = 1.25;
      else if (type === 'tiled') baseRate = 0.75;
      else baseRate = 0.30;
    } else {
      if (type === 'rcc') baseRate = 3.00;
      else if (type === 'tiled') baseRate = 1.80;
      else baseRate = 0.80;
    }

    let useMult = 1.0;
    if (usage === 'rent') useMult = 1.3;
    else if (usage === 'comm') useMult = 2.5;

    const depFactor = Math.max(0.80, 1.0 - (age * 0.01));

    let basicTax = Math.round(sqft * baseRate * useMult * depFactor);
    if (type === 'hut' && basicTax < 100) basicTax = 100;
    else if (basicTax < 300) basicTax = 300;

    const libCess = Math.round(basicTax * 0.08);
    const lightCess = Math.round(basicTax * 0.05);
    const grossTax = basicTax + libCess + lightCess;
    const rebate = Math.round(grossTax * 0.05);
    const netTax = grossTax - rebate;

    document.getElementById('ht-basic-tax').textContent = formatCurrency(basicTax);
    document.getElementById('ht-library-cess').textContent = formatCurrency(libCess);
    document.getElementById('ht-lighting-cess').textContent = formatCurrency(lightCess);
    document.getElementById('ht-early-rebate').textContent = `- ${formatCurrency(rebate)} (Net: ${formatCurrency(netTax)})`;
    document.getElementById('ht-total-tax').textContent = formatCurrency(grossTax);
    document.getElementById('ht-output').style.display = 'flex';

    saveHistory(`House Tax: ${sqft.toFixed(0)} sqft (${body})`, `Gross: ${formatCurrency(grossTax)} | With 5% Rebate: ${formatCurrency(netTax)}`);

    const summary = `🏡 Telangana Property House Tax:\nAuthority: ${body === 'panchayat' ? 'Gram Panchayat' : 'Municipality'}\nPlinth Area: ${sqft.toFixed(0)} Sq.Ft (${(sqft/9).toFixed(1)} Gajalu)\nType: ${type.toUpperCase()} | Usage: ${usage.toUpperCase()}\nBasic Property Tax: ${formatCurrency(basicTax)}\n8% Library Cess: ${formatCurrency(libCess)}\nLighting & Sanitation Tax: ${formatCurrency(lightCess)}\n👉 Total Annual Tax: ${formatCurrency(grossTax)}\n🎁 5% Early-Bird Pay (by April 30): ${formatCurrency(netTax)}`;
    document.getElementById('ht-copy').onclick = () => copyText(summary);
    document.getElementById('ht-share').onclick = () => shareWhatsApp(summary);
    document.getElementById('ht-print').onclick = () => window.print();
  });
}

// ===================================================================
// 65. DAIRY CATTLE & BUFFALO DAILY FEED RATION & PROFIT
// ===================================================================
function renderCattleFeedTool(container, isTe) {
  container.innerHTML = `
    <div class="calc-card">
      <div class="calc-section-title">${isTe ? '🐄 పాడి పశువుల దాణా & పాల లాభం (Cattle Feed & Profit)' : '🐄 Dairy Cattle & Buffalo Daily Feed Ration & Net Profit'}</div>
      <p class="calc-desc">${isTe ? 'ముర్రా గేదె లేదా జెర్సీ/హెచ్.ఎఫ్ ఆవు శరీర బరువు మరియు పాల దిగుబడి ఆధారంగా శాస్త్రీయ పచ్చి గడ్డి, ఎండు గడ్డి, దాణా రేషన్ మరియు రోజువారీ నికర లాభం.' : 'Scientific daily feed ration (green fodder, dry straw, concentrate balance) based on body weight and daily milk yield, with daily and monthly net milk profit.'}</p>

      <div class="input-grid">
        <div class="input-group">
          <label>${isTe ? 'పశువు రకం (Animal Type)' : 'Animal Breed / Species'}</label>
          <select id="cf-type">
            <option value="buffalo" selected>${isTe ? 'ముర్రా / జాఫ్రాబాద్ గేదె (Murrah Buffalo - High Fat 7-8%)' : 'Murrah Buffalo (7-8% Fat)'}</option>
            <option value="cow_cross">${isTe ? 'జెర్సీ / హెచ్.ఎఫ్ సంకరజాతి ఆవు (HF / Jersey Crossbred - 4-5% Fat)' : 'Jersey / HF Crossbred Cow'}</option>
            <option value="cow_desi">${isTe ? 'గిర్ / సాహివాల్ దేశీ ఆవు (Desi Indigenous Cow)' : 'Desi / Gir Indigenous Cow'}</option>
          </select>
        </div>

        <div class="input-group">
          <label>${isTe ? 'శరీర బరువు (Body Weight in kg)' : 'Animal Body Weight (kg)'}</label>
          <input type="number" id="cf-weight" value="450" min="200" max="800" step="10">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('cf-weight', '350', this)">350 kg (Cow)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('cf-weight', '450', this)">450 kg (Buffalo)</button>
            <button type="button" class="preset-pill" onclick="setPreset('cf-weight', '550', this)">550 kg (HF/Jersey)</button>
          </div>
        </div>

        <div class="input-group">
          <label>${isTe ? 'రోజువారీ పాల దిగుబడి (Daily Milk Liters)' : 'Daily Milk Production (Liters/Day)'}</label>
          <input type="number" id="cf-liters" value="10" min="1" max="50" step="0.5">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('cf-liters', '6', this)">6 L</button>
            <button type="button" class="preset-pill active" onclick="setPreset('cf-liters', '10', this)">10 L</button>
            <button type="button" class="preset-pill" onclick="setPreset('cf-liters', '15', this)">15 L</button>
            <button type="button" class="preset-pill" onclick="setPreset('cf-liters', '20', this)">20 L</button>
          </div>
        </div>

        <div class="input-group">
          <label>${isTe ? 'లీటర్ పాల అమ్మకం ధర (Milk Price ₹/L)' : 'Milk Selling Price (₹/Liter)'}</label>
          <input type="number" id="cf-milk-price" value="65" min="20" max="150" step="1">
          <div class="preset-row">
            <button type="button" class="preset-pill" onclick="setPreset('cf-milk-price', '42', this)">₹42 (Cow)</button>
            <button type="button" class="preset-pill active" onclick="setPreset('cf-milk-price', '65', this)">₹65 (Buffalo 7%)</button>
            <button type="button" class="preset-pill" onclick="setPreset('cf-milk-price', '75', this)">₹75 (High Fat 8.5%)</button>
          </div>
        </div>

        <div class="input-group">
          <label>${isTe ? 'దాణా ధర (Concentrate Feed ₹/kg)' : 'Concentrate Feed Price (₹/kg)'}</label>
          <input type="number" id="cf-feed-price" value="26" min="10" max="50" step="1">
        </div>

        <div class="input-group">
          <label>${isTe ? 'పచ్చి గడ్డి ఖర్చు (Green Fodder ₹/kg)' : 'Green Fodder Cost (₹/kg)'}</label>
          <input type="number" id="cf-green-price" value="1.5" min="0" max="10" step="0.5">
        </div>

        <div class="input-group">
          <label>${isTe ? 'ఎండు గడ్డి ఖర్చు (Dry Straw ₹/kg)' : 'Dry Fodder / Straw Cost (₹/kg)'}</label>
          <input type="number" id="cf-dry-price" value="4" min="0" max="15" step="0.5">
        </div>
      </div>

      <button class="btn-calc-large" id="btn-run-cf">🐄 ${isTe ? 'దాణా మోతాదు & లాభం లెక్కించు' : 'Calculate Daily Ration & Net Profit'}</button>

      <div class="output-card" id="cf-output" style="display:none;">
        <div class="output-hero">
          <span class="output-hero-label">${isTe ? 'రోజువారీ నికర లాభం (Net Daily Profit per Animal)' : 'Net Daily Milk Profit per Animal'}</span>
          <span class="output-hero-val" id="cf-daily-profit">₹0</span>
        </div>

        <div class="output-breakdown-grid">
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'రోజువారీ పాల ఆదాయం' : 'Daily Gross Milk Revenue'}</span><span class="breakdown-val" id="cf-gross-rev">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మొత్తం రోజువారీ మేత ఖర్చు' : 'Total Daily Feeding Cost'}</span><span class="breakdown-val" id="cf-feed-cost">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'సిఫార్సు చేసిన దాణా (Concentrate)' : 'Concentrate Feed Required'}</span><span class="breakdown-val" id="cf-concentrate-qty">0 kg/day</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'పచ్చి గడ్డి & ఎండు గడ్డి' : 'Green & Dry Fodder'}</span><span class="breakdown-val" id="cf-fodder-qty">0 kg / 0 kg</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? '30 రోజుల నెలవారీ నికర లాభం' : '30-Day Monthly Net Profit'}</span><span class="breakdown-val" id="cf-month-profit" style="color:var(--success);">₹0</span></div>
          <div class="breakdown-item"><span class="breakdown-label">${isTe ? 'మేత ఖర్చు నిష్పత్తి (Feed Cost %)' : 'Feed Cost to Revenue %'}</span><span class="breakdown-val" id="cf-ratio">0%</span></div>
        </div>

        <div class="output-actions-row">
          <button class="btn-copy" id="cf-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button class="btn-share" id="cf-share">💬 ${isTe ? 'వాట్సాప్ షేర్' : 'WhatsApp Share'}</button>
          <button class="btn-print" id="cf-print">🖨️ ${isTe ? 'ప్రింట్ / PDF' : 'Print Slip'}</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('btn-run-cf').addEventListener('click', () => {
    const type = document.getElementById('cf-type').value;
    const weight = parseFloat(document.getElementById('cf-weight').value) || 450;
    const liters = parseFloat(document.getElementById('cf-liters').value) || 0;
    const milkPrice = parseFloat(document.getElementById('cf-milk-price').value) || 60;
    const feedPrice = parseFloat(document.getElementById('cf-feed-price').value) || 25;
    const greenPrice = parseFloat(document.getElementById('cf-green-price').value) || 1.5;
    const dryPrice = parseFloat(document.getElementById('cf-dry-price').value) || 4;

    const prodFactor = type === 'buffalo' ? 0.5 : 0.4;
    const concentrateKg = +(1.5 + (liters * prodFactor)).toFixed(2);

    const greenKg = Math.round(weight * 0.055);
    const dryKg = Math.round(weight * 0.013);

    const feedCost = Math.round((concentrateKg * feedPrice) + (greenKg * greenPrice) + (dryKg * dryPrice));
    const grossRev = Math.round(liters * milkPrice);
    const netDaily = grossRev - feedCost;
    const netMonthly = netDaily * 30;
    const costRatio = grossRev > 0 ? ((feedCost / grossRev) * 100).toFixed(1) : 0;

    document.getElementById('cf-daily-profit').textContent = formatCurrency(netDaily);
    document.getElementById('cf-daily-profit').style.color = netDaily >= 0 ? 'var(--success)' : 'var(--danger)';
    document.getElementById('cf-gross-rev').textContent = formatCurrency(grossRev);
    document.getElementById('cf-feed-cost').textContent = formatCurrency(feedCost);
    document.getElementById('cf-concentrate-qty').textContent = `${concentrateKg} kg / day`;
    document.getElementById('cf-fodder-qty').textContent = `${greenKg} kg green / ${dryKg} kg straw`;
    document.getElementById('cf-month-profit').textContent = formatCurrency(netMonthly);
    document.getElementById('cf-ratio').textContent = `${costRatio}% of milk revenue`;
    document.getElementById('cf-output').style.display = 'flex';

    saveHistory(`Cattle Feed (${type}): ${liters}L/day`, `Daily Profit: ${formatCurrency(netDaily)} (Feed Cost: ${formatCurrency(feedCost)})`);

    const summary = `🐄 Dairy Cattle & Buffalo Daily Feed & Profit:\nAnimal: ${type.toUpperCase()} (${weight} kg) | Milk: ${liters} L/day @ ₹${milkPrice}/L\nDaily Feed Required:\n• Concentrate Feed: ${concentrateKg} kg\n• Green Fodder: ${greenKg} kg\n• Dry Straw: ${dryKg} kg\nDaily Total Feeding Cost: ${formatCurrency(feedCost)}\nDaily Gross Milk Revenue: ${formatCurrency(grossRev)}\n👉 Net Daily Profit: ${formatCurrency(netDaily)}\n📅 30-Day Monthly Net Profit: ${formatCurrency(netMonthly)}`;
    document.getElementById('cf-copy').onclick = () => copyText(summary);
    document.getElementById('cf-share').onclick = () => shareWhatsApp(summary);
    document.getElementById('cf-print').onclick = () => window.print();
  });
}

// ===================================================================
// SOUND & HAPTIC FEEDBACK SYNTHESIZER (ZERO EXTERNAL DEPENDENCY)
// ===================================================================
function playKeyClickSound() {
  if (!SOUND_ENABLED) return;
  try {
    if (!AUDIO_CTX) {
      const AudioCtxClass = window.AudioContext || window.webkitAudioContext;
      if (AudioCtxClass) AUDIO_CTX = new AudioCtxClass();
    }
    if (AUDIO_CTX && AUDIO_CTX.state === 'suspended') {
      AUDIO_CTX.resume();
    }
    if (AUDIO_CTX) {
      const osc = AUDIO_CTX.createOscillator();
      const gain = AUDIO_CTX.createGain();
      osc.type = 'sine';
      const now = AUDIO_CTX.currentTime;
      osc.frequency.setValueAtTime(800, now);
      osc.frequency.exponentialRampToValueAtTime(350, now + 0.025);

      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.025);

      osc.connect(gain);
      gain.connect(AUDIO_CTX.destination);
      osc.start(now);
      osc.stop(now + 0.028);
    }
  } catch (e) {}

  if (navigator.vibrate) {
    try { navigator.vibrate(8); } catch (e) {}
  }
}

function initSoundAndHaptics() {
  const toggleBtn = document.getElementById('sound-toggle');
  if (toggleBtn) {
    const updateSoundButton = () => {
      const icon = toggleBtn.querySelector('.sound-icon');
      if (icon) icon.textContent = SOUND_ENABLED ? '🔊' : '🔇';
      toggleBtn.setAttribute('aria-pressed', String(SOUND_ENABLED));
      toggleBtn.title = SOUND_ENABLED ? 'Mute Sounds' : 'Unmute Sounds';
    };
    updateSoundButton();
    toggleBtn.addEventListener('click', () => {
      SOUND_ENABLED = !SOUND_ENABLED;
      localStorage.setItem('omni_sound_enabled', SOUND_ENABLED ? 'true' : 'false');
      updateSoundButton();
      if (SOUND_ENABLED) playKeyClickSound();
    });
  }

  // Global listener for sound clicks on keys, run buttons, and print slips
  document.addEventListener('click', (e) => {
    if (e.target.closest('.key') || e.target.closest('.btn-calc-large') || e.target.closest('.quick-chip')) {
      playKeyClickSound();
    }
    if (e.target.closest('.btn-print')) {
      window.print();
    }
  });
}

// ===================================================================
// PINNED FAVORITES SHELF MANAGER
// ===================================================================
function getFavorites() {
  try {
    const raw = localStorage.getItem('omni_favorites');
    if (!raw) return DEFAULT_FAVORITES.slice();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : DEFAULT_FAVORITES.slice();
  } catch (e) {
    return DEFAULT_FAVORITES.slice();
  }
}

function saveFavorites(favs) {
  try {
    localStorage.setItem('omni_favorites', JSON.stringify(favs));
  } catch (e) {}
}

function updateFavoritesShelf() {
  const favSection = document.getElementById('favorites-section');
  const favGrid = document.getElementById('favorites-grid');
  if (!favSection || !favGrid) return;

  const favs = getFavorites();
  if (favs.length === 0) {
    favSection.style.display = 'none';
    favGrid.innerHTML = '';
    return;
  }

  favSection.style.display = 'block';
  favGrid.innerHTML = '';

  favs.forEach(toolId => {
    const origCard = document.querySelector(`#view-dashboard .dashboard-category[data-region-group]:not(#favorites-section):not(#recent-section) .tool-card[data-open="${toolId}"]`);
    if (origCard) {
      const clone = origCard.cloneNode(true);
      const oldStar = clone.querySelector('.card-fav-btn');
      if (oldStar) oldStar.remove();

      const remStar = document.createElement('button');
      remStar.type = 'button';
      remStar.className = 'card-fav-btn is-fav';
      remStar.innerHTML = '★';
      remStar.title = STATE.lang === 'te' ? 'ఇష్టమైన వాటి నుండి తీసివేయండి' : 'Remove from favorites';
      remStar.setAttribute('aria-label', remStar.title);
      remStar.onclick = (e) => {
        e.stopPropagation();
        toggleFavorite(toolId);
      };
      clone.appendChild(remStar);

      clone.addEventListener('click', () => {
        openTool(toolId);
      });
      favGrid.appendChild(clone);
    }
  });
}

function toggleFavorite(toolId) {
  let favs = getFavorites();
  if (favs.includes(toolId)) {
    favs = favs.filter(id => id !== toolId);
  } else {
    favs.push(toolId);
  }
  saveFavorites(favs);

  document.querySelectorAll(`.tool-card[data-open="${toolId}"] .card-fav-btn`).forEach(btn => {
    const isFav = favs.includes(toolId);
    btn.innerHTML = isFav ? '★' : '☆';
    btn.classList.toggle('is-fav', isFav);
    btn.title = isFav ? 'Starred (Click to remove)' : 'Star this tool';
  });

  updateFavoritesShelf();
}
if (typeof window !== 'undefined') {
  window.toggleFavorite = toggleFavorite;
  window.getFavorites = getFavorites;
}

function initFavorites() {
  const favs = getFavorites();

  document.querySelectorAll('.tool-card').forEach(card => {
    const toolId = card.dataset.open;
    if (!toolId) return;
    if (card.querySelector('.card-fav-btn')) return;

    const isFav = favs.includes(toolId);
    const starBtn = document.createElement('button');
    starBtn.type = 'button';
    starBtn.className = 'card-fav-btn' + (isFav ? ' is-fav' : '');
    starBtn.innerHTML = isFav ? '★' : '☆';
    starBtn.title = isFav ? 'Starred (Click to remove)' : 'Star this tool';
    starBtn.onclick = (e) => {
      e.stopPropagation();
      toggleFavorite(toolId);
    };

    const arrow = card.querySelector('.arrow-indicator');
    if (arrow) {
      card.insertBefore(starBtn, arrow);
    } else {
      card.appendChild(starBtn);
    }
  });

  updateFavoritesShelf();
}
if (typeof window !== 'undefined') {
  window.toggleFavorite = toggleFavorite;
  window.getFavorites = getFavorites;
}

// ===================================================================
// FARMERS NEWS & GOVERNMENT SCHEMES HUB (DAILY UPDATES & PROCESS GUIDES)
// ===================================================================
function renderFarmersNewsHub() {
  const container = document.getElementById('news-hub-content');
  if (!container) return;

  const isTe = STATE.lang === 'te';
  let activeFilter = 'all'; // 'all', 'tg-news', 'india-news', 'weather', 'mandi', 'schemes', 'videos'
  let activeMandi = 'suryapet'; // 'suryapet', 'warangal', 'khammam', 'nizamabad', 'nalgonda'
  let searchQuery = '';

  // 1. SCHEME PROCESS GUIDES WITH VIDEO TUTORIALS
  const schemeGuides = [
    {
      id: 'scheme-rythu-bharosa',
      category: 'schemes',
      badge: '₹15,000 / Acre / Yr',
      title: isTe ? '🌾 రైతు భరోసా (రైతు బంధు) పథకం' : '🌾 Rythu Bharosa / Rythu Bandhu Scheme',
      sub: isTe ? 'రైతులకు ప్రతి ఎకరాకు సంవత్సరానికి ₹15,000 పంట పెట్టుబడి సాయం.' : 'Financial investment support of ₹15,000 per acre per year directly into farmer bank accounts.',
      eligibility: isTe ? 'ధరణి ఇ-పట్టాదారు పాస్‌బుక్ ఉన్న భూయజమానులు, RoFR పట్టాదారులు మరియు వెరిఫైడ్ కౌలు రైతులు.' : 'All landowning farmers with Dharani e-pattadar passbook, RoFR forest rights holders, and verified tenant farmers.',
      videoUrl: 'https://www.youtube.com/results?search_query=telangana+rythu+bharosa+how+to+apply',
      videoTitle: isTe ? 'రైతు భరోసా దరఖాస్తు పూర్తి వీడియో ప్రాసెస్' : 'Rythu Bharosa Full Application Video Process',
      videoSteps: isTe ? [
        '0:15 - ధరణి పోర్టల్‌లో పట్టాదారు పాస్‌బుక్ నంబర్ ఎంట్రీ',
        '1:10 - ఆధార్ కార్డు & బ్యాంక్ ఖాతా లింక్ ధృవీకరణ',
        '2:05 - రైతు వేదిక లేదా AEO వద్ద డిజిటల్ సంతకం',
        '3:20 - బ్యాంక్ ఖాతాలో ₹7,500 విడత జమ రశీదు'
      ] : [
        '0:15 - Entering Dharani Pattadar Passbook Number',
        '1:10 - Aadhaar Card & Bank Account Seeding Check',
        '2:05 - Digital verification at Rythu Vedika / AEO',
        '3:20 - DBT installment status & receipt download'
      ],
      steps: [
        {
          num: 1,
          title: isTe ? 'ధరణి పోర్టల్‌లో భూమి రికార్డు తనిఖీ' : 'Dharani Portal Land Seeding',
          desc: isTe ? 'ధరణి లేదా మీభూమి పోర్టల్‌లో మీ ఖాతా నంబర్, సర్వే నంబర్ మరియు విస్తీర్ణం వివరాలు ఆన్‌లైన్‌లో యాక్టివ్‌గా ఉన్నాయో లేదో సరిచూసుకోండి.' : 'Check your Khata number, survey numbers, and land area on the Dharani portal to confirm active digital title.'
        },
        {
          num: 2,
          title: isTe ? 'రైతు వేదిక లేదా AEO వద్ద డాక్యుమెంట్లు సమర్పణ' : 'Document Submission at Rythu Vedika / AEO',
          desc: isTe ? 'మీ గ్రామ అగ్రికల్చర్ ఎక్స్‌టెన్షన్ ఆఫీసర్ (AEO) లేదా రైతు వేదిక వద్ద ఆధార్ కార్డు జిరాక్స్, పాస్‌బుక్ కాపీ, మరియు బ్యాంక్ పాస్‌బుక్ సమర్పించండి.' : 'Submit Dharani e-passbook copy, Aadhaar card photocopy, and active Bank Passbook to the village AEO or Rythu Vedika.'
        },
        {
          num: 3,
          title: isTe ? 'ఆధార్ NPCI / DBT లింక్ వెరిఫికేషన్' : 'NPCI Aadhaar DBT Seeding',
          desc: isTe ? 'మీ బ్యాంక్ ఖాతాకు ఆధార్ NPCI సీడింగ్ (DBT) యాక్టివ్‌గా ఉండాలి. లేదంటే పోస్టల్ పేమెంట్స్ బ్యాంక్ (IPPB) ద్వారా తక్షణమే అనుసంధానించవచ్చు.' : 'Ensure your bank account is linked with NPCI Aadhaar DBT for direct electronic fund transfer without rejections.'
        },
        {
          num: 4,
          title: isTe ? 'ఇ-పంట (e-Crop) సర్వే & నిధుల జమ' : 'e-Crop Digital Survey & Direct DBT',
          desc: isTe ? 'AEO జియో-ట్యాగింగ్ పూర్తి చేసిన వెంటనే ప్రతి సీజన్‌కు ₹7,500 చొప్పున నేరుగా మీ ఖాతాలో జమ అవుతాయి.' : 'Following seasonal crop digital survey, funds of ₹7,500 per acre per season are credited directly to your bank account.'
        }
      ],
      docs: isTe ? ['ధరణి ఇ-పాస్‌బుక్', 'ఆధార్ కార్డు', 'బ్యాంక్ పాస్‌బుక్', 'మొబైల్ నంబర్'] : ['Dharani e-Passbook', 'Aadhaar Card', 'Bank Passbook (IFSC)', 'Active Mobile No.'],
      portal: 'https://dharani.telangana.gov.in',
      portalLabel: 'Dharani Telangana Portal',
      helpline: '1800 200 1001 (Toll-Free Agri Dept)'
    },
    {
      id: 'scheme-runa-mafi',
      category: 'schemes',
      badge: isTe ? '₹2,00,000 వరకు పూర్తి మాఫీ' : 'Up to ₹2,00,000 Waiver',
      title: isTe ? '💰 రైతు రుణమాఫీ పథకం (Crop Loan Waiver)' : '💰 Crop Loan Waiver (Rythu Runa Mafi - ₹2 Lakhs)',
      sub: isTe ? 'రైతు కుటుంబానికి ₹2 లక్షల వరకు అసలు మరియు వడ్డీతో సహా 100% పంట రుణమాఫీ.' : '100% agricultural short-term crop loan waiver up to ₹2 Lakhs per farmer family.',
      eligibility: isTe ? '12-12-2018 నుండి 09-12-2023 మధ్య షార్ట్-టర్మ్ క్రాప్ లోన్ తీసుకున్న అన్ని వాణిజ్య, సహకార మరియు గ్రామీణ బ్యాంక్ రైతులు.' : 'Farmers with short-term crop loans disbursed between 12-12-2018 and 09-12-2023 in commercial, cooperative, or rural banks.',
      videoUrl: 'https://www.youtube.com/results?search_query=telangana+rythu+runa+mafi+status+check',
      videoTitle: isTe ? 'రుణమాఫీ స్టేటస్ & రేషన్ కార్డు గ్రీవెన్స్ వీడియో ప్రాసెస్' : 'Loan Waiver Status & Ration Card Grievance Process',
      videoSteps: isTe ? [
        '0:20 - clw.telangana.gov.in పోర్టల్ లాగిన్',
        '1:05 - పట్టాదారు పాస్‌బుక్ & ఆధార్ నంబర్ సెర్చ్',
        '2:15 - అర్హత జాబితా లేదా రిజెక్షన్ కారణం తనిఖీ',
        '3:30 - MAO వద్ద రేషన్ కార్డు గ్రీవెన్స్ ఫారం సమర్పణ'
      ] : [
        '0:20 - Login to clw.telangana.gov.in portal',
        '1:05 - Search via Pattadar Passbook & Aadhaar',
        '2:15 - Check eligibility list and loan clearance slip',
        '3:30 - Submit grievance form to MAO for family ration card issue'
      ],
      steps: [
        {
          num: 1,
          title: isTe ? 'బ్యాంకు శాఖలో జాబితా తనిఖీ' : 'Verify Name in Bank Primary List',
          desc: isTe ? 'మీకు రుణం మంజూరైన బ్యాంకు బ్రాంచ్‌ను సందర్శించి మొదటి విడత లేదా తుది జాబితాలో మీ పేరు మరియు రుణం నంబర్ సరిచూసుకోండి.' : 'Visit the lending bank branch to check your account status on the primary government loan waiver portal.'
        },
        {
          num: 2,
          title: isTe ? '₹2 లక్షలకు మించిన రుణం చెల్లింపు' : 'Clear Excess Amount Over ₹2 Lakhs',
          desc: isTe ? 'మీ కుటుంబ రుణం మొత్తం ₹2 లక్షల కంటే ఎక్కువ ఉంటే, మిగులు మొత్తాన్ని మొదట చెల్లించిన వెంటనే ప్రభుత్వ వాటా మాఫీ అవుతుంది.' : 'If total family loan exceeds ₹2 Lakhs, deposit the excess balance first so the government releases the ₹2 Lakh waiver grant.'
        },
        {
          num: 3,
          title: isTe ? 'రేషన్ కార్డు కుటుంబ ధృవీకరణ & ఫిర్యాదు' : 'Ration Card Family Verification & Grievance',
          desc: isTe ? 'రేషన్ కార్డు సమస్య లేదా ఆధార్ పొరపాటు వల్ల నిలిచిపోయిన వారు మండల వ్యవసాయ అధికారి (MAO) వద్ద గ్రీవెన్స్ సమర్పించాలి.' : 'If flagged for family ration card mismatches, submit an online or physical grievance at the Mandal Agriculture Office.'
        },
        {
          num: 4,
          title: isTe ? 'రుణ విముక్తి పత్రం & బంగారం వాపసు' : 'Zero Balance NOC & Gold Release',
          desc: isTe ? 'మాఫీ నిధులు జమ అయిన తర్వాత బ్యాంక్ నుండి నో డ్యూ సర్టిఫికేట్ (NOC) తీసుకోండి; గోల్డ్ లోన్ అయితే కుదువ పెట్టిన బంగారం విడుదల అవుతుంది.' : 'Bank issues Zero-Balance Loan Clearance Certificate and releases mortgaged gold or title documents without fees.'
        }
      ],
      docs: isTe ? ['రుణ ఖాతా పాస్‌బుక్', 'కుటుంబ సభ్యుల ఆధార్', 'ఆహార భద్రత కార్డు (రేషన్ కార్డు)', 'పట్టాదారు పాస్‌బుక్'] : ['Loan Account Passbook', 'Family Aadhaar Cards', 'Food Security Card (Ration Card)', 'Pattadar Passbook'],
      portal: 'https://clw.telangana.gov.in',
      portalLabel: 'Telangana CLW Portal',
      helpline: '040-23454013 / 1800 599 4455'
    },
    {
      id: 'scheme-pm-kisan',
      category: 'schemes',
      badge: '₹6,000 / Year (DBT)',
      title: isTe ? '🏛️ పీఎం కిసాన్ సమ్మాన్ నిధి (PM-Kisan)' : '🏛️ PM-Kisan Samman Nidhi (Central Scheme)',
      sub: isTe ? 'కేంద్ర ప్రభుత్వం నుండి ప్రతి 4 నెలలకు ₹2,000 చొప్పున సంవత్సరానికి ₹6,000 నేరుగా బ్యాంక్ ఖాతాలో జమ.' : 'Central government income support of ₹6,000 per year (3 installments of ₹2,000) directly into bank account via DBT.',
      eligibility: isTe ? 'వ్యవసాయ భూమి కలిగిన అన్ని రైతు కుటుంబాలు (సంస్థాగత భూములు మరియు ఆదాయపు పన్ను చెల్లింపుదారులు మినహా).' : 'All small and marginal landholding farmer families across India (excluding institutional landholders and income tax payees).',
      videoUrl: 'https://www.youtube.com/results?search_query=pm+kisan+ekyc+otp+face+rd+mobile+app',
      videoTitle: isTe ? 'పీఎం కిసాన్ మొబైల్ ఫేస్ ఇ-కేవైసీ పూర్తి విధానం' : 'PM-Kisan Face e-KYC on Mobile App Guide',
      videoSteps: isTe ? [
        '0:10 - PM Kisan GOI మొబైల్ యాప్ ఇన్‌స్టాల్ చేసుకోండి',
        '0:50 - Aadhaar FaceRD యాప్ ద్వారా రైతు ముఖం స్కాన్ చేయండి',
        '1:40 - ఇ-కేవైసీ సక్సెస్ గ్రీన్ టిక్ మార్క్ ధృవీకరణ',
        '2:30 - ₹2,000 వాయిదా నేరుగా ఖాతాలో జమ'
      ] : [
        '0:10 - Install PM-KISAN GOI App from Play Store',
        '0:50 - Scan farmer face using Aadhaar FaceRD',
        '1:40 - Green tick confirmation of e-KYC completion',
        '2:30 - Instant DBT verification for upcoming ₹2,000'
      ],
      steps: [
        {
          num: 1,
          title: isTe ? 'pmkisan.gov.in లో రిజిస్ట్రేషన్' : 'New Farmer Online Registration',
          desc: isTe ? 'pmkisan.gov.in పోర్టల్ లేదా సమీపంలోని CSC కేంద్రంలో "New Farmer Registration" పై క్లిక్ చేసి ఆధార్ మరియు మొబైల్ నంబర్ నమోదు చేయండి.' : 'Visit pmkisan.gov.in or nearest CSC center, select "New Farmer Registration", and enter Aadhaar and mobile number.'
        },
        {
          num: 2,
          title: isTe ? 'భూమి సర్వే మరియు ఖాతా వివరాల ఎంట్రీ' : 'Land Revenue Records Entry',
          desc: isTe ? 'మీ జిల్లా, మండలం, గ్రామం ఎంచుకుని పట్టాదారు పాస్‌బుక్ ప్రకారం సర్వే నంబర్, సబ్-డివిజన్ మరియు విస్తీర్ణం (హెక్టార్లలో) నింపండి.' : 'Enter District, Sub-district, Village, Khata/Survey number, Dag number, and land holding area in hectares.'
        },
        {
          num: 3,
          title: isTe ? 'తప్పనిసరి ఇ-కేవైసీ (e-KYC) పూర్తి చేయడం' : 'Mandatory OTP / Biometric e-KYC',
          desc: isTe ? 'ఆధార్ లింక్డ్ మొబైల్ ఓటీపీ లేదా పీఎం-కిసాన్ ఫేస్ అథెంటికేషన్ మొబైల్ యాప్ ద్వారా ఉచితంగా ఇ-కేవైసీ పూర్తి చేయండి.' : 'Complete mandatory e-KYC using Aadhaar OTP on the portal or facial recognition via PM-Kisan mobile app.'
        },
        {
          num: 4,
          title: isTe ? 'లబ్ధిదారుల జాబితాలో స్టేటస్ తనిఖీ' : 'Beneficiary Status & DBT Credit',
          desc: isTe ? '"Know Your Status" పై క్లిక్ చేసి మీ రిజిస్ట్రేషన్ నంబర్ ఎంటర్ చేసి ల్యాండ్ సీడింగ్ మరియు ఆధార్ బ్యాంక్ అకౌంట్ సీడింగ్ యాక్టివ్‌గా ఉందో లేదో చూడండి.' : 'Check your registration status under "Know Your Status" tab to confirm Land Seeding (YES) and Aadhaar Bank Seeding (YES).'
        }
      ],
      docs: isTe ? ['ఆధార్ కార్డు', 'ల్యాండ్ పట్టా రికార్డు', 'బ్యాంక్ పాస్‌బుక్', 'ఆధార్ లింక్డ్ మొబైల్'] : ['Aadhaar Card', 'Land Revenue Record / Passbook', 'Bank Passbook with IFSC', 'Aadhaar-Linked Mobile'],
      portal: 'https://pmkisan.gov.in',
      portalLabel: 'PM-Kisan Official Portal',
      helpline: '155261 / 011-24300606'
    },
    {
      id: 'scheme-drip-subsidy',
      category: 'schemes',
      badge: '80% - 100% Subsidy',
      title: isTe ? '💧 సూక్ష్మ సేద్యం (డ్రిప్ & స్ప్రింక్లర్) సబ్సిడీ' : '💧 Micro-Irrigation (Drip & Sprinkler) Subsidy',
      sub: isTe ? 'ఎస్సీ/ఎస్టీ రైతులకు 100%, బీసీ మరియు చిన్న రైతులకు 80%-90% సబ్సిడీతో డ్రిప్ యూనిట్లు.' : '80% to 100% government subsidy on drip irrigation and sprinkler systems via TSMIP.',
      eligibility: isTe ? 'బోరుబావి లేదా బావి నీటి వనరు మరియు విద్యుత్ మోటారు ఉన్న తెలంగాణ రైతులందరూ.' : 'Farmers having active borewell, open well, or canal lift with electric/solar motor and agricultural land title.',
      videoUrl: 'https://www.youtube.com/results?search_query=telangana+tsmip+drip+irrigation+online+apply',
      videoTitle: isTe ? 'తెలంగాణ డ్రిప్ ఇరిగేషన్ ఆన్‌లైన్ దరఖాస్తు వీడియో' : 'Telangana TSMIP Drip Subsidy Online Application Video',
      videoSteps: isTe ? [
        '0:15 - tsmip.telangana.gov.in వెబ్‌సైట్ ఓపెన్ చేయండి',
        '1:00 - రైతు వివరాలు & బోరుబావి నీటి లభ్యత సర్టిఫికెట్ అప్‌లోడ్',
        '2:10 - డ్రిప్ కంపెనీ (జైన్, నెటాఫిమ్, ప్రీమియర్) ఎంపిక',
        '3:05 - ఏఈవో పొలం సర్వే & పరికరాల అమరిక'
      ] : [
        '0:15 - Open tsmip.telangana.gov.in portal',
        '1:00 - Upload Pattadar passbook & borewell water certificate',
        '2:10 - Select verified micro-irrigation manufacturer',
        '3:05 - AEO field survey and equipment installation'
      ],
      steps: [
        {
          num: 1,
          title: isTe ? 'tsmip.telangana.gov.in లో దరఖాస్తు' : 'Online Registration on TSMIP',
          desc: isTe ? 'తెలంగాణ సూక్ష్మ సేద్య ప్రాజెక్ట్ (TSMIP) పోర్టల్ ద్వారా మీసేవ కేంద్రంలో పట్టాదారు పాస్‌బుక్ వివరాలతో ఆన్‌లైన్ దరఖాస్తు చేసుకోండి.' : 'Submit application at MeeSeva or on tsmip.telangana.gov.in with Dharani passbook and Aadhaar.'
        },
        {
          num: 2,
          title: isTe ? 'ఉద్యానవన అధికారి (HO) క్షేత్రస్థాయి పరిశీలన' : 'Horticulture Officer Field Inspection',
          desc: isTe ? 'మండల ఉద్యానవన అధికారి మీ పొలాన్ని పరిశీలించి నీటి వనరు, బోర్ సామర్థ్యం మరియు పంట రకాన్ని బట్టి డ్రిప్ డిజైన్ రూపొందిస్తారు.' : 'Horticulture Officer conducts physical field inspection of your land, water source discharge, and crop suitability.'
        },
        {
          num: 3,
          title: isTe ? 'రైతు వాటా డీడీ (DD) చెల్లింపు' : 'Farmer Share Demand Draft Payment',
          desc: isTe ? 'సబ్సిడీ పోను మిగిలిన రైతు వాటా (10% లేదా 20%) ను సంబంధిత డ్రిప్ కంపెనీ పేరుతో డీడీ లేదా ఆన్‌లైన్ చలానా రూపంలో చెల్లించండి.' : 'Pay the non-subsidized farmer portion (0% for SC/ST, 10-20% for others) via Demand Draft or online challan.'
        },
        {
          num: 4,
          title: isTe ? 'డ్రిప్ పరికరాల అమరిక & సర్టిఫికేషన్' : 'Installation & Tripartite Joint Inspection',
          desc: isTe ? 'గుర్తింపు పొందిన కంపెనీ ప్రతినిధులు పొలంలో పైపులు, డ్రిప్పర్లు, ఫిల్టర్లు అమర్చిన తర్వాత అధికారి తనిఖీ చేసి సబ్సిడీ విడుదల చేస్తారు.' : 'Authorized vendor completes field installation; joint inspection certifies operation before final subsidy settlement.'
        }
      ],
      docs: isTe ? ['పట్టాదారు పాస్‌బుక్', 'ఆధార్ కార్డు', 'కులం ధృవీకరణ పత్రం (SC/ST అయితే)', 'నీటి వనరు ధృవీకరణ'] : ['Pattadar Passbook', 'Aadhaar Card', 'Caste Certificate (for SC/ST)', 'Borewell / Water Source Proof'],
      portal: 'https://tsmip.telangana.gov.in',
      portalLabel: 'TSMIP Telangana Portal',
      helpline: '040-23222221 / 1800 425 3939'
    },
    {
      id: 'scheme-kusum-solar',
      category: 'schemes',
      badge: '60% Central/State Subsidy',
      title: isTe ? '☀️ పీఎం కుసుమ్ సోలార్ అగ్రి పంపులు' : '☀️ PM-KUSUM Solar Agricultural Pumps',
      sub: isTe ? 'వ్యవసాయ విద్యుత్ కనెక్షన్ లేని పొలాలకు 60% సబ్సిడీతో 3HP, 5HP మరియు 7.5HP సోలార్ మోటార్లు.' : '60% combined subsidy for 3HP to 7.5HP stand-alone solar water pumping systems.',
      eligibility: isTe ? 'వ్యవసాయ విద్యుత్ కనెక్షన్ లేని బోరుబావి లేదా బావి కలిగిన రైతులు.' : 'Individual farmers, water user associations, and cooperatives having water sources without grid electricity connection.',
      videoUrl: 'https://www.youtube.com/results?search_query=pm+kusum+solar+pump+scheme+telangana+apply',
      videoTitle: isTe ? 'సోలార్ అగ్రికల్చర్ పంపుల సబ్సిడీ దరఖాస్తు వీడియో' : 'PM-KUSUM Solar Agri Pump Subsidy Application Video',
      videoSteps: isTe ? [
        '0:15 - redco.telangana.gov.in కుసుమ్ పోర్టల్ లాగిన్',
        '1:05 - మోటారు హార్స్‌పవర్ (3HP, 5HP, 7.5HP) ఎంపిక',
        '2:10 - భూమి మరియు బోరుబావి లోతు ధృవీకరణ పత్రాల అప్‌లోడ్',
        '3:20 - సోలార్ ప్యానెల్ అమరిక & ఉచిత పగటిపూట విద్యుత్ మోటారు రన్'
      ] : [
        '0:15 - Visit REDCO Telangana PM-KUSUM portal',
        '1:05 - Select pump capacity (3HP, 5HP, 7.5HP)',
        '2:10 - Upload land title and borewell depth report',
        '3:20 - Panel installation and daytime solar pumping test'
      ],
      steps: [
        {
          num: 1,
          title: isTe ? 'రెడ్కో (TSREDCO) పోర్టల్‌లో ఆన్‌లైన్ దరఖాస్తు' : 'TSREDCO Online Portal Registration',
          desc: isTe ? 'తెలంగాణ పునరుత్పాదక ఇంధన సంస్థ (TSREDCO) వెబ్‌సైట్‌లో కుసుమ్-బి స్కీమ్ కింద మీ వివరాలు నమోదు చేయండి.' : 'Register on tsredco.telangana.gov.in under PM-KUSUM Component-B with land and borewell coordinates.'
        },
        {
          num: 2,
          title: isTe ? 'మోటారు సామర్థ్యం ఎంపిక (3HP / 5HP / 7.5HP)' : 'Selection of Pump Capacity',
          desc: isTe ? 'మీ బోరు లోతు మరియు నీటి ప్రవాహాన్ని బట్టి 3HP, 5HP లేదా 7.5HP AC/DC సోలార్ సబ్‌మెర్సిబుల్ మోటారును ఎంచుకోండి.' : 'Select suitable 3HP, 5HP, or 7.5HP AC/DC submersible solar pump based on borewell water depth.'
        },
        {
          num: 3,
          title: isTe ? 'రైతు వాటా (40%) చెల్లింపు లేదా బ్యాంక్ రుణం' : '40% Beneficiary Contribution / Bank Loan',
          desc: isTe ? 'కేంద్రం 30%, రాష్ట్రం 30% సబ్సిడీ ఇస్తాయి; మిగిలిన 40% రైతు స్వయంగా లేదా అగ్రికల్చర్ లోన్ ద్వారా చెల్లించవచ్చు.' : 'Central GOI pays 30%, State pays 30%; remaining 40% is financed via farmer share or agriculture bank loans.'
        },
        {
          num: 4,
          title: isTe ? 'సోలార్ ప్యానెళ్ల అమరిక & 5 ఏళ్ల వారంటీ' : 'Solar Panel Erection & 5-Year Maintenance',
          desc: isTe ? 'కంపెనీ వారు పొలంలో సోలార్ ప్యానెళ్లు, కంట్రోలర్ మరియు మోటారును బిగించి 5 సంవత్సరాల పూర్తి వారంటీ అందిస్తారు.' : 'Authorized vendor installs high-efficiency solar PV panels, controller, and pump with 5-year comprehensive warranty.'
        }
      ],
      docs: isTe ? ['పట్టాదారు పాస్‌బుక్', 'ఆధార్ కార్డు', 'బోరుబావి సర్టిఫికెట్', 'బ్యాంక్ ఖాతా వివరాలు'] : ['Pattadar Passbook', 'Aadhaar Card', 'Borewell Certificate from Sarpanch/MRO', 'Bank Passbook'],
      portal: 'https://tsredco.telangana.gov.in',
      portalLabel: 'TSREDCO Renewable Energy Portal',
      helpline: '040-23201502'
    },
    {
      id: 'scheme-msp-procurement',
      category: 'schemes',
      badge: '₹2,820 / Qtl (₹500 Bonus)',
      title: isTe ? '🌾 ధాన్యం & పత్తి కొనుగోలు కేంద్రాల విధానం (MSP)' : '🌾 Paddy & Cotton MSP Procurement Centers',
      sub: isTe ? 'గ్రేడ్-ఏ వరికి మద్దతు ధరతో పాటు ₹500 బోనస్; పత్తికి ₹7,521 మద్దతు ధర నేరుగా బ్యాంక్ ఖాతాలో జమ.' : 'Official government purchase centers with guaranteed Minimum Support Price (MSP) and bonus directly via DBT.',
      eligibility: isTe ? 'ఇ-పంట (e-Crop) సర్వేలో నమోదైన తెలంగాణ మరియు భారతీయ రైతులందరూ.' : 'All farmers whose crop was recorded in the seasonal digital crop survey (e-Panta).',
      videoUrl: 'https://www.youtube.com/results?search_query=telangana+paddy+procurement+token+booking+portal',
      videoTitle: isTe ? 'ధాన్యం కొనుగోలు టోకెన్ స్లాట్ బుకింగ్ & ₹500 బోనస్ వీడియో' : 'Paddy Procurement Slot Booking & ₹500 Bonus Process Video',
      videoSteps: isTe ? [
        '0:15 - epaddy.telangana.gov.in లేదా రైతు సేవా కేంద్రం లాగిన్',
        '1:05 - పట్టాదారు పాస్‌బుక్ నంబర్ ఎంట్రీ & పంట విస్తీర్ణం ఎంపిక',
        '2:00 - సమీప PACS / ఐకేపీ కొనుగోలు కేంద్రం స్లాట్ తేదీ బుకింగ్',
        '3:10 - బయోమెట్రిక్ రశీదు (PPR) మరియు 48 గంటల్లో బ్యాంక్ ఖాతాలో సొమ్ము జమ'
      ] : [
        '0:15 - Visit epaddy.telangana.gov.in or village IKP center',
        '1:05 - Enter Pattadar Passbook & e-Crop survey area',
        '2:00 - Book appointment delivery date slot at nearest PACS center',
        '3:10 - Biometric Paddy Receipt (PPR) & bank DBT credit within 48 hrs'
      ],
      steps: [
        {
          num: 1,
          title: isTe ? 'గ్రామ కొనుగోలు కేంద్రంలో టోకెన్ స్లాట్ బుకింగ్' : 'Online Token & Center Slot Booking',
          desc: isTe ? 'సమీప PACS లేదా ఐకేపీ కొనుగోలు కేంద్రంలో మీ ధాన్యం తీసుకురావడానికి తేదీ మరియు సమయం స్లాట్ బుక్ చేసుకోండి.' : 'Book a delivery date slot at the nearest PACS, IKP, or CCI procurement center via token system.'
        },
        {
          num: 2,
          title: isTe ? 'తేమ శాతం (Moisture Content) తనిఖీ' : 'Moisture & Foreign Matter Grading',
          desc: isTe ? 'ధాన్యం తేమ శాతం 17% కంటే తక్కువగా ఉండేలా ఎండబెట్టండి. పత్తి తేమ 8-12% మధ్య ఉండాలి.' : 'Ensure paddy moisture is 17% or below to prevent rate deductions. Cotton moisture must be 8% to 12%.'
        },
        {
          num: 3,
          title: isTe ? 'డిజిటల్ వేబ్రిడ్జ్ కాటా & బయోమెట్రిక్' : 'Digital Weighbridge & Biometric Receipt',
          desc: isTe ? 'ఖచ్చితమైన డిజిటల్ తూకం వేసిన తర్వాత ఆధార్ బయోమెట్రిక్ ద్వారా తక్షణ ఎలక్ట్రానిక్ రశీదు (PPR) జారీ అవుతుంది.' : 'Grain is weighed on electronic scales; biometric verification generates instant electronic Paddy Procurement Receipt (PPR).'
        },
        {
          num: 4,
          title: isTe ? '48 నుండి 72 గంటల్లో బ్యాంక్ ఖాతాలో సొమ్ము జమ' : 'Direct DBT Credit Within 48-72 Hours',
          desc: isTe ? 'మద్దతు ధర మరియు ₹500 బోనస్ మొత్తం ఎలాంటి మధ్యవర్తులు లేకుండా నేరుగా మీ ఆధార్ లింక్డ్ బ్యాంక్ ఖాతాలో జమ అవుతుంది.' : 'Payment with official bonus is credited directly into the farmer’s bank account within 2-3 working days.'
        }
      ],
      docs: isTe ? ['ధరణి పాస్‌బుక్', 'ఆధార్ కార్డు', 'బ్యాంక్ పాస్‌బుక్ కాపీ'] : ['Dharani Passbook', 'Farmer Aadhaar Card', 'Bank Passbook with IFSC'],
      portal: 'https://epaddy.telangana.gov.in',
      portalLabel: 'e-Paddy Procurement Portal',
      helpline: '1967 (Civil Supplies Toll-Free) / 1800 425 00333'
    }
  ];

  // 2. LIVE IMD RAIN & WEATHER ALERTS (DISTRICT-WISE)
  const weatherAlerts = [
    {
      id: 'rain-nalgonda',
      district: isTe ? 'నల్గొండ & సూర్యాపేట' : 'Nalgonda & Suryapet',
      condition: isTe ? 'భారీ వర్ష సూచన (హెచ్చరిక)' : 'Heavy Rain Warning (Alert)',
      type: 'heavy',
      temp: '26°C',
      rainfall: '65 mm (Expected)',
      wind: '35 km/h',
      humidity: '88%',
      advisory: isTe ? '⚠️ రైతులకు హెచ్చరిక: కళ్లాల్లో మరియు కొనుగోలు కేంద్రాల్లో ఉన్న వరి ధాన్యం రాశులపై టార్పాలిన్లు కప్పి భద్రపరచండి. పత్తి మరియు మిర్చి చేలల్లో నిలిచిన నీటిని కాలువల ద్వారా బయటకు పంపించండి.' : '⚠️ Farmer Advisory: Cover harvested Paddy grain heaps with waterproof tarpaulins immediately. Ensure quick field drainage for Cotton and Chilli crops.'
    },
    {
      id: 'rain-warangal',
      district: isTe ? 'వరంగల్ & మహబూబాబాద్' : 'Warangal & Mahabubabad',
      condition: isTe ? 'ఉరుములు, ఈదురుగాలులు' : 'Thunderstorm & Gusty Winds',
      type: 'thunder',
      temp: '27°C',
      rainfall: '35 mm',
      wind: '42 km/h',
      humidity: '82%',
      advisory: isTe ? '⚠️ పురుగుమందుల పిచికారీ నిలిపివేయండి: బలమైన ఈదురుగాలుల వల్ల నేడు పత్తి మరియు మిర్చి తోటల్లో రసాయన మందులు లేదా ఎరువుల పిచికారీ చేయవద్దు. పశువులను చెట్ల కింద కట్టేయకండి.' : '⚠️ Spray Advisory: Suspend all pesticide and fertiliser spraying on Cotton and Chilli crops today due to gusty winds and thunder. Keep livestock safe indoors.'
    },
    {
      id: 'rain-khammam',
      district: isTe ? 'ఖమ్మం & కొత్తగూడెం' : 'Khammam & Kothagudem',
      condition: isTe ? 'మధ్యస్థ వర్షం' : 'Moderate Rainfall',
      type: 'heavy',
      temp: '28°C',
      rainfall: '40 mm',
      wind: '25 km/h',
      humidity: '85%',
      advisory: isTe ? 'మిర్చి మరియు మొక్కజొన్న చేలల్లో నీటి నిల్వను నివారించండి. కొనుగోలు కేంద్రాల్లో ధాన్యం తేమ శాతం పెరగకుండా గన్నీ బ్యాగులను పొడిగా ఉంచండి.' : 'Prevent water logging in Chilli and Maize fields. Ensure gunny bags at procurement centers remain dry.'
    },
    {
      id: 'rain-karimnagar',
      district: isTe ? 'కరీంనగర్ & పెద్దపల్లి' : 'Karimnagar & Peddapalli',
      condition: isTe ? 'మేఘావృతం / తేలికపాటి జల్లులు' : 'Partly Cloudy / Light Showers',
      type: 'fair',
      temp: '29°C',
      rainfall: '10 mm',
      wind: '18 km/h',
      humidity: '72%',
      advisory: isTe ? 'వరి కోతలకు అనుకూల వాతావరణం. మధ్యాహ్నం తర్వాత కంబైన్ హార్వెస్టర్ల ద్వారా కోతలు చేపట్టవచ్చు. తేమ 17% లోపు ఉండేలా చూసుకోండి.' : 'Favourable weather for harvesting. Combine harvesters can operate smoothly. Ensure paddy moisture stays under 17%.'
    },
    {
      id: 'rain-nizamabad',
      district: isTe ? 'నిజామాబాద్ & కామారెడ్డి' : 'Nizamabad & Kamareddy',
      condition: isTe ? 'పొడి వాతావరణం / ఎండ' : 'Dry & Sunny Weather',
      type: 'fair',
      temp: '31°C',
      rainfall: '0 mm',
      wind: '14 km/h',
      humidity: '58%',
      advisory: isTe ? 'సోయాబీన్, పసుపు మరియు వరి ధాన్యం ఎండబెట్టడానికి అత్యంత అనుకూలం. మార్కెట్ యార్డులకు ధాన్యం రవాణా నిరభ్యంతరంగా చేయవచ్చు.' : 'Excellent drying weather for Paddy, Soybean, and Turmeric. Ideal for transporting produce to agricultural market yards.'
    }
  ];

  // 3. DAILY MANDI CROP PRICES (LIVE MSP & YARD RATES)
  const mandiData = {
    suryapet: {
      name: isTe ? 'సూర్యాపేట మార్కెట్ యార్డ్' : 'Suryapet Agri Market',
      crops: [
        { name: isTe ? 'సన్న వడ్లు (గ్రేడ్-ఏ / BPT/RNR)' : 'Paddy Grade-A (Superfine BPT/RNR)', bonus: isTe ? '+₹500 బోనస్' : '+₹500 Bonus', modal: '₹ 2,820', min: '₹ 2,320', max: '₹ 2,820', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'దొడ్డు వడ్లు (కామన్ వెరైటీ)' : 'Common Paddy (Coarse Variety)', bonus: isTe ? 'MSP కొనుగోలు' : 'Govt MSP', modal: '₹ 2,300', min: '₹ 2,200', max: '₹ 2,300', trend: 'stable', unit: 'Quintal' },
        { name: isTe ? 'పత్తి (పొడవు పింజ / Kapas)' : 'Cotton (Long Staple Kapas)', bonus: isTe ? 'CCI కౌంటర్లు' : 'CCI Centers', modal: '₹ 7,521', min: '₹ 7,100', max: '₹ 7,650', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'కంది (రెడ్ గ్రామ్)' : 'Red Gram / Toor Dal (Kandi)', bonus: isTe ? 'రైతు మద్దతు ధర' : 'Procurement', modal: '₹ 7,550', min: '₹ 7,200', max: '₹ 7,800', trend: 'up', unit: 'Quintal' }
      ]
    },
    warangal: {
      name: isTe ? 'వరంగల్ ఎనుమాముల మార్కెట్' : 'Warangal Enumamula Market Yard',
      crops: [
        { name: isTe ? 'పత్తి (Kapas Cotton)' : 'Cotton (Kapas)', bonus: isTe ? 'భారీ రాబడులు' : 'High Volume', modal: '₹ 7,580', min: '₹ 7,200', max: '₹ 7,720', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'తేజ మిర్చి (రెడ్ చిల్లీ)' : 'Red Chilli (Teja Mirchi)', bonus: isTe ? 'ఎగుమతి డిమాండ్' : 'Export Quality', modal: '₹ 16,800', min: '₹ 14,000', max: '₹ 18,500', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'సన్న వడ్లు (+₹500 బోనస్)' : 'Superfine Paddy (+₹500 Bonus)', bonus: isTe ? 'ప్రభుత్వ బోనస్' : 'Govt Bonus', modal: '₹ 2,820', min: '₹ 2,320', max: '₹ 2,820', trend: 'stable', unit: 'Quintal' },
        { name: isTe ? 'మొక్కజొన్న (Maize Corn)' : 'Maize / Corn (Mokka Jonna)', bonus: isTe ? 'స్థిర ధర' : 'Stable Rate', modal: '₹ 2,225', min: '₹ 2,050', max: '₹ 2,280', trend: 'stable', unit: 'Quintal' }
      ]
    },
    khammam: {
      name: isTe ? 'ఖమ్మం మిర్చి & అగ్రికల్చర్ యార్డ్' : 'Khammam Mirchi & Agri Market',
      crops: [
        { name: isTe ? 'ఖమ్మం తేజ మిర్చి (Grade-1)' : 'Khammam Teja Red Chilli', bonus: isTe ? 'టాప్ డిమాండ్' : 'Top Rate', modal: '₹ 17,400', min: '₹ 15,000', max: '₹ 18,900', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'పత్తి (Kapas)' : 'Cotton (Kapas)', bonus: isTe ? 'CCI ధర' : 'CCI MSP', modal: '₹ 7,521', min: '₹ 7,150', max: '₹ 7,600', trend: 'stable', unit: 'Quintal' },
        { name: isTe ? 'వరి ధాన్యం (సన్నాలు)' : 'Fine Paddy (BPT 5204)', bonus: isTe ? 'బోనస్ వర్తింపు' : 'Bonus Active', modal: '₹ 2,820', min: '₹ 2,320', max: '₹ 2,820', trend: 'up', unit: 'Quintal' }
      ]
    },
    nizamabad: {
      name: isTe ? 'నిజామాబాద్ పసుపు & ధాన్యం యార్డ్' : 'Nizamabad Turmeric & Grain Market',
      crops: [
        { name: isTe ? 'పసుపు (నిజామాబాద్ అమ్ముర్)' : 'Turmeric (Armoor Nizamabad)', bonus: isTe ? 'బోర్డు ప్రారంభం' : 'Board Active', modal: '₹ 13,800', min: '₹ 12,200', max: '₹ 14,900', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'సోయాబీన్ (Soybean)' : 'Soybean Yellow', bonus: isTe ? 'ఆయిల్ మిల్లులు' : 'High Demand', modal: '₹ 4,892', min: '₹ 4,600', max: '₹ 5,050', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'వరి సన్నాలు (+₹500 బోనస్)' : 'Superfine Paddy (RNR 15048)', bonus: isTe ? 'బోనస్ అమలు' : 'Bonus Implemented', modal: '₹ 2,820', min: '₹ 2,320', max: '₹ 2,820', trend: 'stable', unit: 'Quintal' }
      ]
    },
    nalgonda: {
      name: isTe ? 'నల్గొండ ధాన్యం & పత్తి మార్కెట్' : 'Nalgonda Paddy & Cotton Market',
      crops: [
        { name: isTe ? 'సన్న వడ్లు (BPT / తెలంగాణ సోనా)' : 'Fine Paddy (Telangana Sona)', bonus: isTe ? '+₹500 బోనస్' : '+₹500 Bonus', modal: '₹ 2,820', min: '₹ 2,320', max: '₹ 2,820', trend: 'up', unit: 'Quintal' },
        { name: isTe ? 'పత్తి (Cotton)' : 'Cotton (CCI Purchase)', bonus: isTe ? 'తేమ 12% లోపు' : 'Moisture < 12%', modal: '₹ 7,521', min: '₹ 7,050', max: '₹ 7,620', trend: 'stable', unit: 'Quintal' },
        { name: isTe ? 'కంది (Toor Dal)' : 'Red Gram (Kandi)', bonus: isTe ? 'మద్దతు ధర' : 'MSP Center', modal: '₹ 7,550', min: '₹ 7,150', max: '₹ 7,700', trend: 'up', unit: 'Quintal' }
      ]
    }
  };

  // 4. DAILY FARMERS NEWS FEED (TELANGANA & INDIA) + DEVELOPER CUSTOM NEWS
  const defaultNewsItems = [
    {
      id: 'news-tg-1',
      category: 'tg-news',
      tag: isTe ? 'తెలంగాణ మద్దతు ధర' : 'TELANGANA MSP',
      date: isTe ? 'నేడు, 14 నవంబర్ 2026' : 'Today, 14 Nov 2026',
      title: isTe ? 'వరి కొనుగోళ్లు ముమ్మరం: సన్న రకాలకు ₹500 బోనస్‌తో ₹2,820 చెల్లింపు' : 'Telangana Paddy Procurement: Fine Varieties Get ₹500 Bonus (₹2,820/Qtl)',
      desc: isTe ? 'రాష్ట్రవ్యాప్తంగా 7,145 కొనుగోలు కేంద్రాలు ప్రారంభమయ్యాయి. సన్న బియ్యం రకాలకు ప్రభుత్వం క్వింటాలుకు ₹500 బోనస్ అందిస్తోంది. ధాన్యంలో తేమ 17% మించకుండా చూసుకోవాలని అధికారులు సూచించారు.' : 'Over 7,145 purchase centers active across Telangana. Grade-A fine paddy receives ₹500/quintal bonus reaching ₹2,820. Moisture must remain below 17%.'
    },
    {
      id: 'news-tg-2',
      category: 'tg-news',
      tag: isTe ? 'రైతు రుణమాఫీ' : 'TELANGANA LOAN',
      date: isTe ? 'నేడు, 14 నవంబర్ 2026' : 'Today, 14 Nov 2026',
      title: isTe ? 'రైతు రుణమాఫీ 4వ విడత: రేషన్ కార్డు గ్రీవెన్స్‌ల పరిష్కారం' : 'Rythu Runa Mafi Phase 4: Special Counters for Ration Card Grievances',
      desc: isTe ? 'కుటుంబ ఆధార్ లేదా రేషన్ కార్డు సమస్యలతో నిలిచిపోయిన రుణాల పరిష్కారానికి అన్ని మండల కేంద్రాల్లో ప్రత్యేక హెల్ప్ డెస్కులు ఏర్పాటు చేశారు. సరైన పత్రాలు సమర్పించిన వెంటనే నిధులు విడుదలవుతాయి.' : 'Special helpdesks opened at Mandal Agriculture Offices to resolve family Aadhaar and ration card discrepancies for instant loan waiver clearance.'
    },
    {
      id: 'news-india-1',
      category: 'india-news',
      tag: isTe ? 'కేంద్ర పథకం' : 'INDIA SCHEME',
      date: isTe ? '14 నవంబర్ 2026' : '14 Nov 2026',
      title: isTe ? 'పీఎం కిసాన్ 19వ విడత: ఇ-కేవైసీ (e-KYC) పూర్తి చేయాలని కేంద్రం ఆదేశం' : 'PM-Kisan 19th Installment: Complete e-KYC Verification Deadline',
      desc: isTe ? 'పీఎం కిసాన్ తదుపరి విడత ₹2,000 పొందడానికి రైతులు pmkisan.gov.in లో లేదా సమీప సీఎస్‌సీ కేంద్రంలో ఫేషియల్ లేదా ఆధార్ ఓటీపీ ద్వారా ఇ-కేవైసీ పూర్తి చేయాలని వ్యవసాయ మంత్రిత్వ శాఖ కోరింది.' : 'Ministry reminds farmers to complete mandatory OTP or facial e-KYC on pmkisan.gov.in to receive the upcoming ₹2,000 credit without interruption.'
    },
    {
      id: 'news-tg-3',
      category: 'tg-news',
      tag: isTe ? 'డ్రిప్ సబ్సిడీ' : 'TELANGANA DRIP',
      date: isTe ? '13 నవంబర్ 2026' : '13 Nov 2026',
      title: isTe ? 'సూక్ష్మ సేద్యం (డ్రిప్ & స్ప్రింక్లర్) తాజా కోటా విడుదల: 80-90% సబ్సిడీ' : 'Fresh Quota Released for Drip & Sprinkler Micro-Irrigation (80-90% Subsidy)',
      desc: isTe ? 'ఉద్యానవన శాఖ ఆధ్వర్యంలో తాజా డ్రిప్ కోటా మంజూరైంది. చిన్న, సన్నకారు రైతులకు 80-90%, ఎస్సీ/ఎస్టీలకు 100% సబ్సిడీ లభిస్తుంది. మీసేవ కేంద్రాల ద్వారా దరఖాస్తు చేసుకోవచ్చు.' : 'Horticulture Department opened fresh quotas for subsidized drip irrigation. SC/ST farmers get 100% subsidy, while small farmers receive 80-90%.'
    },
    {
      id: 'news-india-2',
      category: 'india-news',
      tag: isTe ? 'ఎరువుల లభ్యత' : 'INDIA FERTILISER',
      date: isTe ? '13 నవంబర్ 2026' : '13 Nov 2026',
      title: isTe ? 'రబీ సీజన్‌కు యూరియా, డీఏపీ నిల్వలు పుష్కలం: కేంద్ర మంత్రిత్వ శాఖ' : 'Adequate Urea & DAP Fertiliser Stocks Assured for Rabi Season',
      desc: isTe ? 'రబీ సాగుకు దేశవ్యాప్తంగా నానో యూరియా మరియు డీఏపీ నిల్వలు పుష్కలంగా ఉన్నాయని, నిర్ణీత ఎంఆర్‌పీ ధరలకే సహకార సంఘాల ద్వారా పంపిణీ చేయబడుతుందని కేంద్ర ఎరువుల శాఖ ప్రకటించింది.' : 'Central ministry confirmed sufficient availability of DAP, Urea, and Nano Urea for Rabi cropping with strict monitoring against black marketing.'
    },
    {
      id: 'news-tg-4',
      category: 'tg-news',
      tag: isTe ? 'వ్యవసాయ విద్యుత్' : 'TELANGANA POWER',
      date: isTe ? '12 నవంబర్ 2026' : '12 Nov 2026',
      title: isTe ? 'ఉచిత 24 గంటల విద్యుత్: మోటార్లకు కెపాసిటర్లు తప్పనిసరి' : '24x7 Free Farm Electricity: Discoms Advise Automatic Capacitors',
      desc: isTe ? 'వ్యవసాయ పంపుసెట్లకు లోవోల్టేజ్ సమస్య రాకుండా మరియు ట్రాన్స్‌ఫార్మర్లు కాలిపోకుండా నిరోధించడానికి ప్రతి బోరు మోటారుకు కెపాసిటర్లను బిగించాలని విద్యుత్ పంపిణీ సంస్థలు (డిస్కంలు) కోరాయి.' : 'Discoms advise farmers to install 10-15 KVAR capacitors on agricultural pump motors to avoid low-voltage burnouts and stabilize local transformers.'
    }
  ];

  // Retrieve Custom Articles Posted by Developer/Admin from LocalStorage
  let customNews = [];
  try {
    const raw = localStorage.getItem('agrocalc_custom_news');
    if (raw) customNews = JSON.parse(raw);
  } catch (e) {
    customNews = [];
  }

  const allNewsItems = [...customNews, ...defaultNewsItems];

  const renderContent = () => {
    const q = searchQuery.toLowerCase().trim();

    // Filter Scheme Guides
    const filteredSchemes = schemeGuides.filter(item => {
      const matchCat = activeFilter === 'all' || activeFilter === 'schemes' || activeFilter === 'videos';
      const text = (item.title + ' ' + item.sub + ' ' + item.eligibility + ' ' + item.docs.join(' ')).toLowerCase();
      const matchSearch = !q || text.includes(q);
      return matchCat && matchSearch;
    });

    // Filter Weather Alerts
    const filteredWeather = weatherAlerts.filter(item => {
      const matchCat = activeFilter === 'all' || activeFilter === 'weather';
      const text = (item.district + ' ' + item.condition + ' ' + item.advisory).toLowerCase();
      const matchSearch = !q || text.includes(q);
      return matchCat && matchSearch;
    });

    // Filter News Articles
    const filteredNews = allNewsItems.filter(item => {
      const matchCat = activeFilter === 'all' ||
        (activeFilter === 'tg-news' && (item.category === 'tg-news' || item.tag.includes('TELANGANA'))) ||
        (activeFilter === 'india-news' && (item.category === 'india-news' || item.tag.includes('INDIA')));
      const text = (item.title + ' ' + item.desc + ' ' + item.tag).toLowerCase();
      const matchSearch = !q || text.includes(q);
      return matchCat && matchSearch;
    });

    const isPushActive = typeof Notification !== 'undefined' && Notification.permission === 'granted';
    const activeMandiObj = mandiData[activeMandi] || mandiData.suryapet;

    container.innerHTML = `
      <!-- Hero Banner -->
      <div class="news-hero-banner">
        <div class="news-hero-left">
          <div class="news-pulse-badge">
            <span class="pulse-dot"></span>
            <span>${isTe ? 'రైతు సమాచారం & అధికారిక పథకాల గైడ్' : 'OFFICIAL SCHEMES & FARMER ADVISORY HUB'}</span>
          </div>
          <h2>📰 ${isTe ? 'రైతు వార్తలు, వర్ష హెచ్చరికలు & ప్రభుత్వ పథకాలు' : 'Farmers News, Advisories & Govt Schemes Hub'}</h2>
          <p>${isTe ? 'తెలంగాణ & కేంద్ర ప్రభుత్వ పథకాలు, అర్హత వివరాలు, దరఖాస్తు వీడియో ప్రాసెస్. లైవ్ గ్రామ వాతావరణం & మార్కెట్ ధరల కోసం Live Agri ట్యాబ్ చూడండి.' : 'Telangana & Central govt schemes, official links, and application guides. Use the Live Agri dashboard for real-time village weather and mandi feeds.'}</p>
        </div>

        <div style="display:flex; flex-wrap:wrap; gap:0.6rem; align-items:center;">
          ${(typeof window !== 'undefined' && window.AgroAdmin?.isAuthenticated?.()) ? `
          <!-- Authenticated Admin Publisher Trigger Button -->
          <button class="btn-dev-publisher" id="btn-open-dev-pub" title="Admin Content Manager">
            <span>🔐</span>
            <span>${isTe ? 'అడ్మిన్ ప్యానెల్' : 'Admin Panel'}</span>
          </button>` : ''}

          <!-- Push Notifications Toggle Button -->
          <button class="btn-notif-toggle ${isPushActive ? 'active' : ''}" id="btn-toggle-notifs" title="Toggle Push Notifications">
            <span>${isPushActive ? '🔔' : '🔕'}</span>
            <span>${isPushActive ? (isTe ? 'నోటిఫికేషన్లు ఆన్' : 'Alerts Active') : (isTe ? 'నోటిఫికేషన్లు పొందండి' : 'Enable Alerts')}</span>
          </button>

          <!-- Refresh Live Feed Button -->
          <button class="btn-refresh-news" id="btn-sync-news">
            <span class="refresh-spin">🔄</span>
            <span>${isTe ? 'లైవ్ డేటా తనిఖీ' : 'Sync Live Feeds'}</span>
          </button>
        </div>
      </div>

      <!-- Quick Metrics Strip -->
      <div class="news-quick-stats">
        <div class="stat-strip-card">
          <div class="stat-strip-icon" style="background:#dcfce7; color:#15803d;">🌾</div>
          <div>
            <div class="stat-strip-val">₹ 2,820 / Qtl</div>
            <div class="stat-strip-lbl">${isTe ? 'పాత వరి ధర ఉదాహరణ' : 'Illustrative paddy price'}</div>
          </div>
        </div>
        <div class="stat-strip-card">
          <div class="stat-strip-icon badge-warn">💰</div>
          <div>
            <div class="stat-strip-val">₹ 2,00,000</div>
            <div class="stat-strip-lbl">${isTe ? 'రైతు రుణమాఫీ పరిమితి' : 'Crop Loan Waiver Cap'}</div>
          </div>
        </div>
        <div class="stat-strip-card" style="cursor:pointer;" onclick="window.openPlatformSection && window.openPlatformSection('weather')">
          <div class="stat-strip-icon" style="background:#e0f2fe; color:#0369a1;">🌧️</div>
          <div>
            <div class="stat-strip-val">${isTe ? 'గ్రామ వాతావరణం' : 'Village Weather'}</div>
            <div class="stat-strip-lbl">${isTe ? 'లైవ్ వాతావరణ సూచన చూడండి →' : 'Open Village Weather →'}</div>
          </div>
        </div>
        <div class="stat-strip-card" style="cursor:pointer;" onclick="window.openPlatformSection && window.openPlatformSection('schemes')">
          <div class="stat-strip-icon" style="background:#f3e8ff; color:#7c3aed;">🏛️</div>
          <div>
            <div class="stat-strip-val">${isTe ? 'అర్హత తనిఖీ' : 'Eligibility Check'}</div>
            <div class="stat-strip-lbl">${isTe ? 'పథకాల అర్హత చూడండి →' : 'Check Govt Schemes →'}</div>
          </div>
        </div>
      </div>

      <!-- Search & Category Filters Row -->
      <div class="news-controls-row">
        <div class="news-search-input-box">
          <span class="news-search-icon">🔍</span>
          <input type="text" id="news-search-input" value="${escapeHtml(searchQuery)}" placeholder="${isTe ? 'పథకం, వర్ష హెచ్చరిక, లేదా మార్కెట్ ధర వెతకండి (ఉదా. రుణమాఫీ, వర్షం, వరి బోనస్, పత్తి, డ్రిప్)...' : 'Search schemes, rain alerts, or mandi prices (e.g. loan waiver, rain, paddy bonus, cotton, drip)...'}">
        </div>

        <div class="news-filter-pills-row">
          <button class="news-filter-pill ${activeFilter === 'all' ? 'active' : ''}" data-filter="all">
            🌟 ${isTe ? 'అన్నీ (All)' : 'All Updates'}
          </button>
          <button class="news-filter-pill ${activeFilter === 'tg-news' ? 'active' : ''}" data-filter="tg-news">
            🌾 ${isTe ? 'తెలంగాణ వార్తలు (Telangana)' : 'Telangana News'}
          </button>
          <button class="news-filter-pill ${activeFilter === 'india-news' ? 'active' : ''}" data-filter="india-news">
            🇮🇳 ${isTe ? 'జాతీయ వార్తలు (India)' : 'India News'}
          </button>
          <button class="news-filter-pill ${activeFilter === 'weather' ? 'active' : ''}" data-filter="weather">
            🌧️ ${isTe ? 'వర్ష & వాతావరణం (Rain Alert)' : 'Rain & Weather'}
          </button>
          <button class="news-filter-pill ${activeFilter === 'mandi' ? 'active' : ''}" data-filter="mandi">
            💰 ${isTe ? 'మార్కెట్ ధరలు (Mandi Prices)' : 'Mandi Crop Rates'}
          </button>
          <button class="news-filter-pill ${activeFilter === 'schemes' ? 'active' : ''}" data-filter="schemes">
            🏛️ ${isTe ? 'ప్రభుత్వ పథకాలు (Schemes)' : 'Govt Schemes'}
          </button>
          <button class="news-filter-pill ${activeFilter === 'videos' ? 'active' : ''}" data-filter="videos">
            🎥 ${isTe ? 'వీడియో ప్రాసెస్ (Video Guides)' : 'Video Guides'}
          </button>
        </div>
      </div>

      <!-- SECTION 1: LIVE RAIN & WEATHER ALERTS (IMD DISTRICTS) -->
      ${(activeFilter === 'all' || activeFilter === 'weather') && filteredWeather.length > 0 ? `
        <div class="news-section-header" style="margin-top:1.5rem;">
          <h3>
            <span>🌧️</span>
            <span>${isTe ? 'జిల్లా వాతావరణ ఉదాహరణలు' : 'District Weather Examples'}</span>
          </h3>
          <span class="news-section-badge">${filteredWeather.length} ${isTe ? 'జిల్లాలు' : 'Districts'}</span>
        </div>

        <p>${isTe ? 'ఇవి నమూనాలు మాత్రమే. తాజా వివరాల కోసం గ్రామ వాతావరణం చూడండి.' : 'Illustrative scenarios only. Open Village Weather for current conditions.'}</p>
        <div class="weather-card-grid">
          ${filteredWeather.map(w => `
            <div class="weather-alert-card rain-${w.type}">
              <div class="weather-card-header">
                <div class="weather-district-name">
                  <span>📍</span>
                  <span>${w.district}</span>
                </div>
                <span class="weather-condition-pill ${w.type}">${w.condition}</span>
              </div>

              <div class="weather-metrics-row">
                <span class="weather-metric-pill">🌡️ ${w.temp}</span>
                <span class="weather-metric-pill">🌧️ ${w.rainfall}</span>
                <span class="weather-metric-pill">💨 ${w.wind}</span>
                <span class="weather-metric-pill">💧 ${w.humidity}</span>
              </div>

              <div class="weather-advisory-box">
                ${w.advisory}
              </div>

              <button class="btn-share-news" style="width:100%;" data-share-weather="${w.id}">
                <span>💬</span>
                <span>${isTe ? 'వాతావరణ ఉదాహరణను పంచుకోండి' : 'Share Weather Example'}</span>
              </button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <!-- SECTION 2: LIVE MANDI CROP PRICES & MSP PROCUREMENTS -->
      ${(activeFilter === 'all' || activeFilter === 'mandi') ? `
        <div class="news-section-header" style="margin-top:2rem;">
          <h3>
            <span>💰</span>
            <span>${isTe ? 'మండి ధరల ఉదాహరణలు' : 'Mandi Price Examples'}</span>
          </h3>
          <span class="news-section-badge">${isTe ? 'నమూనా' : 'Illustrative'}</span>
        </div>
        <p>${isTe ? 'ఇవి ప్రస్తుత ధరలు లేదా చెల్లించాల్సిన మద్దతు ధరలు కావు.' : 'These examples do not represent current market quotes or payable support prices.'}</p>

        <!-- Mandi District Selector -->
        <div class="mandi-selector-row">
          <span style="font-size:0.85rem; font-weight:700; color:var(--text-sub);">${isTe ? 'మార్కెట్ యార్డ్ ఎంపిక:' : 'Select Mandi Yard:'}</span>
          <button class="mandi-pill ${activeMandi === 'suryapet' ? 'active' : ''}" data-mandi="suryapet">Suryapet</button>
          <button class="mandi-pill ${activeMandi === 'warangal' ? 'active' : ''}" data-mandi="warangal">Warangal</button>
          <button class="mandi-pill ${activeMandi === 'khammam' ? 'active' : ''}" data-mandi="khammam">Khammam</button>
          <button class="mandi-pill ${activeMandi === 'nizamabad' ? 'active' : ''}" data-mandi="nizamabad">Nizamabad</button>
          <button class="mandi-pill ${activeMandi === 'nalgonda' ? 'active' : ''}" data-mandi="nalgonda">Nalgonda</button>
        </div>

        <div class="mandi-price-grid">
          ${activeMandiObj.crops.map(c => `
            <div class="crop-price-card">
              <div>
                <div class="crop-card-top">
                  <div>
                    <h4 class="crop-name">${c.name}</h4>
                    <span class="crop-variety">${activeMandiObj.name}</span>
                  </div>
                  <span class="price-trend-tag ${c.trend}">
                    ${c.trend === 'up' ? '▲ ' + (isTe ? 'పెరిగింది' : 'Up') : c.trend === 'down' ? '▼ ' + (isTe ? 'తగ్గింది' : 'Down') : '━ ' + (isTe ? 'స్థిరం' : 'Stable')}
                  </span>
                </div>

                <div class="crop-price-hero">
                  <div>
                    <div style="font-size:0.75rem; color:var(--text-sub); text-transform:uppercase;">Modal Price / సగటు ధర</div>
                    <div class="crop-hero-val">${c.modal} <span style="font-size:0.85rem; color:var(--text-sub); font-weight:600;">/ ${c.unit}</span></div>
                  </div>
                  <span class="crop-hero-bonus">${c.bonus}</span>
                </div>

                <div class="crop-range-strip">
                  <span>Min: <strong>${c.min}</strong></span>
                  <span>Max: <strong>${c.max}</strong></span>
                </div>
              </div>

              <button class="btn-share-news" style="width:100%;" data-share-crop="${c.name}" data-crop-price="${c.modal}" data-crop-mandi="${activeMandiObj.name}">
                <span>💬</span>
                <span>${isTe ? 'ధర ఉదాహరణను పంచుకోండి' : 'Share Price Example'}</span>
              </button>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <!-- SECTION 3: SCHEME PROCESS GUIDES WITH VIDEO PROCESS BUTTONS -->
      ${(activeFilter === 'all' || activeFilter === 'schemes' || activeFilter === 'videos') && filteredSchemes.length > 0 ? `
        <div class="news-section-header" style="margin-top:2rem;">
          <h3>
            <span>📋</span>
            <span>${isTe ? 'ప్రభుత్వ పథకాలు & దరఖాస్తు చేసుకునే పూర్తి విధానం' : 'Government Schemes: Step-by-Step Application Process'}</span>
          </h3>
          <span class="news-section-badge">${filteredSchemes.length} ${isTe ? 'పథకాలు' : 'Schemes'}</span>
        </div>

        <div>
          ${filteredSchemes.map(s => `
            <div class="scheme-process-card" id="${s.id}">
              <div class="scheme-card-header">
                <div class="scheme-title-box">
                  <h4>${s.title}</h4>
                  <p>${s.sub}</p>
                </div>
                <div class="scheme-benefit-badge">${s.badge}</div>
              </div>

              <!-- Eligibility -->
              <div class="scheme-meta-box">
                <strong>${isTe ? '👤 అర్హత (Eligibility):' : '👤 Eligibility:'}</strong> ${s.eligibility}
              </div>

              <!-- Chronological Process Timeline -->
              <div style="font-size:0.88rem; font-weight:800; color:var(--text-main); margin-top:0.75rem; text-transform:uppercase; letter-spacing:0.5px;">
                ${isTe ? '📌 దరఖాస్తు చేసుకునే క్రమపద్ధతి (Step-by-Step Process):' : '📌 Step-by-Step Application Timeline:'}
              </div>
              <div class="process-timeline">
                ${s.steps.map(step => `
                  <div class="process-step-item">
                    <div class="process-step-num">${step.num}</div>
                    <div class="process-step-content">
                      <div class="process-step-title">${step.title}</div>
                      <p class="process-step-desc">${step.desc}</p>
                    </div>
                  </div>
                `).join('')}
              </div>

              <!-- Documents Checklist -->
              <div class="doc-checklist-box">
                <div class="doc-checklist-title">
                  <span>📄</span>
                  <span>${isTe ? 'కావలసిన పత్రాలు (Required Documents):' : 'Required Documents Checklist:'}</span>
                </div>
                <div class="doc-pills-row">
                  ${s.docs.map(doc => `
                    <span class="doc-pill">✓ ${doc}</span>
                  `).join('')}
                </div>
              </div>

              <!-- Action Bar With Video Button -->
              <div class="scheme-action-bar">
                <div style="display:flex; align-items:center; gap:0.6rem; flex-wrap:wrap;">
                  <a href="${s.portal}" target="_blank" rel="noopener" class="scheme-portal-link">
                    <span>🌐</span>
                    <span>${s.portalLabel} ➔</span>
                  </a>
                  
                  <!-- Video Process Modal Trigger -->
                  <button class="btn-video-guide" data-open-video="${s.id}">
                    <span>🎥</span>
                    <span>${isTe ? 'వీడియో ప్రాసెస్ చూడండి' : 'Watch Video Guide'}</span>
                  </button>

                  <span class="scheme-helpline">📞 ${s.helpline}</span>
                </div>

                <div>
                  <button class="btn-share-news" data-share-scheme="${s.id}">
                    <span>💬</span>
                    <span>${isTe ? 'వాట్సాప్‌లో షేర్ చేయండి' : 'Share Process on WhatsApp'}</span>
                  </button>
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <!-- SECTION 4: TELANGANA & ALL-INDIA FARMERS NEWS FEED -->
      ${(activeFilter === 'all' || activeFilter === 'tg-news' || activeFilter === 'india-news') && filteredNews.length > 0 ? `
        <div class="news-section-header" style="margin-top:2rem;">
          <h3>
            <span>📰</span>
            <span>${isTe ? 'తాజా వ్యవసాయ & రైతు వార్తలు (Daily Farmers News Feed)' : 'Today\'s Daily Farmers News Feed'}</span>
          </h3>
          <span class="news-section-badge">${filteredNews.length} ${isTe ? 'వార్తలు' : 'Articles'}</span>
        </div>

        <div class="news-grid">
          ${filteredNews.map(n => {
            const safeTag = escapeHtml(n.tag);
            const safeDate = escapeHtml(n.date);
            const safeTitle = escapeHtml(n.title);
            const safeDesc = escapeHtml(n.desc);
            const safeVid = safeUrl(n.videoUrl);
            return `
            <div class="news-article-card ${n.isCustom ? 'custom-dev-card' : ''}">
              <div>
                <div class="news-card-top">
                  <div style="display:flex; align-items:center; gap:0.4rem;">
                    <span class="news-tag ${String(n.tag).includes('ALERT') ? 'alert-tag' : String(n.tag).includes('MSP') || String(n.tag).includes('TELANGANA') ? 'scheme-tag' : ''}">${safeTag}</span>
                    ${n.isCustom ? `<span class="dev-badge-posted">⚡ ADMIN POSTED</span>` : ''}
                  </div>
                  <div style="display:flex; align-items:center; gap:0.5rem;">
                    <span class="news-date">${safeDate}</span>
                    ${n.isCustom ? `<button class="btn-dev-delete" data-delete-news="${escapeHtml(n.id)}" title="Delete this post">🗑️</button>` : ''}
                  </div>
                </div>
                <h4 class="news-card-title">${safeTitle}</h4>
                <p class="news-card-desc">${safeDesc}</p>
                ${safeVid ? `
                  <div style="margin:0.5rem 0;">
                    <button class="btn-video-guide" style="padding:0.35rem 0.75rem; font-size:0.75rem;" data-open-url="${escapeHtml(safeVid)}">
                      <span>🎥</span> <span>${isTe ? 'వీడియో చూడండి' : 'Watch Video Guide'}</span>
                    </button>
                  </div>
                ` : ''}
              </div>

              <div class="news-card-actions">
                <button class="btn-share-news" style="width:100%;" data-share-news="${escapeHtml(n.id)}">
                  <span>💬</span>
                  <span>${isTe ? 'వాట్సాప్ షేర్' : 'Share on WhatsApp'}</span>
                </button>
              </div>
            </div>
          `;
          }).join('')}
        </div>
      ` : ''}

      <!-- Empty State -->
      ${filteredSchemes.length === 0 && filteredWeather.length === 0 && filteredNews.length === 0 ? `
        <div style="text-align:center; padding:3rem 1rem; color:var(--text-sub);">
          <div style="font-size:2.5rem; margin-bottom:0.5rem;">🔍</div>
          <h3>${isTe ? 'ఎలాంటి ఫలితాలు లభించలేదు' : 'No Matching Schemes or News Found'}</h3>
          <p>${isTe ? 'మరొక పదం శోధించండి లేదా ఫిల్టర్‌ని మార్చండి.' : 'Try a different search query or reset the filter.'}</p>
          <button class="btn-action-save" id="btn-reset-filters" style="margin-top:1rem; border-color:#059669; color:#059669;">
            ${isTe ? 'అన్నింటినీ చూపించు (Reset)' : 'Show All Updates'}
          </button>
        </div>
      ` : ''}
    `;

    // 1. Search Input Handler
    const searchInp = document.getElementById('news-search-input');
    if (searchInp) {
      searchInp.oninput = (e) => {
        searchQuery = e.target.value;
        renderContent();
        const freshInp = document.getElementById('news-search-input');
        if (freshInp) {
          freshInp.focus();
          freshInp.selectionStart = freshInp.selectionEnd = freshInp.value.length;
        }
      };
    }

    // 2. Filter Pills Handler
    document.querySelectorAll('.news-filter-pill').forEach(pill => {
      pill.onclick = () => {
        activeFilter = pill.dataset.filter;
        renderContent();
      };
    });

    // 3. Mandi Selector Handler
    document.querySelectorAll('.mandi-pill').forEach(pill => {
      pill.onclick = () => {
        activeMandi = pill.dataset.mandi;
        renderContent();
      };
    });

    // 4. Reset Button Handler
    const resetBtn = document.getElementById('btn-reset-filters');
    if (resetBtn) {
      resetBtn.onclick = () => {
        activeFilter = 'all';
        searchQuery = '';
        renderContent();
      };
    }

    // 5. Refresh News Feed (fetches server-backed news or opens Live Agri dashboard)
    const refreshBtn = document.getElementById('btn-sync-news');
    if (refreshBtn) {
      refreshBtn.onclick = async () => {
        refreshBtn.classList.add('rotating');
        try {
          if (typeof window.AgroAdmin?.syncPublishedNews === 'function') {
            await window.AgroAdmin.syncPublishedNews();
          }
          if (typeof window.AgroLiveAgri?.refreshAll === 'function') {
            await window.AgroLiveAgri.refreshAll();
          }
          showToast(isTe ? '✅ లైవ్ డేటా తనిఖీ పూర్తయింది.' : '✅ Live feeds synced.');
        } catch (err) {
          showToast(isTe ? '⚠️ లైవ్ ఫీడ్ అందలేదు (రిఫరెన్స్ డేటా చూపబడుతోంది).' : '⚠️ Live feed unavailable; showing cached reference items.');
        } finally {
          refreshBtn.classList.remove('rotating');
        }
      };
    }

    // 5b. Safe URL openers for custom articles
    document.querySelectorAll('[data-open-url]').forEach(btn => {
      btn.onclick = () => {
        const u = safeUrl(btn.getAttribute('data-open-url'));
        if (u) window.open(u, '_blank', 'noopener,noreferrer');
      };
    });

    // 6. Developer News Publisher Open Button
    const openDevPubBtn = document.getElementById('btn-open-dev-pub');
    if (openDevPubBtn) {
      openDevPubBtn.onclick = () => openDevPublisherModal();
    }

    // 7. Toggle Push Notifications
    const notifBtn = document.getElementById('btn-toggle-notifs');
    if (notifBtn) {
      notifBtn.onclick = () => requestPushPermission();
    }

    // 8. Video Guide Modal Triggers
    document.querySelectorAll('[data-open-video]').forEach(btn => {
      btn.onclick = () => {
        const sId = btn.getAttribute('data-open-video');
        const s = schemeGuides.find(x => x.id === sId);
        if (s) openVideoGuideModal(s);
      };
    });

    // 9. Scheme WhatsApp Share
    document.querySelectorAll('[data-share-scheme]').forEach(btn => {
      btn.onclick = () => {
        const sId = btn.getAttribute('data-share-scheme');
        const s = schemeGuides.find(x => x.id === sId);
        if (!s) return;

        let stepsText = '';
        s.steps.forEach(st => {
          stepsText += `${st.num}. *${st.title}*:\n   ${st.desc}\n`;
        });

        const slip = `🌾 *AgroCalc - ${s.title}*\n` +
          `-----------------------------------\n` +
          `💰 *Benefit / లబ్ది*: ${s.badge}\n` +
          `👤 *Eligibility / అర్హత*: ${s.eligibility}\n\n` +
          `📌 *Step-by-Step Application Process (దరఖాస్తు విధానం)*:\n` +
          stepsText + `\n` +
          `📄 *Required Documents (కావలసిన పత్రాలు)*:\n` +
          s.docs.map(d => `• ${d}`).join('\n') + `\n\n` +
          `🎥 *Video Guide*: ${s.videoUrl}\n` +
          `🌐 *Official Portal*: ${s.portal}\n` +
          `📞 *Helpline*: ${s.helpline}\n` +
          `-----------------------------------\n` +
          `📲 Shared from AgroCalc App`;

        shareWhatsApp(slip);
      };
    });

    // 10. Weather WhatsApp Share
    document.querySelectorAll('[data-share-weather]').forEach(btn => {
      btn.onclick = () => {
        const wId = btn.getAttribute('data-share-weather');
        const w = weatherAlerts.find(x => x.id === wId);
        if (!w) return;

        const slip = `🌧️ *AgroCalc - వాతావరణ నమూనా (Illustrative Weather Scenario)*\n` +
          `📍 *జిల్లా / District*: ${w.district}\n` +
          `⚠️ *పరిస్థితి*: ${w.condition}\n` +
          `🌡️ ఉష్ణోగ్రత: ${w.temp} | వర్షం: ${w.rainfall}\n` +
          `-----------------------------------\n` +
          `${w.advisory}\n` +
          `-----------------------------------\n` +
          `📲 Example only. Check Village Weather or official forecasts for current conditions.`;

        shareWhatsApp(slip);
      };
    });

    // 11. Mandi Crop Price Share
    document.querySelectorAll('[data-share-crop]').forEach(btn => {
      btn.onclick = () => {
        const cropName = btn.getAttribute('data-share-crop');
        const price = btn.getAttribute('data-crop-price');
        const mandi = btn.getAttribute('data-crop-mandi');

        const slip = `💰 *AgroCalc - మండి ధర నమూనా (Illustrative Mandi Price)*\n` +
          `📍 *మార్కెట్*: ${mandi}\n` +
          `🌾 *పంట*: ${cropName}\n` +
          `👉 *సగటు రేటు (Modal Price)*: ${price} / Quintal\n` +
          `-----------------------------------\n` +
          `📲 Example only. Check the market source for actual quotes.`;

        shareWhatsApp(slip);
      };
    });

    // 12. News WhatsApp Share
    document.querySelectorAll('[data-share-news]').forEach(btn => {
      btn.onclick = () => {
        const nId = btn.getAttribute('data-share-news');
        const n = allNewsItems.find(x => x.id === nId);
        if (!n) return;

        const slip = `📰 *AgroCalc Farmers News Update*\n` +
          `📅 *Date*: ${n.date} [${n.tag}]\n` +
          `-----------------------------------\n` +
          `*${n.title}*\n\n` +
          `${n.desc}\n` +
          `-----------------------------------\n` +
          `📲 Read more on AgroCalc Farmers App`;

        shareWhatsApp(slip);
      };
    });

    // 13. Developer News Delete Button
    document.querySelectorAll('[data-delete-news]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        const delId = btn.getAttribute('data-delete-news');
        deleteDevNews(delId);
      };
    });
  };

  renderContent();
}

// ===================================================================
// PUSH NOTIFICATIONS ENGINE (WEB PUSH & SERVICE WORKER)
// ===================================================================
function initPushNotifications() {
  const bellBtn = document.getElementById('notif-bell-btn');
  if (bellBtn) {
    bellBtn.onclick = () => requestPushPermission();
  }
}

function requestPushPermission() {
  const isTe = STATE.lang === 'te';
  if (typeof Notification === 'undefined') {
    showToast(isTe ? '⚠️ మీ బ్రౌజర్ నోటిఫికేషన్లను సపోర్ట్ చేయడం లేదు.' : '⚠️ Push notifications are not supported on this browser.');
    return;
  }

  Notification.requestPermission().then(permission => {
    if (permission === 'granted') {
      showToast(isTe ? '✅ నోటిఫికేషన్లు ఆన్ చేయబడ్డాయి! రైతు వార్తలు & వర్ష హెచ్చరికలు తక్షణమే అందుతాయి.' : '✅ Notifications enabled! You will now receive instant rain and crop price alerts.');
      sendPushNotification(
        isTe ? '🌾 ఆగ్రోకాల్క్ అలర్ట్స్ యాక్టివ్' : '🌾 AgroCalc Alerts Active',
        isTe ? 'తెలంగాణ పథకాలు, వర్ష హెచ్చరికలు మరియు మార్కెట్ ధరల అలర్ట్స్ మీకు అందుతాయి.' : 'You will now receive instant scheme updates, rain advisories, and crop prices!'
      );
      renderFarmersNewsHub();
    } else {
      showToast(isTe ? '⚠️ నోటిఫికేషన్లు అనుమతించబడలేదు. బ్రౌజర్ సెట్టింగ్స్‌లో అనుమతించండి.' : '⚠️ Notification permission was not granted.');
    }
  });
}

function sendPushNotification(title, body) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

  if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: 'SHOW_NOTIFICATION',
      title: title,
      body: body,
      icon: 'icons/favicon.png'
    });
  } else {
    try {
      new Notification(title, {
        body: body,
        icon: 'icons/favicon.png'
      });
    } catch (e) {}
  }
}

// ===================================================================
// DEVELOPER / ADMIN NEWS PUBLISHER MODAL
// ===================================================================
function initDeveloperPublisher() {
  // Server-authenticated news publishing is handled strictly by AgroAdmin (/api/admin/news).
}

function openDevPublisherModal() {
  if (typeof window.openPlatformSection === 'function') {
    window.openPlatformSection('admin');
    return;
  }
  showToast(STATE.lang === 'te' ? '🔒 అడ్మిన్ లాగిన్ అవసరం.' : '🔒 Server-side admin authentication required.');
}

function closeDevPublisherModal() {}

function publishDevNews() {
  openDevPublisherModal();
}

function deleteDevNews(id) {
  openDevPublisherModal();
}

// ===================================================================
// VIDEO PROCESS GUIDE MODAL
// ===================================================================
function initVideoGuideModal() {
  const modal = document.getElementById('modal-video-guide');
  const closeBtn = document.getElementById('close-video-guide');

  if (closeBtn) closeBtn.onclick = () => closeVideoGuideModal();
  if (modal) {
    modal.onclick = (e) => {
      if (e.target === modal) closeVideoGuideModal();
    };
  }
}

function openVideoGuideModal(scheme) {
  const modal = document.getElementById('modal-video-guide');
  const titleEl = document.getElementById('video-guide-title');
  const bodyEl = document.getElementById('video-guide-body');
  const isTe = STATE.lang === 'te';

  if (!modal || !scheme) return;

  if (titleEl) titleEl.textContent = scheme.videoTitle || (scheme.title + ' - Video Guide');

  bodyEl.innerHTML = `
    <div class="video-container-box">
      <iframe 
        width="100%" 
        height="100%" 
        src="https://www.youtube.com/embed?listType=search&list=${encodeURIComponent(scheme.title + ' telangana online apply')}" 
        title="${scheme.title}" 
        frameborder="0" 
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
        allowfullscreen>
      </iframe>
    </div>

    <div style="font-size:0.95rem; font-weight:800; color:var(--text-main); margin-bottom:0.75rem;">
      📌 ${isTe ? 'వీడియోలో చూపించే ముఖ్యమైన స్టెప్పులు (Key Video Milestones):' : 'Key Video Milestones & Screen Steps:'}
    </div>

    <div class="video-steps-list">
      ${(scheme.videoSteps || []).map(st => `
        <div class="video-step-chip">
          <span class="video-step-time">STEP</span>
          <span>${st}</span>
        </div>
      `).join('')}
    </div>

    <div style="display:flex; justify-content:space-between; align-items:center; margin-top:1.25rem; flex-wrap:wrap; gap:0.75rem;">
      <a href="${scheme.videoUrl}" target="_blank" rel="noopener" class="btn-video-guide" style="padding:0.6rem 1.25rem; font-size:0.9rem;">
        <span>▶️</span> <span>${isTe ? 'యూట్యూబ్‌లో పెద్ద తెరపై చూడండి' : 'Open in YouTube Fullscreen'}</span>
      </a>

      <a href="${scheme.portal}" target="_blank" rel="noopener" class="scheme-portal-link" style="font-weight:700; font-size:0.92rem;">
        <span>🌐</span> <span>${scheme.portalLabel} ${isTe ? 'వెబ్‌సైట్ ఓపెన్ చేయండి ➔' : 'Open Portal ➔'}</span>
      </a>
    </div>
  `;

  modal.style.display = 'flex';
}

function closeVideoGuideModal() {
  const modal = document.getElementById('modal-video-guide');
  if (modal) modal.style.display = 'none';
}

if (typeof window !== 'undefined') {
  window.AgroLegacy = Object.assign(window.AgroLegacy || {}, {
    openTool,
    openNewsView,
    showToast,
    copyText,
    shareWhatsApp,
    formatCurrency,
    saveHistory,
    renderFarmersNewsHub,
    updateFavoritesShelf
  });
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
  } else {
    initApp();
  }
}
