'use strict';

const fs = require('fs');
const path = require('path');
const {
  BASE_URL,
  LASTMOD,
  CATEGORIES,
  GUIDES,
  CALCULATORS,
  TRUST_PAGES,
  NEWS_CATEGORIES,
  NEWS_ARTICLES
} = require('./seo-registry');

const rootDir = path.resolve(__dirname, '..');
const pubDir = path.join(rootDir, 'public');
const teDir = path.join(pubDir, 'te');
fs.mkdirSync(teDir, { recursive: true });
fs.mkdirSync(path.join(pubDir, 'calculators'), { recursive: true });
fs.mkdirSync(path.join(pubDir, 'news', 'category'), { recursive: true });

const VERIFY_TOKEN = 'K8l1tFoEDSzVoLCaQggMmtKboqv66kL2w5XTHX-DozY';

const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c]));

// Pre-configured lightweight seo-widget calculators (kept for zero-JS-heavy fast interaction & existing test contracts)
const LIGHTWEIGHT_WIDGET_PAGES = [
  {
    slug: 'vaddi-calculator',
    toolId: 'vaddi',
    category: 'money',
    title: 'Village Monthly Vaddi Calculator (వడ్డీ కాలిక్యులేటర్) - AgroCalc',
    description: 'Free Telangana & AP Village Monthly Vaddi Calculator (₹1, ₹1.5, ₹2, ₹3 per ₹100/month) with exact months/days, compound APR comparison, and Telugu guide.',
    h1: 'Village Monthly Vaddi Calculator (నెలవారీ వడ్డీ లెక్క)',
    subtitle: 'Calculate exact rural monthly interest at ₹1, ₹1.5, ₹2, or ₹3 per ₹100 per month with days breakdown.',
    howTo: [
      'Enter the principal loan amount in Rupees (e.g., ₹50,000 or ₹1,00,000).',
      'Enter the monthly Vaddi rate per ₹100 (such as ₹1, ₹1.50, ₹2, or ₹3).',
      'Enter duration in months and extra days to view total interest, payable total, and annual APR%.'
    ],
    formula: 'Monthly Interest = Principal × (Vaddi Rate / 100). Daily Interest = Monthly Interest / 30. Total Interest = (Months × Monthly Interest) + (Days × Daily Interest). Annualized APR = Vaddi Rate × 12.',
    example: 'Principal = ₹1,00,000, Rate = ₹2 per ₹100/month, Duration = 8 months 15 days -> 1 Month Interest = ₹2,000; 8.5 months = ₹17,000 interest; Total Payable = ₹1,17,000 (24% p.a.).',
    teluguExplain: 'తెలంగాణ మరియు ఆంధ్రప్రదేశ్ గ్రామాల్లో ₹100 కు నెలకు ₹1, ₹1.50, ₹2 లేదా ₹3 వడ్డీ చొప్పున అసలు మరియు వడ్డీని సులభంగా లెక్కించవచ్చు. 1 నెల = 30 రోజులుగా లెక్కించబడుతుంది.',
    faqs: [
      ['What is 2 rupees vaddi in annual percentage?', '₹2 per ₹100 per month equals 2% monthly simple interest, or 24% per annum (APR).'],
      ['How are extra days calculated in village vaddi?', 'One month is treated as 30 days, so each extra day adds (Monthly Interest / 30).'],
      ['Is 2 rupees vaddi high compared to KCC bank loans?', 'Yes. Kisan Credit Card (KCC) crop loans charge 7% p.a. (4% effective with 3% prompt repayment subvention), whereas ₹2 vaddi costs 24% p.a.']
    ],
    fields: [
      { id: 'p', label: 'Principal Amount (₹)', value: 50000, step: 100 },
      { id: 'r', label: 'Vaddi Rate (₹ per ₹100 / month)', value: 2, step: 0.25 },
      { id: 'm', label: 'Months', value: 8, step: 1 },
      { id: 'd', label: 'Extra Days', value: 0, step: 1 }
    ]
  },
  {
    slug: 'te/vaddi-calculator',
    toolId: 'vaddi',
    category: 'money',
    lang: 'te',
    title: 'గ్రామీణ నెలవారీ వడ్డీ కాలిక్యులేటర్ (Telugu Vaddi Calculator) - ఆగ్రోక్యాల్క్',
    description: 'తెలంగాణ & ఆంధ్రప్రదేశ్ గ్రామీణ నెలవారీ వడ్డీ లెక్క (₹100 కు ₹1, ₹1.50, ₹2, ₹3 వడ్డీ), రోజుల వడ్డీ మరియు APR శాతం సులభంగా లెక్కించండి.',
    h1: 'నెలవారీ వడ్డీ కాలిక్యులేటర్ (Telugu Monthly Vaddi Calculator)',
    subtitle: 'తెలంగాణ మరియు ఏపీ గ్రామాల్లో ₹100 కు నెలవారీ వడ్డీ, రోజుల లెక్క మరియు మొత్తం చెల్లించాల్సిన సొమ్మును తక్షణమే లెక్కించండి.',
    howTo: [
      'అసలు మొత్తం (Principal) రూపాయలలో నమోదు చేయండి (ఉదా: ₹50,000 లేదా ₹1,00,000).',
      '₹100 కు నెలవారీ వడ్డీ రేటు (₹1, ₹1.50, ₹2, లేదా ₹3) ఎంచుకోండి.',
      'నెలలు మరియు అదనపు రోజులు నమోదు చేసి నెలవారీ వడ్డీ, మొత్తం వడ్డీ మరియు అసలు+వడ్డీ చూడండి.'
    ],
    formula: 'నెలవారీ వడ్డీ = అసలు × (వడ్డీ రేటు / 100). రోజు వడ్డీ = నెలవారీ వడ్డీ / 30. మొత్తం వడ్డీ = (నెలలు × నెలవారీ వడ్డీ) + (రోజులు × రోజు వడ్డీ).',
    example: '₹50,000 అసలు, ₹2 వడ్డీ, 8 నెలలు -> నెలవారీ వడ్డీ ₹1,000; మొత్తం వడ్డీ ₹8,000; చెల్లించాల్సిన మొత్తం ₹58,000 (24% వార్షిక APR).',
    teluguExplain: 'గ్రామీణ రైతులు మరియు వ్యాపారులు రోజువారీ లెక్కల కోసం అసలు, వడ్డీ రేటు మరియు సమయం ఆధారంగా ఖచ్చితమైన నెలవారీ వడ్డీ తెలుసుకోవచ్చు.',
    faqs: [
      ['2 రూపాయల వడ్డీ అంటే వార్షిక వడ్డీ ఎంత శాతం?', '₹100 కు నెలకు ₹2 వడ్డీ అంటే సంవత్సరానికి 24% సాధారణ వడ్డీ (APR) అవుతుంది.'],
      ['అదనపు రోజులకు వడ్డీ ఎలా లెక్కిస్తారు?', 'ఒక నెలను 30 రోజులుగా పరిగణించి, ప్రతి అదనపు రోజుకు (నెలవారీ వడ్డీ / 30) చొప్పున కలుపుతారు.']
    ],
    fields: [
      { id: 'p', label: 'అసలు మొత్తం (₹ Principal)', value: 50000, step: 100 },
      { id: 'r', label: 'నెలవారీ వడ్డీ (₹ / ₹100)', value: 2, step: 0.25 },
      { id: 'm', label: 'నెలలు (Months)', value: 8, step: 1 },
      { id: 'd', label: 'అదనపు రోజులు (Days)', value: 0, step: 1 }
    ],
    ctaHref: '../?tool=vaddi&lang=te',
    ctaText: '⚡ తెలుగు యాప్‌లో పూర్తి వివరాలు (PDF & WhatsApp) →'
  },
  {
    slug: 'gunta-to-gajam',
    toolId: 'dharani',
    category: 'land',
    title: 'Gunta to Gajam Calculator (గుంట నుండి గజాలు) - Telangana Land Converter',
    description: 'Convert Gunta to Gajam (Sq. Yards), Acres, Cents, and Sq. Feet for Telangana Bhu Bharati / Dharani land records. 1 Gunta = 121 Gajalu (Sq. Yards).',
    h1: 'Gunta to Gajam Calculator (గుంటలు ⇄ గజాలు)',
    subtitle: 'Telangana official Bhu Bharati / Dharani standard land unit converter: 1 Gunta = 121 Gajalu = 1,089 Sq. Ft.',
    howTo: [
      'Enter your land area measured in Guntas (గుంటలు).',
      'Optionally enter the market rate per Gunta in Rupees to estimate total value.',
      'Instantly view Gajam (Sq. Yards), Acres, Cents, and Square Feet equivalents.'
    ],
    formula: 'Gajalu (Sq. Yards) = Guntas × 121. Acres = Guntas / 40. Cents = Acres × 100. Sq. Feet = Gajalu × 9.',
    example: '5 Guntas × 121 = 605 Gajalu (Sq. Yards) = 5,445 Sq. Feet = 0.125 Acres = 12.50 Cents.',
    teluguExplain: 'తెలంగాణ భూ భారతి (ధరణి) లెక్కల ప్రకారం 1 గుంట = 121 చదరపు గజాలు (1,089 చదరపు అడుగులు). 40 గుంటలు = 1 ఎకరం (4,840 గజాలు).',
    faqs: [
      ['How many Gajam is 1 Gunta in Telangana?', '1 Gunta equals exactly 121 Gajam (Square Yards), or 1,089 Square Feet.'],
      ['How many Guntas make 1 Acre?', '40 Guntas make 1 Acre (40 × 121 = 4,840 Square Yards).'],
      ['What is 1 Gunta in Cents?', '1 Gunta equals 2.5 Cents (since 40 Guntas = 100 Cents = 1 Acre).']
    ],
    fields: [
      { id: 'gn', label: 'Enter Guntas (గుంటలు)', value: 5, step: 0.25 },
      { id: 'rate', label: 'Rate per Gunta (₹, Optional)', value: 500000, step: 10000 }
    ]
  },
  {
    slug: 'acre-to-gunta',
    toolId: 'dharani',
    category: 'land',
    title: 'Acre to Gunta Conversion (ఎకరం నుండి గుంటలు) - AgroCalc',
    description: 'Convert Acres to Guntas, Gajalu (Sq. Yards), Cents, and Hectares instantly for Telangana & South India agriculture and registration.',
    h1: 'Acre to Gunta Converter (ఎకరాలు ⇄ గుంటలు)',
    subtitle: 'Instant land area conversion: 1 Acre = 40 Guntas = 4,840 Gajalu = 100 Cents = 43,560 Sq. Ft.',
    howTo: [
      'Enter total agricultural or residential land in Acres.',
      'Optionally add per-acre market rate for rough valuation.',
      'Read exact Guntas, Gajalu (Sq. Yards), Cents, and Hectares.'
    ],
    formula: 'Guntas = Acres × 40. Gajalu (Sq. Yds) = Acres × 4,840. Cents = Acres × 100. Hectares = Acres × 0.404686.',
    example: '2.5 Acres = 100 Guntas = 12,100 Gajalu (Sq. Yards) = 250 Cents = 1.0117 Hectares.',
    teluguExplain: '1 ఎకరం భూమిలో 40 గుంటలు, 4,840 గజాలు మరియు 100 సెంట్లు ఉంటాయి. భూమి కొనుగోలు, రైతు భరోసా మరియు పంట సాగు లెక్కలకు ఉపయోగపడుతుంది.',
    faqs: [
      ['How many Guntas in 1 Acre?', '1 Acre = 40 Guntas in Telangana and Karnataka standard land measurement.'],
      ['How many Gajalu in 1 Acre?', '1 Acre = 4,840 Gajalu (Square Yards) = 43,560 Square Feet.'],
      ['How many Cents in 1 Acre?', '1 Acre = 100 Cents (1 Cent = 48.4 Square Yards).']
    ],
    fields: [
      { id: 'ac', label: 'Enter Acres (ఎకరాలు)', value: 2.5, step: 0.25 },
      { id: 'rate', label: 'Rate per Acre (₹, Optional)', value: 2000000, step: 50000 }
    ]
  },
  {
    slug: 'paddy-calculator',
    toolId: 'paddy',
    category: 'farm',
    title: 'Paddy Weight & MSP Calculator (వరి ధాన్యం లెక్క) - AgroCalc',
    description: 'Calculate Telangana paddy bags net weight, gunny tare deduction, moisture cut, MSP revenue (+₹500 fine bonus), and rice mill yield.',
    h1: 'Paddy Weight, Moisture Cut & MSP Calculator (వరి ధాన్యం కాటా)',
    subtitle: '40kg/75kg paddy bag tare, moisture >17% deduction, MSP value, and 67% milled rice output.',
    howTo: [
      'Enter the total number of paddy bags and weight per bag (typically 40 kg for procurement).',
      'Adjust gunny tare deduction per bag if weighed with jute/plastic sacks.',
      'Enter the MSP or fine-paddy bonus rate per Quintal to see net payout and estimated milled rice.'
    ],
    formula: 'Gross Kg = Bags × Bag Weight. Tare Kg = Bags × Tare/Bag. Net Quintals = Net Kg / 100. Gross Revenue = Net Quintals × MSP Rate.',
    example: '100 bags × 40 kg = 4,000 kg gross. With 0.7 kg/bag tare (70 kg): Net = 3,930 kg = 39.30 Quintals. At ₹2,820/Qtl = ₹1,10,826.',
    teluguExplain: 'ఐకేపీ (IKP) మరియు PACS కొనుగోలు కేంద్రాల్లో బస్తా బరువు, తరుగు మరియు మద్దతు ధర (MSP + సన్న వడ్ల ₹500 బోనస్) లెక్కించండి.',
    faqs: [
      ['What is the moisture limit for Telangana paddy MSP?', 'Standard FAQ moisture limit is 17%. Grain above 17% moisture requires drying or attracts moisture weight deduction.'],
      ['How much rice comes from 1 quintal of paddy?', 'Typically 66–68 kg of raw milled rice per 100 kg (1 quintal) of clean dry paddy.']
    ],
    fields: [
      { id: 'bags', label: 'No. of Bags (బస్తాలు)', value: 100, step: 1 },
      { id: 'wt', label: 'Weight per Bag (kg)', value: 40, step: 1 },
      { id: 'tare', label: 'Tare per Bag (g)', value: 580, step: 20 },
      { id: 'moist', label: 'Moisture (%)', value: 17, step: 0.5 },
      { id: 'msp', label: 'MSP + Bonus (₹ / Quintal)', value: 2820, step: 10 }
    ]
  },
  {
    slug: 'paddy-yield-calculator',
    toolId: 'paddy',
    category: 'farm',
    title: 'Paddy Yield & Procurement Calculator (వరి దిగుబడి & MSP లెక్క) - AgroCalc',
    description: 'Calculate Telangana & AP paddy bag net weight, gunny tare cut, moisture deduction over 17%, and MSP payout including Telangana ₹500 fine bonus.',
    h1: 'Paddy Yield & Procurement Calculator (వరి దిగుబడి & కాటా)',
    subtitle: 'Compute net paddy quintals, FAQ moisture cut above 17%, and MSP payout.',
    howTo: [
      'Enter counted paddy bags and filled weight per bag (40 kg / 50 kg / 75 kg).',
      'Set gunny tare weight in grams per bag (650g govt jute) and moisture % reading.',
      'Check net payable Quintals after excess moisture (>17%) deduction.'
    ],
    formula: 'Gross = Bags × BagKg. NetKg = (Gross - Bags × TareKg) × (1 - max(0, Moisture - 17)/100). NetQtl = NetKg / 100.',
    example: '50 bags × 40 kg = 2,000 kg (20 Quintals) gross; subtracting 650g tare/bag gives 1,967.5 kg (19.68 Qtl) net dry paddy.',
    teluguExplain: '40 కిలోల ధాన్యం బస్తాలు, తరుగు (గన్నీ సంచి బరువు), 17% కంటే ఎక్కువ తేమ శాతం ఉంటే కోత మరియు IKP / PACS మద్దతు ధర ఆదాయాన్ని లెక్కించండి.',
    faqs: [
      ['How many quintals is 50 bags of 40 kg paddy?', '50 bags multiplied by 40 kg equals 2,000 kg gross weight, or 20 Quintals before gunny tare and excess moisture cuts.'],
      ['When does excess moisture cut apply?', 'Standard procurement allows up to 17% grain moisture without weight deduction.']
    ],
    fields: [
      { id: 'bags', label: 'Paddy Bags Count', value: 50, step: 1 },
      { id: 'wt', label: 'Weight per Bag (kg)', value: 40, step: 1 },
      { id: 'tare', label: 'Gunny Tare (g/bag)', value: 650, step: 10 },
      { id: 'moist', label: 'Moisture (%)', value: 17, step: 0.5 },
      { id: 'msp', label: 'Rate / MSP (₹/Qtl)', value: 2320, step: 10 }
    ]
  },
  {
    slug: 'mirchi-kaata',
    toolId: 'mirchi',
    category: 'farm',
    title: 'Mirchi Kaata Calculator (మిర్చి కాటా లెక్క) - Warangal & Khammam',
    description: 'Calculate Warangal & Khammam Teja Mirchi (Red Chilli) market yard kaata: bag tare deduction, moisture %, hamali, commission & net cash.',
    h1: 'Mirchi Kaata & Yard Settlement Calculator (మిర్చి కాటా)',
    subtitle: 'Warangal Enumamula & Khammam market yard standard deductions for Teja chilli bags.',
    howTo: [
      'Enter the total number of chilli bags and average gross weight per bag.',
      'Enter yard auction rate per Quintal and applicable commission/expenses percentage.',
      'Review net Quintals, gross value, and estimated net farmer payout.'
    ],
    formula: 'Net Kg = ((Bags × Bag Weight) - (Bags × Tare)). Gross Value = (Net Kg / 100) × Rate/Qtl. Net Payout = Gross Value - Commission - Hamali.',
    example: '50 bags × 40 kg less 1 kg tare/bag = 1,950 kg (19.50 Qtl). At ₹16,500/Qtl with 2% commission & hamali -> Net ≈ ₹3,13,815.',
    teluguExplain: 'వరంగల్, ఖమ్మం మరియు గుంటూరు మిర్చి యార్డుల్లో బస్తా తరుగు, తేమ కోత, కమిషన్ (%) మరియు హమాలీ తీసివేసి రైతు చేతికి వచ్చే నికర డబ్బును లెక్కించండి.',
    faqs: [
      ['What is standard tare weight per mirchi bag?', 'Gunny/bardan tare is typically 1 kg to 1.5 kg per 40 kg chilli bag depending on yard norms.'],
      ['What is market yard commission on chilli?', 'Commission varies by state/market yard (commonly 2%–4% where applicable); always check your patti slip.']
    ],
    fields: [
      { id: 'bags', label: 'Chilli Bags (మిర్చి బస్తాలు)', value: 50, step: 1 },
      { id: 'gross', label: 'Total Gross Weight (kg)', value: 2000, step: 10 },
      { id: 'tare', label: 'Tare per Bag (kg)', value: 1, step: 0.25 },
      { id: 'kat', label: 'Moisture/Sutli Cut (kg/bag)', value: 0.5, step: 0.25 },
      { id: 'rate', label: 'Rate (₹ / Quintal)', value: 16500, step: 100 },
      { id: 'comm', label: 'Commission (%)', value: 2, step: 0.5 },
      { id: 'hamali', label: 'Hamali (₹ / bag)', value: 30, step: 5 }
    ]
  },
  {
    slug: 'meter-vaddi',
    toolId: 'meter-vaddi',
    category: 'money',
    title: 'Daily Loan / Meter Vaddi Calculator (మీటర్ వడ్డీ) - AgroCalc',
    description: 'Calculate daily micro-loan / meter vaddi interest, total repayment, flat cost, and true annualized APR to compare against bank loans.',
    h1: 'Meter Vaddi & Daily Micro-Loan Calculator (మీటర్ వడ్డీ)',
    subtitle: 'Reveal the true cost and annualized APR of daily/weekly collection loans.',
    howTo: [
      'Enter cash actually received in hand (after any upfront deduction).',
      'Enter daily installment amount in Rupees and total collection days.',
      'Check total extra interest paid and effective annualized APR %.'
    ],
    formula: 'Total Repaid = Daily Installment × Days. Interest Cost = Total Repaid - Cash Received. True APR (%) ≈ (Interest / Avg Principal) × (365 / Days) × 100.',
    example: 'Receive ₹9,000 in hand (₹10,000 loan minus ₹1,000 cut) and repay ₹100 daily for 120 days -> Total Repaid ₹12,000, Interest Cost ₹3,000.',
    teluguExplain: 'రోజువారీ లేదా వారపు మీటర్ వడ్డీ రుణాల్లో అసలు కంటే ఎంత అదనంగా చెల్లిస్తున్నారు మరియు దాని అసలు వార్షిక వడ్డీ రేటు (APR) ఎంతో స్పష్టంగా తెలుసుకోండి.',
    faqs: [
      ['Why is Meter Vaddi so expensive?', 'Even a 10–20% flat fee over short daily cycles compounds into several hundred percent annualized APR because principal drops daily.'],
      ['What are safer alternatives?', 'KCC crop loans (4% p.a.), SHG/Stree Nidhi loans, and bank gold loans cost a fraction of meter vaddi.']
    ],
    fields: [
      { id: 'given', label: 'Net Cash Received (₹)', value: 10000, step: 500 },
      { id: 'daily', label: 'Daily Repayment (₹)', value: 100, step: 10 },
      { id: 'days', label: 'Total Days', value: 120, step: 1 }
    ]
  },
  {
    slug: 'fertilizer-calculator',
    toolId: 'fertilizer',
    category: 'farm',
    title: 'Fertilizer Calculator Per Acre (ఎరువుల మోతాదు) - Urea, DAP, MOP',
    description: 'Calculate Urea (45kg), DAP (50kg), and MOP Potash bags per acre & gunta for Paddy, Cotton, Mirchi, and Maize with split schedule & safety check.',
    h1: 'Crop Fertilizer NPK Calculator per Acre (ఎరువుల లెక్క)',
    subtitle: 'Exact Urea, DAP, and Potash bags for Paddy, Cotton, Mirchi & Maize with basal + top-dressing schedule.',
    howTo: [
      'Enter farm area in Acres and extra Guntas (0–39).',
      'Adjust per-acre Urea (45kg) and DAP (50kg) bags based on Soil Health Card recommendations.',
      'Follow split basal and top-dressing stages to reduce nitrogen loss.'
    ],
    formula: 'Total Acres = Acres + (Guntas / 40). Required Bags = ceil(Total Acres × Recommended Bags/Acre × 10) / 10.',
    example: '2 Acres of Paddy ≈ 5.0 bags Urea (45kg) + 2.0 bags DAP (50kg) + 1.6 bags MOP Potash (50kg) split across basal, 25-day, and 45-day stages.',
    teluguExplain: 'ఎకరం మరియు గుంటల విస్తీర్ణం ఆధారంగా వరి, పత్తి, మిర్చి, మొక్కజొన్న పంటలకు యూరియా, డీఏపీ, పొటాష్ బస్తాలు మరియు దఫాల వారీగా వేసే సమయం తెలుసుకోండి.',
    faqs: [
      ['When should DAP be applied?', 'Apply 100% of recommended DAP as basal dose during puddling or sowing so phosphorus reaches active roots.'],
      ['Why split Urea into 3 doses?', 'Splitting Urea prevents nitrogen leaching losses and reduces pest/blast disease susceptibility.']
    ],
    fields: [
      { id: 'ac', label: 'Acres (ఎకరాలు)', value: 2, step: 0.5 },
      { id: 'gn', label: 'Extra Guntas (0-39)', value: 0, step: 1 },
      { id: 'uRate', label: 'Urea Bags / Acre', value: 2.5, step: 0.5 },
      { id: 'dRate', label: 'DAP Bags / Acre', value: 1.0, step: 0.5 }
    ]
  },
  {
    slug: 'gold-calculator',
    toolId: 'gold',
    category: 'gold',
    title: 'Gold Jewellery Price Calculator India (బంగారం ధర) + 3% GST - AgroCalc',
    description: 'Calculate exact gold jewellery bill with 24K/22K/18K rate per 10g, making charges (₹/g or %), wastage, and 3% GST. Includes live Gold & Silver Rates link.',
    h1: 'Gold Jewellery Price & GST Calculator (బంగారం బిల్లు లెక్క)',
    subtitle: 'Check fair gold bill: Base metal value + making charges + 3% GST before buying at a showroom.',
    howTo: [
      'Enter current 22K (916) or 24K (999) gold price per 10 grams.',
      'Enter jewellery weight in grams, making charges per gram, and applicable GST (3% standard).',
      'Compare the itemized base gold cost vs making & GST.'
    ],
    formula: 'Rate/g = Rate per 10g / 10. Metal Value = Weight × Rate/g. Subtotal = Metal Value + Making Charges. Final Bill = Subtotal × (1 + GST%/100).',
    example: '10g of 22K gold at ₹1,26,150/10g with ₹350/g making = ₹1,26,150 + ₹3,500 = ₹1,29,650 + 3% GST (₹3,890) = ₹1,33,540.',
    teluguExplain: '22 క్యారెట్లు (916 BIS) లేదా 24 క్యారెట్ల బంగారం కొనేటప్పుడు తరుగు/మేకింగ్ ఛార్జీలు మరియు 3% GST కలిపి మొత్తం బిల్లు ఎంత అవుతుందో ముందే లెక్కించండి.',
    faqs: [
      ['What is the GST rate on gold jewellery in India?', 'Gold and silver jewellery attract 3% GST on the total value (metal value + making charges).'],
      ['How is 22K (916) rate related to 24K (999)?', '22K gold contains 91.6% pure gold; check rates and GST breakdowns on our Gold & Silver page.']
    ],
    fields: [
      { id: 'rate10', label: 'Gold Rate (₹ per 10g)', value: 126150, step: 100 },
      { id: 'wt', label: 'Weight (Grams)', value: 10, step: 0.5 },
      { id: 'mk', label: 'Making Charges (₹ / gram)', value: 350, step: 25 },
      { id: 'gst', label: 'GST (%)', value: 3, step: 0.5 }
    ]
  },
  {
    slug: 'land-partition',
    toolId: 'land-partition',
    category: 'land',
    title: 'Family Land Partition Calculator (భూమి వాటాల లెక్క) - AgroCalc',
    description: 'Divide ancestral agricultural land or plots equally among family members in Acres, Guntas, and Gajalu (Sq. Yards) with road deduction support.',
    h1: 'Family Land Partition Calculator (కుటుంబ భూమి వాటాలు)',
    subtitle: 'Split Acres & Guntas fairly among brothers/heirs with each share in Acres, Guntas & Gajalu.',
    howTo: [
      'Enter total inherited land area in Acres and extra Guntas.',
      'Specify number of equal shares / heirs and common approach-road deduction percentage if any.',
      'View each person exact allocation in Acres, Guntas, and Square Yards (Gajalu).'
    ],
    formula: 'Total Guntas = (Acres × 40) + Guntas. Net Guntas = Total Guntas × (1 - Road%/100). Each Share = Net Guntas / Heirs.',
    example: '4 Acres 20 Guntas (180 Guntas) split equally among 3 heirs = 60 Guntas each = 1 Acre 20 Guntas (7,260 Gajalu) per person.',
    teluguExplain: 'కుటుంబ సభ్యుల మధ్య పిత్రార్జిత వ్యవసాయ భూమిని లేదా ప్లాట్‌ను ఎకరాలు, గుంటలు మరియు గజాల్లో సమానంగా పంచడానికి ఉపయోగపడే సులభమైన కాలిక్యులేటర్.',
    faqs: [
      ['How are leftover Guntas converted to Gajalu?', 'Multiply fractional Guntas by 121 to get exact Square Yards (Gajalu) for boundary marking.'],
      ['Should road access be deducted first?', 'Yes, deduct common cart-track or internal road % before dividing equally so all heirs get fair frontage.']
    ],
    fields: [
      { id: 'ac', label: 'Total Acres (ఎకరాలు)', value: 4, step: 0.5 },
      { id: 'gn', label: 'Extra Guntas (0-39)', value: 20, step: 1 },
      { id: 'heirs', label: 'Number of Heirs / Shares', value: 3, step: 1 },
      { id: 'road', label: 'Common Road Deduction (%)', value: 0, step: 1 }
    ]
  },
  {
    slug: 'loan-emi-calculator',
    toolId: 'loan',
    category: 'money',
    title: 'Loan EMI Calculator India (లోన్ EMI కాలిక్యులేటర్) - AgroCalc',
    description: 'Calculate monthly Loan EMI, total interest payable, and repayment schedule for home, agriculture, car, and gold loans in India with Telugu support.',
    h1: 'Loan EMI Calculator India (లోన్ EMI లెక్క)',
    subtitle: 'Reducing-balance monthly EMI calculator for home, tractor, agriculture, gold, and personal loans.',
    howTo: [
      'Enter total loan principal amount in Rupees.',
      'Set annual interest rate (% p.a.) and repayment tenure in Years.',
      'Check monthly EMI, total interest payable, and total loan repayment.'
    ],
    formula: 'EMI = P × r × (1+r)^n / ((1+r)^n - 1), where r = Annual Rate / 1200 and n = Years × 12.',
    example: 'For ₹2,00,000 loan at 12% p.a. over 3 years (36 months): Monthly EMI = ₹6,643, Total Interest = ₹39,143, Total Repayment = ₹2,39,143.',
    teluguExplain: 'బ్యాంకు లేదా ఫైనాన్స్ సంస్థలో రుణం తీసుకున్నప్పుడు నెలవారీ వాయిదా (EMI), మొత్తం వడ్డీ మరియు చెల్లించాల్సిన మొత్తం సొమ్మును ఖచ్చితంగా లెక్కించండి.',
    faqs: [
      ['How is bank loan EMI calculated?', 'EMI = P * r * (1+r)^n / ((1+r)^n - 1), where P is principal, r is monthly interest rate, and n is months.'],
      ['How much is EMI for 2 lakh loan at 12% for 3 years?', 'For ₹2,00,000 at 12% p.a. over 36 months, monthly EMI is ₹6,643 and total interest is ₹39,143.']
    ],
    fields: [
      { id: 'p', label: 'Loan Principal (₹)', value: 200000, step: 1000 },
      { id: 'r', label: 'Interest Rate (% p.a.)', value: 12, step: 0.25 },
      { id: 'y', label: 'Tenure (Years)', value: 3, step: 0.5 }
    ]
  },
  {
    slug: 'mandi-prices',
    toolId: 'mandi',
    category: 'farm',
    title: 'Telangana Mandi Prices & Net Sale Estimator (మండి ధరలు) - AgroCalc',
    description: 'Check Telangana agricultural market yard prices, MSP reference benchmarks, and estimate net farmer payout after transport and hamali charges.',
    h1: 'Telangana Mandi Prices & Net Sale Estimator (మండి మార్కెట్ ధరలు)',
    subtitle: 'Estimate net farmer payout after transport and hamali, or open Live Telangana Market Yards.',
    howTo: [
      'Enter produce quantity in Quintals and quoted market yard rate per Quintal.',
      'Add transport cost and per-quintal hamali / market charges.',
      'Compare net take-home cash across Suryapet, Warangal, Khammam, and Nizamabad mandis.'
    ],
    formula: 'Net Payout = (Quintals × Quoted Rate) - Transport Cost - (Quintals × Hamali/Qtl).',
    example: '25 Quintals paddy sold at ₹2,820/Qtl with ₹900 transport & ₹25/Qtl hamali -> Gross ₹70,500, Deductions ₹1,525, Net Payout ₹68,975.',
    teluguExplain: 'సూర్యాపేట, వరంగల్, ఖమ్మం, నిజామాబాద్ మార్కెట్ యార్డుల ధరలు, రవాణా & హమాలీ ఖర్చుల తర్వాత వచ్చే నికర ఆదాయాన్ని పోల్చి చూడండి.',
    faqs: [
      ['How is net mandi payout calculated?', 'Net Payout = (Quintals × Mandi Price) - Transport Cost - (Quintals × Hamali per Quintal) - Commission.'],
      ['Does AgroCalc distinguish MSP from live mandi quotes?', 'Yes. Live yard feeds show observation dates, while MSP figures are clearly labeled as CACP reference prices.']
    ],
    fields: [
      { id: 'qtl', label: 'Crop Quantity (Quintals)', value: 25, step: 0.5 },
      { id: 'rate', label: 'Quoted Price (₹/Qtl)', value: 2820, step: 10 },
      { id: 'trans', label: 'Transport Cost (₹)', value: 900, step: 50 },
      { id: 'hamali', label: 'Hamali (₹/Qtl)', value: 25, step: 5 }
    ],
    ctaHref: '/?view=mandi',
    ctaText: '🌾 Open Live Mandi Yard Feed & Comparison →'
  },
  {
    slug: 'village-weather',
    toolId: 'weather',
    category: 'farm',
    title: 'Village Weather & Spray Advisory Telangana (గ్రామ వాతావరణం) - AgroCalc',
    description: 'Check village-level weather forecasts across Telangana & AP, calculate rainfall harvesting per acre, and verify pesticide spray drift safety.',
    h1: 'Village Weather & Field Spray Planner (గ్రామ వాతావరణం)',
    subtitle: 'Check rainwater harvesting volume per acre, spray drift safety, and open live 7-day village forecasts.',
    howTo: [
      'Enter field acreage, rainfall in mm, and current wind speed (km/h).',
      'Check spray suitability warning (avoid spraying above 20 km/h wind).',
      'Open Live Village Weather for your specific mandal or district 7-day forecast.'
    ],
    formula: 'Water Liters on Field = Area (Acres) × 4,046.86 m² × Rainfall (mm). Safe Spray Window: Wind < 15–20 km/h and no imminent rain.',
    example: '15 mm rain across 2 Acres harvests ~1,21,406 Liters of water. At 12 km/h wind speed, foliar spraying conditions are favorable.',
    teluguExplain: 'మీ గ్రామం/మండలం వాతావరణం, వర్షపాతం అంచనా మరియు మందు పిచికారీ (Spraying) కు అనుకూల సమయాన్ని తెలుసుకోండి.',
    faqs: [
      ['At what wind speed should farmers avoid pesticide spraying?', 'Avoid foliar spraying when wind exceeds 20 km/h or heavy rain is expected within 4 hours to prevent chemical drift.'],
      ['Does village weather auto-track my GPS without permission?', 'No. AgroCalc asks permission first or lets you select your Telangana/AP district manually.']
    ],
    fields: [
      { id: 'ac', label: 'Field Area (Acres)', value: 2, step: 0.5 },
      { id: 'rain', label: 'Rainfall (mm)', value: 15, step: 1 },
      { id: 'wind', label: 'Wind Speed (km/h)', value: 12, step: 1 }
    ],
    ctaHref: '/?view=weather',
    ctaText: '🌦️ Open Live Village 7-Day Forecast →'
  }
];

const CURATED_EN_SPECS = {
  'tool-land-area-converter': {}, // mapped via tool-dharani
  'tool-dharani': {
    howTo: [
      'Enter land area and choose your source unit (Gunta, Acre, Gajam, Cent, Sq. Ft, Bigha, or Ankanam).',
      'View instant Telangana Bhu Bharati / Dharani equivalents across all regional units simultaneously.',
      'Open Optional Land Valuation to estimate total market price and Telangana 7.5% registration stamp duty.'
    ],
    formula: '1 Acre = 40 Guntas = 4,840 Gajam (Sq. Yards) = 43,560 Sq. Ft = 100 Cents; 1 Gunta = 121 Gajam = 1,089 Sq. Ft; 1 Ankanam = 8 Gajam.',
    example: '1 Acre = 40 Guntas = 4,840 Gajalu = 100 Cents = 43,560 Sq. Ft. At ₹5,00,000 per Gunta -> Total Valuation = ₹2,00,00,000.',
    faqs: [
      ['What is Bhu Bharati / Dharani standard for 1 Gunta?', 'In Telangana, 1 Gunta is 121 Square Yards (Gajam) or 1,089 Sq. Feet. 40 Guntas make 1 Acre.'],
      ['How is Telangana agricultural land registration duty calculated?', 'Standard Telangana stamp duty + registration + transfer duty totals 7.5% plus nominal mutation charges; verify current SRO circular before registration.']
    ]
  },
  'tool-cotton': {
    howTo: [
      'Enter cotton (Kapas) bags or loose trailer weight in Quintals.',
      'Input CCI MSP or market yard rate per Quintal plus plucking/transport expenses.',
      'Check gross Kapas value, deductions, net farmer payout, and estimated lint/cottonseed outturn (~34% lint).'
    ],
    formula: 'Net Quintals = Net Weight (kg) / 100. Gross Sale = Net Quintals × Rate/Qtl. Net Farmer Payout = Gross Sale - Picking Labour - Transport & Commission.',
    example: '30 Quintals long-staple cotton sold at ₹7,521/Qtl (CCI rate) = ₹2,25,630 gross; less ₹12,000 picking & transport = ₹2,13,630 net payout.',
    faqs: [
      ['How many Quintals of lint come from 1 Quintal of raw cotton (Kapas)?', 'Ginning yield typically averages ~33%–35% cotton lint and ~63%–65% cottonseed (Binaula).'],
      ['How can farmers sell cotton at CCI MSP centers?', 'Register with local AEO/Rythu Vedika Passbook & Aadhaar-linked bank account and keep cotton moisture within 8%–12% CCI FAQ limits.']
    ]
  },
  'tool-gold-loan': {
    howTo: [
      'Enter gross gold ornament weight in grams and subtract stones/wax weight.',
      'Select ornament purity (22K 916 = 91.67%) and current 24K benchmark gold rate per 10g.',
      'Apply RBI 75% Loan-to-Value (LTV) cap and bank interest rate to see eligible cash and monthly interest.'
    ],
    formula: 'Pure Gold Value = (Gross - StoneWeight) × Purity × (Rate24K / 10). Max Eligible Loan = Pure Gold Value × (LTV% / 100). Monthly Bullet Interest = Loan × (AnnualRate% / 1200).',
    example: '35g of 22K ornaments minus 2.5g stones = 32.5g net 22K (29.79g pure). At ₹1,37,620/10g 24K -> Value ₹4,10,000; 75% LTV Eligible Loan ≈ ₹3,07,500.',
    faqs: [
      ['How much loan is given per gram of 22K gold?', 'Under RBI 75% LTV norms, banks lend up to 75% of net pure gold market value excluding stone weight and making charges.'],
      ['What is bullet vs EMI gold loan?', 'Agricultural / bullet gold loans let you pay periodic interest and repay principal together at maturity (6–12 months), whereas EMI repays principal + interest monthly.']
    ]
  },
  'tool-crop-profit': {
    howTo: [
      'Enter cultivated acreage and itemized expenses (seed, fertilizer, pesticide, labour, irrigation & rent).',
      'Enter expected harvest yield in Quintals and market selling price per Quintal.',
      'Check Net Profit, Profit per Acre, Break-Even Price, and ROI %.'
    ],
    formula: 'Total Revenue = Expected Yield × Selling Price. Net Profit = Total Revenue - Total Input Cost. Break-Even Price = Total Input Cost / Expected Yield.',
    example: '2 Acres cotton costing ₹48,000 total yielding 20 Quintals sold at ₹7,400/Qtl -> Revenue ₹1,48,000, Net Profit ₹1,00,000 (₹50,000/acre), Break-Even ₹2,400/Qtl.',
    faqs: [
      ['What does Break-Even Price mean for farmers?', 'Break-even price is the minimum mandi rate needed per Quintal just to recover your cultivation costs without profit or loss.'],
      ['Can I save these crop profit numbers?', 'Use Save or Save to My Farm inside AgroCalc to track multi-season income and expenses offline.']
    ]
  },
  'tool-kata': {
    howTo: [
      'Enter total grain bags and weighbridge bag weight (typically 40 kg or 75 kg).',
      'Enter gunny tare (grams), grain moisture %, and per-bag hamali/kaata fees.',
      'Get net billable Quintals and final farmer settlement slip.'
    ],
    formula: 'NetKg = (Bags × BagKg - Bags × TareKg) × (1 - max(0, Moisture - 17) × 0.01). NetPayout = (NetKg / 100 × Rate) - Hamali - KaataFees.',
    example: '100 bags × 40 kg = 4,000 kg. With 580g jute tare and dry FAQ grain (<17% moisture), Net Weight = 39.42 Quintals.',
    faqs: [
      ['How is PACS / IKP gunny tare counted?', 'Standard government A-twill jute bags weigh around 580g each, while heavy mill bags can weigh 1,000g.'],
      ['How do I share the kaata receipt with buyers or family?', 'Use the Share or Download PDF/PNG Receipt buttons inside the calculator workspace.']
    ]
  }
};

// Curated top 25 bilingual Telugu SEO slugs
const TELUGU_SEO_SLUGS = new Set([
  'vaddi-calculator', 'acre-to-gunta', 'gunta-to-gajam', 'land-area-converter',
  'paddy-calculator', 'paddy-yield-calculator', 'mirchi-kaata', 'cotton-price-calculator',
  'grain-kata-calculator', 'fertilizer-calculator', 'spray-pump-dosage-calculator',
  'meter-vaddi', 'loan-emi-calculator', 'gold-calculator', 'gold-loan-calculator',
  'land-partition', 'crop-profit-calculator', 'drip-irrigation-subsidy-calculator',
  'kcc-crop-loan-calculator', 'rythu-bharosa-calculator', 'pmfby-crop-insurance-calculator',
  'seed-rate-calculator', 'chit-fund-calculator', 'gst-calculator', 'tractor-rent-calculator'
]);

const CATEGORY_EXAMPLE_DEFAULTS = {
  farm: {
    howTo: [
      'Enter your farm acreage, bag counts, or dosage inputs using Indian/Telangana agricultural units.',
      'Expand Advanced options if needed for tare, moisture, subsidy slab, or custom crop dosage.',
      'Review net output, deductions, and safety/label checks, then Save or Share via WhatsApp.'
    ],
    formulaFallback: 'Agricultural output converts field measurements (Acres/Guntas = 40 Guntas/Acre, 1 Quintal = 100 kg) against standard ICAR/Telangana Agriculture Department unit ratios.',
    exampleFallback: '2 Acres cultivated with standard inputs -> computes net bags, total quintals, and per-acre expenditure breakdown.'
  },
  land: {
    howTo: [
      'Enter your plot or agricultural land area and select the measurement unit.',
      'Use quick presets for common Telangana benchmarks like 1 Acre, 5 Guntas, or 200 Gajalu.',
      'Expand Optional Valuation & Stamp Duty if estimating registration charges.'
    ],
    formulaFallback: '1 Acre = 40 Guntas = 4,840 Gajam (Sq. Yds) = 43,560 Sq. Ft = 100 Cents; 1 Gunta = 121 Gajam.',
    exampleFallback: '1 Acre 20 Guntas (60 Guntas) converts cleanly to 7,260 Gajam (Sq. Yards) or 65,340 Sq. Feet.'
  },
  money: {
    howTo: [
      'Enter principal amount in Rupees (₹), interest rate, and time period.',
      'Choose quick amount/rate presets or switch calculation modes in Advanced options.',
      'Review primary payable/maturity total and breakdown table, then download PDF or Excel.'
    ],
    formulaFallback: 'Standard Indian financial compounding/simple interest equations (RBI quarterly compounding, reducing-balance EMI, or monthly ₹/₹100 rural Vaddi).',
    exampleFallback: 'Principal ₹1,00,000 calculated with standard rate and tenure shows exact interest cost, total maturity/repayment, and APR comparison.'
  },
  gold: {
    howTo: [
      'Select gold purity (24K 999, 22K 916, or 18K 750) or tax slab percentage.',
      'Enter ornament weight in grams and benchmark price per 10g (or taxable amount).',
      'Expand Advanced options for making charges, VA% wastage, GST (3%), or old gold exchange.'
    ],
    formulaFallback: 'Metal Value = Grams × (Rate10g / 10). Jewellery Subtotal = Metal + VA% Wastage + Making Charges; Final Bill adds 3% GST.',
    exampleFallback: '10g of 22K gold with making charges and 3% GST computes exact showroom billable value in Indian Rupees.'
  },
  home: {
    howTo: [
      'Enter room dimensions (Feet/Meters), slab units consumed, or tank dimensions.',
      'Select material mix grade, tariff category, or subsidy slab.',
      'Check quantities (bags/liters/units) and estimated cost breakdown.'
    ],
    formulaFallback: 'Standard IS civil estimation / TGSPDCL electricity slab / MNRE solar subsidy formulas.',
    exampleFallback: 'Sample household area or unit input produces exact material quantity, slab charges, and total estimate.'
  },
  conv: {
    howTo: [
      'Enter the numeric quantity you want to convert or split.',
      'Pick source and target units (metric, Indian Tola/Quintal, fuel efficiency, or price/unit).',
      'Read instant exact equivalents and copy or share results.'
    ],
    formulaFallback: 'Exact SI and Indian customary conversion multipliers with floating-point rounding safety.',
    exampleFallback: '100 units converted across metric and Indian standards displays verified multi-unit results instantaneously.'
  },
  health: {
    howTo: [
      'Enter age, gender, height, and weight accurately.',
      'Select daily physical activity level where applicable.',
      'Check category indicator, healthy target range, and daily energy metrics.'
    ],
    formulaFallback: 'WHO BMI = kg / m²; Mifflin-St Jeor equation for BMR and activity-multiplied TDEE.',
    exampleFallback: 'Weight 68 kg, Height 170 cm -> BMI 23.53 (Healthy range) with personalized daily calorie baseline.'
  },
  sci: {
    howTo: [
      'Enter numeric operands, comma-separated dataset values, or board CGPA score.',
      'Choose DEG/RAD mode or university grading scale (JNTU, OU, CBSE, 10-point).',
      'Verify exact stepped result and check formula explanation.'
    ],
    formulaFallback: 'Standard IEEE-754 double precision math, operator precedence, and Indian university CGPA notifications.',
    exampleFallback: 'Standard sample inputs evaluate immediately with exact precision and step breakdown.'
  }
};

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function getCategoryHub(catId) {
  return CATEGORY_BY_ID[catId] || CATEGORIES[0];
}

function renderBreadcrumbJsonLd(items) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, url], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: url
    }))
  });
}

function prefixForSlug(slug) {
  const depth = String(slug || '').split('/').length - 1;
  return depth > 0 ? '../'.repeat(depth) : '';
}

function renderHead({ lang, title, desc, canonical, altEn, altTe, keywords, schemas, assetPrefix, ogType = 'website', extraMeta = '' }) {
  const hreflangTags = [];
  if (altEn && altTe) {
    hreflangTags.push(`  <link rel="alternate" hreflang="en-IN" href="${altEn}">`);
    hreflangTags.push(`  <link rel="alternate" hreflang="te-IN" href="${altTe}">`);
    hreflangTags.push(`  <link rel="alternate" hreflang="x-default" href="${altEn}">`);
  }
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#064E3B">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1">
  <!-- Google Search Console Verification Tag (replace token only if Search Console issues a new one) -->
  <meta name="google-site-verification" content="${VERIFY_TOKEN}">
  <meta name="agro-ga-id" content="">
  <meta name="agro-clarity-id" content="">
  <meta name="agro-adsense-id" content="ca-pub-4357800227466407">
  <meta name="google-adsense-account" content="ca-pub-4357800227466407">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-4357800227466407" crossorigin="anonymous"></script>
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(desc)}">
  <meta name="keywords" content="${esc(keywords)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:type" content="${ogType}">
  <meta property="og:locale" content="${lang === 'te' ? 'te_IN' : 'en_IN'}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${BASE_URL}/screenshots/screenshot-wide.png">
  <meta name="twitter:card" content="summary_large_image">
  ${extraMeta}
  <link rel="canonical" href="${canonical}">
  <link rel="alternate" type="application/rss+xml" title="AgroCalc News & Advisories RSS" href="${BASE_URL}/news/rss.xml">
${hreflangTags.join('\n')}
  <link rel="manifest" href="${assetPrefix}manifest.json">
  <link rel="icon" type="image/png" href="${assetPrefix}icons/favicon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@600;700;800&display=swap"></noscript>
  <link rel="stylesheet" href="${assetPrefix}css/tokens.css?v=62">
  <link rel="stylesheet" href="${assetPrefix}style.css?v=62">
${schemas.map((s) => `  <script type="application/ld+json">${s}</script>`).join('\n')}`;
}

function renderLightweightPage(p, relatedList) {
  const cat = getCategoryHub(p.category);
  const isTe = p.lang === 'te' || p.slug.startsWith('te/');
  const baseSlug = p.slug.replace(/^te\//, '');
  const prefix = isTe ? '../' : '';
  const canonical = `${BASE_URL}/${p.slug}`;
  const hasTe = isTe || TELUGU_SEO_SLUGS.has(baseSlug);
  const altEn = hasTe ? `${BASE_URL}/${baseSlug}` : null;
  const altTe = hasTe ? `${BASE_URL}/te/${baseSlug}` : null;

  const appSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: p.h1,
    url: canonical,
    applicationCategory: 'FinanceApplication, UtilitiesApplication',
    operatingSystem: 'All',
    inLanguage: ['en-IN', 'te-IN'],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }
  });
  const faqSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: p.faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a }
    }))
  });
  const bcSchema = renderBreadcrumbJsonLd([
    ['Home', `${BASE_URL}/`],
    ['Calculators', `${BASE_URL}/calculators`],
    [cat.titleEn.split(',')[0], `${BASE_URL}/${cat.dirSlug || cat.slug}`],
    [p.h1, canonical]
  ]);

  const fieldsHtml = p.fields.map((f) => `
    <div class="form-group">
      <label for="seo-${f.id}">${esc(f.label)}</label>
      <input type="number" inputmode="decimal" id="seo-${f.id}" class="form-control" value="${f.value}" step="${f.step}" min="0">
    </div>`).join('');

  const deepLinkHref = p.ctaHref || `${isTe ? '../' : './'}?tool=${p.toolId}`;
  const deepLinkLabel = p.ctaText || (isTe ? '⚡ పూర్తి కాలిక్యులేటర్ తెరవండి →' : '⚡ Open Full Offline App (PDF, WhatsApp & Telugu) →');

  return `${renderHead({
    lang: isTe ? 'te' : 'en',
    title: p.title,
    desc: p.description,
    canonical,
    altEn,
    altTe,
    keywords: `${p.slug.replace(/-/g, ' ')}, ${p.h1}, AgroCalc, Telangana farmer calculator, Telugu calculator`,
    schemas: [appSchema, faqSchema, bcSchema],
    assetPrefix: prefix
  })}
  <script defer src="${prefix}js/seo-widget.js?v=61"></script>
  <script defer src="${prefix}js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-slug="${p.slug}" data-seo-tool="${p.toolId}">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="${isTe ? '/' : './index.html'}">${isTe ? 'హోమ్' : 'Home'}</a> › <a href="/calculators">${isTe ? 'అన్ని టూల్స్' : 'Calculators'}</a> › <a href="/${cat.dirSlug || cat.slug}">${esc(isTe ? cat.titleTe.split(',')[0] : cat.titleEn.split(',')[0])}</a> › <span>${esc(p.h1)}</span></nav>
      <section class="platform-hero">
        <h1>${esc(p.h1)}</h1>
        <p>${esc(p.subtitle)}</p>
      </section>

      <section class="tool-detail-card" style="margin-bottom:16px;">
        <div class="calc-two-panel">
          <div class="calc-panel-left">
            <h2 style="font-size:1.05rem; margin-bottom:12px;">Instant Offline Calculator</h2>
            <div class="form-grid-2">${fieldsHtml}</div>
            <div style="margin-top:8px;">
              <a href="${deepLinkHref}" class="btn-calc-large" style="text-decoration:none;">${deepLinkLabel}</a>
            </div>
          </div>
          <div class="calc-panel-right">
            <div class="res-hero-box">
              <div class="res-hero-main" id="seo-main">--</div>
              <div class="res-hero-sub" id="seo-sub">Calculated Result</div>
            </div>
            <div class="breakdown-table-card" id="seo-rows"></div>
          </div>
        </div>
      </section>

      <section class="platform-card" style="margin-bottom:16px;">
        <h2 style="font-size:1.05rem; margin-bottom:8px;">How to Use This Calculator</h2>
        <ol style="margin:0 0 12px 18px; line-height:1.65; color:var(--ink);">
          ${p.howTo.map((step) => `<li>${esc(step)}</li>`).join('\n          ')}
        </ol>
        <h2 style="font-size:1.05rem; margin-bottom:8px;">Formula &amp; Worked Example</h2>
        <div class="formula-explain-box" style="margin-bottom:10px;"><strong>Formula:</strong> ${esc(p.formula)}</div>
        <div class="weather-advisory-box"><strong>Worked Example:</strong> ${esc(p.example)}</div>
        <div class="surface-subtle" style="padding:12px; margin-top:10px;">
          <strong>తెలుగు వివరణ (Telugu Guide):</strong>
          <p style="margin-top:4px; color:var(--muted);">${esc(p.teluguExplain)}</p>
        </div>
      </section>

      <section class="platform-card" style="margin-bottom:16px;">
        <h2 style="font-size:1.05rem; margin-bottom:10px;">Frequently Asked Questions</h2>
        <div style="display:grid; gap:10px;">
          ${p.faqs.map(([q, a]) => `<div class="surface-subtle" style="padding:12px;"><strong>${esc(q)}</strong><p style="margin-top:4px; color:var(--muted); font-size:0.88rem;">${esc(a)}</p></div>`).join('')}
        </div>
      </section>

      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">Related Calculators &amp; Guides</div>
        <div class="related-tools-row" id="seo-related-links">
          <a href="/calculators" class="cat-filter-chip">All 110 Calculators</a>
          <a href="/${cat.dirSlug || cat.slug}" class="cat-filter-chip">${esc(cat.titleEn.split(',')[0])}</a>
          ${relatedList.map((r) => `<a href="/${r.slug}" class="cat-filter-chip">${esc(r.titleEn)}</a>`).join('')}
          ${!isTe && hasTe ? `<a href="/te/${baseSlug}" class="cat-filter-chip">తెలుగు పేజీ (${esc(baseSlug)})</a>` : ''}
          ${isTe ? `<a href="/${baseSlug}" class="cat-filter-chip">English Version</a>` : ''}
        </div>
      </section>
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

function renderFullMountToolPage(tool, isTe, relatedList) {
  const cat = getCategoryHub(tool.category);
  const defs = CATEGORY_EXAMPLE_DEFAULTS[tool.category] || CATEGORY_EXAMPLE_DEFAULTS.conv;
  const curated = CURATED_EN_SPECS[tool.id] || {};
  const slugPath = isTe ? `te/${tool.slug}` : tool.slug;
  const canonical = `${BASE_URL}/${slugPath}`;
  const hasTe = TELUGU_SEO_SLUGS.has(tool.slug);
  const altEn = hasTe ? `${BASE_URL}/${tool.slug}` : null;
  const altTe = hasTe ? `${BASE_URL}/te/${tool.slug}` : null;
  const prefix = isTe ? '../' : '';

  const title = isTe
    ? `${tool.titleTe} (${tool.titleEn}) - ఆగ్రోక్యాల్క్`
    : `${tool.titleEn} (${tool.titleTe !== tool.titleEn ? tool.titleTe : 'Online Calculator'}) - AgroCalc`;
  const desc = isTe
    ? `${tool.descTe || tool.descEn} తెలంగాణ & భారతీయ రైతుల కోసం ఉచిత ఆఫ్‌లైన్ తెలుగు కాలిక్యులేటర్.`
    : `${tool.descEn} Free offline-capable AgroCalc calculator with step-by-step formula, Indian Rupees (₹) & Telugu guide.`;
  const h1 = isTe ? `${tool.titleTe} (${tool.titleEn})` : `${tool.titleEn}`;
  const subtitle = isTe ? (tool.descTe || tool.descEn) : tool.descEn;

  const howTo = curated.howTo || (isTe ? [
    `${tool.titleTe} కోసం కావలసిన సంఖ్యలు లేదా కొలతలను ఇన్‌పుట్ బాక్సుల్లో నమోదు చేయండి.`,
    'అవసరమైతే ప్రీసెట్ బటన్లు లేదా అదనపు ఎంపికలను ఉపయోగించండి.',
    'ఫలితం, పూర్తి బ్రేక్‌డౌన్ మరియు PDF / WhatsApp షేర్ వివరాలను వెంటనే చూడండి.'
  ] : defs.howTo);

  const formula = tool.formula || defs.formulaFallback;
  const example = curated.example || (isTe
    ? `ప్రామాణిక విలువలతో లెక్కించినప్పుడు ${tool.titleTe} తక్షణ ఫలితాన్ని మరియు స్పష్టమైన వివరాలను చూపుతుంది.`
    : defs.exampleFallback);
  const faqs = curated.faqs || (isTe ? [
    [`${tool.titleTe} ఇంటర్నెట్ లేకుండా పనిచేస్తుందా?`, 'అవును. ఆగ్రోక్యాల్క్ లోని అన్ని 110 కాలిక్యులేటర్లు ఆఫ్‌లైన్‌లో మీ ఫోన్‌లోనే ఖచ్చితంగా పనిచేస్తాయి.'],
    ['ఈ ఫలితాన్ని WhatsApp లేదా PDF లో సేవ్ చేయవచ్చా?', 'అవును. క్రింది Share, PDF లేదా Excel బటన్ల ద్వారా రసీదుగా సేవ్ చేసుకోవచ్చు.']
  ] : [
    [`Does ${tool.titleEn} work offline?`, 'Yes. All 110 AgroCalc calculators execute completely on your device without needing active internet.'],
    [`Can I switch ${tool.titleEn} to Telugu?`, 'Yes. AgroCalc supports both English and Telugu interfaces across calculations, formulas, and PDF/WhatsApp receipts.']
  ]);

  const appSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: tool.titleEn,
    url: canonical,
    applicationCategory: 'UtilitiesApplication, FinanceApplication',
    operatingSystem: 'All',
    inLanguage: ['en-IN', 'te-IN'],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }
  });
  const faqSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a }
    }))
  });
  const bcSchema = renderBreadcrumbJsonLd([
    [isTe ? 'హోమ్' : 'Home', `${BASE_URL}/`],
    [isTe ? 'టూల్స్' : 'Calculators', `${BASE_URL}/calculators`],
    [isTe ? cat.titleTe.split(',')[0] : cat.titleEn.split(',')[0], `${BASE_URL}/${cat.dirSlug || cat.slug}`],
    [isTe ? tool.titleTe : tool.titleEn, canonical]
  ]);

  const appSlugParam = tool.id.replace(/^tool-/, '');

  return `${renderHead({
    lang: isTe ? 'te' : 'en',
    title,
    desc,
    canonical,
    altEn,
    altTe,
    keywords: `${tool.slug.replace(/-/g, ' ')}, ${tool.titleEn}, ${tool.titleTe}, ${tool.keywords || ''}, AgroCalc`,
    schemas: [appSchema, faqSchema, bcSchema],
    assetPrefix: prefix
  })}
  <script defer src="${prefix}js/rates.config.js?v=44"></script>
  <script defer src="${prefix}js/calculator-registry.js?v=55"></script>
  <script defer src="${prefix}js/icons.js?v=44"></script>
  <script defer src="${prefix}app.js?v=61"></script>
  <script defer src="${prefix}js/core.js?v=61"></script>
  <script defer src="${prefix}js/exports.js?v=60"></script>
  <script defer src="${prefix}js/agri-tools.js?v=44"></script>
  <script defer src="${prefix}js/extra-tools.js?v=55"></script>
  <script defer src="${prefix}js/price-compare.js?v=44"></script>
  <script defer src="${prefix}js/calc-shell.js?v=61"></script>
  <script defer src="${prefix}js/seo-widget.js?v=61"></script>
  <script defer src="${prefix}js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-standalone="1" data-seo-slug="${slugPath}" data-seo-tool="${tool.id}">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="/">${isTe ? 'హోమ్' : 'Home'}</a> › <a href="/calculators">${isTe ? 'కాలిక్యులేటర్లు' : 'Calculators'}</a> › <a href="/${cat.dirSlug || cat.slug}">${esc(isTe ? cat.titleTe.split(',')[0] : cat.titleEn.split(',')[0])}</a> › <span>${esc(isTe ? tool.titleTe : tool.titleEn)}</span></nav>
      <section class="platform-hero" style="margin-bottom:14px;">
        <h1>${esc(h1)}</h1>
        <p>${esc(subtitle)}</p>
      </section>

      <section id="seo-app-mount" data-tool-id="${tool.id}" style="min-height:320px; margin-bottom:16px;">
        <div class="tool-detail-card">
          <h2 style="font-size:1.05rem; margin-bottom:8px;">${esc(isTe ? tool.titleTe : tool.titleEn)}</h2>
          <p style="color:var(--muted); margin-bottom:12px;">${esc(subtitle)}</p>
          <a href="/?tool=${encodeURIComponent(appSlugParam)}" class="btn-calc-large" style="text-decoration:none;">⚡ ${isTe ? 'పూర్తి కాలిక్యులేటర్ తెరవండి' : 'Open Interactive Calculator'}</a>
        </div>
      </section>

      <section class="platform-card" style="margin-bottom:16px;">
        <h2 style="font-size:1.05rem; margin-bottom:8px;">${isTe ? 'ఎలా ఉపయోగించాలి (How to Use)' : 'How to Use This Calculator'}</h2>
        <ol style="margin:0 0 12px 18px; line-height:1.65; color:var(--ink);">
          ${howTo.map((step) => `<li>${esc(step)}</li>`).join('\n          ')}
        </ol>
        <h2 style="font-size:1.05rem; margin-bottom:8px;">${isTe ? 'గణిత సూత్రం & ఉదాహరణ' : 'Formula & Worked Example'}</h2>
        <div class="formula-explain-box" style="margin-bottom:10px;"><strong>${isTe ? 'సూత్రం:' : 'Formula:'}</strong> ${esc(formula)}${tool.source ? ` • Source: ${esc(tool.source)}` : ''}</div>
        <div class="weather-advisory-box"><strong>${isTe ? 'ఉదాహరణ:' : 'Worked Example:'}</strong> ${esc(example)}</div>
        ${tool.descTe ? `<div class="surface-subtle" style="padding:12px; margin-top:10px;"><strong>తెలుగు వివరణ (Telugu Guide):</strong><p style="margin-top:4px; color:var(--muted);">${esc(tool.descTe)}</p></div>` : ''}
      </section>

      <section class="platform-card" style="margin-bottom:16px;">
        <h2 style="font-size:1.05rem; margin-bottom:10px;">${isTe ? 'తరచుగా అడిగే ప్రశ్నలు (FAQs)' : 'Frequently Asked Questions'}</h2>
        <div style="display:grid; gap:10px;">
          ${faqs.map(([q, a]) => `<div class="surface-subtle" style="padding:12px;"><strong>${esc(q)}</strong><p style="margin-top:4px; color:var(--muted); font-size:0.88rem;">${esc(a)}</p></div>`).join('')}
        </div>
      </section>

      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">${isTe ? 'సంబంధిత కాలిక్యులేటర్లు' : 'Related Calculators & Guides'}</div>
        <div class="related-tools-row" id="seo-related-links">
          <a href="/calculators" class="cat-filter-chip">${isTe ? 'అన్ని 110 టూల్స్' : 'All 110 Calculators'}</a>
          <a href="/${cat.dirSlug || cat.slug}" class="cat-filter-chip">${esc(isTe ? cat.titleTe.split(',')[0] : cat.titleEn.split(',')[0])}</a>
          ${relatedList.map((r) => `<a href="/${r.slug}" class="cat-filter-chip">${esc(isTe && r.titleTe ? r.titleTe : r.titleEn)}</a>`).join('')}
          ${!isTe && hasTe ? `<a href="/te/${tool.slug}" class="cat-filter-chip">తెలుగు పేజీ (Telugu)</a>` : ''}
          ${isTe ? `<a href="/${tool.slug}" class="cat-filter-chip">English Version</a>` : ''}
        </div>
      </section>
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

function renderCategoryHubPage(cat, useDirSlug = false) {
  const slug = useDirSlug ? (cat.dirSlug || cat.slug) : cat.slug;
  const canonical = `${BASE_URL}/${cat.dirSlug || cat.slug}`;
  const assetPrefix = prefixForSlug(slug);
  const catTools = CALCULATORS.filter((t) => t.category === cat.id);
  const collectionSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: cat.titleEn,
    url: canonical,
    description: cat.descEn
  });
  const bcSchema = renderBreadcrumbJsonLd([
    ['Home', `${BASE_URL}/`],
    ['Calculators', `${BASE_URL}/calculators`],
    [cat.titleEn, canonical]
  ]);
  return `${renderHead({
    lang: 'en',
    title: `${cat.titleEn} - AgroCalc`,
    desc: cat.descEn,
    canonical,
    keywords: `${slug.replace(/[/-]/g, ' ')}, ${cat.titleEn}, AgroCalc India, Telugu calculators`,
    schemas: [collectionSchema, bcSchema],
    assetPrefix
  })}
  <script defer src="${assetPrefix}js/seo-widget.js?v=61"></script>
  <script defer src="${assetPrefix}js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-slug="${slug}" data-seo-tool="calc">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="/">Home</a> › <a href="/calculators">Calculators</a> › <span>${esc(cat.titleEn)}</span></nav>
      <section class="platform-hero" style="margin-bottom:16px;">
        <h1>${esc(cat.titleEn)}</h1>
        <p>${esc(cat.descEn)}</p>
        <p style="margin-top:6px; opacity:0.9;">${esc(cat.descTe)}</p>
      </section>
      <section class="tools-grid" style="margin-bottom:20px;">
        ${catTools.map((t) => `
          <a href="/${t.slug}" class="tool-card" style="text-decoration:none; color:inherit;">
            <div class="tool-card-info">
              <h4>${esc(t.titleEn)}</h4>
              <p>${esc(t.descEn)}</p>
            </div>
            <span class="arrow-indicator">➔</span>
          </a>`).join('')}
      </section>
      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">All Categories &amp; Guides</div>
        <div class="related-tools-row">
          <a href="/calculators" class="cat-filter-chip">All 110 Calculators Directory</a>
          ${CATEGORIES.filter((c) => c.id !== cat.id).map((c) => `<a href="/${c.dirSlug || c.slug}" class="cat-filter-chip">${esc(c.titleEn.split(',')[0])}</a>`).join('')}
          ${GUIDES.map((g) => `<a href="/${g.slug}" class="cat-filter-chip">${esc(g.h1En.split(':')[0])}</a>`).join('')}
        </div>
      </section>
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

function renderAllCalculatorsDirectoryPage() {
  const canonical = `${BASE_URL}/calculators`;
  const listSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: `AgroCalc Directory — All ${CALCULATORS.length} Calculators`,
    url: canonical,
    description: `Browse all ${CALCULATORS.length} offline bilingual English and Telugu calculators organized into 8 categories on AgroCalc.`
  });
  const bcSchema = renderBreadcrumbJsonLd([
    ['Home', `${BASE_URL}/`],
    ['All Calculators', canonical]
  ]);
  return `${renderHead({
    lang: 'en',
    title: `All ${CALCULATORS.length} Calculators Directory - AgroCalc`,
    desc: `Browse all ${CALCULATORS.length} AgroCalc calculators across Farm & Crops, Land Measurement, Loans & Vaddi, Gold & Silver, Construction, Everyday Units, Health & Science.`,
    canonical,
    keywords: 'AgroCalc directory, all calculators India, Telugu farm calculators, Vaddi, Land converter, EMI, Gold GST',
    schemas: [listSchema, bcSchema],
    assetPrefix: ''
  })}
  <script defer src="js/seo-widget.js?v=61"></script>
  <script defer src="js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-slug="calculators" data-seo-tool="calc">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="/">Home</a> › <span>All Calculators Directory</span></nav>
      <section class="platform-hero" style="margin-bottom:16px;">
        <h1>All ${CALCULATORS.length} AgroCalc Calculators Directory</h1>
        <p>Every agriculture, Telangana land conversion, rural interest (Vaddi), banking EMI, gold GST, construction, and unit calculator on one crawlable index.</p>
      </section>
      <section class="related-tools-strip" style="margin-bottom:18px;">
        <div class="related-tools-row">
          ${CATEGORIES.map((c) => `<a href="/${c.dirSlug}" class="cat-filter-chip">${esc(c.titleEn.split(',')[0])} (${CALCULATORS.filter((t) => t.category === c.id).length})</a>`).join('')}
          <a href="/gold-silver-rates" class="cat-filter-chip">Gold &amp; Silver Rates</a>
          <a href="/news" class="cat-filter-chip">News &amp; Farmer Advisories</a>
        </div>
      </section>
      ${CATEGORIES.map((cat) => {
        const calcSlugs = new Set(CALCULATORS.map((t) => t.slug));
        const extraCatPages = LIGHTWEIGHT_WIDGET_PAGES
          .filter((p) => !p.slug.startsWith('te/') && !calcSlugs.has(p.slug) && p.category === cat.id)
          .map((p) => ({ slug: p.slug, titleEn: p.h1, descEn: p.subtitle }));
        const tools = [...CALCULATORS.filter((t) => t.category === cat.id), ...extraCatPages];
        return `
        <section class="platform-card" style="margin-bottom:16px;">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
            <h2 style="font-size:1.15rem; margin:0;"><a href="/${cat.dirSlug}" style="color:inherit; text-decoration:none;">${esc(cat.titleEn)} (${tools.length})</a></h2>
            <a href="/${cat.dirSlug}" class="cat-filter-chip">View Category ➔</a>
          </div>
          <div class="tools-grid">
            ${tools.map((t) => `
              <a href="/${t.slug}" class="tool-card" style="text-decoration:none; color:inherit;">
                <div class="tool-card-info">
                  <h4>${esc(t.titleEn)}</h4>
                  <p>${esc(t.descEn)}</p>
                </div>
                <span class="arrow-indicator">➔</span>
              </a>`).join('')}
          </div>
        </section>`;
      }).join('')}
      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">Platform Transparency &amp; Guides</div>
        <div class="related-tools-row">
          ${TRUST_PAGES.map((tp) => `<a href="/${tp.slug}" class="cat-filter-chip">${esc(tp.h1)}</a>`).join('')}
          ${GUIDES.map((g) => `<a href="/${g.slug}" class="cat-filter-chip">${esc(g.h1En.split(':')[0])}</a>`).join('')}
        </div>
      </section>
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

function renderTrustPage(tp) {
  const canonical = `${BASE_URL}/${tp.slug}`;
  const webSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: tp.title,
    url: canonical,
    dateModified: tp.updated,
    description: tp.desc
  });
  const bcSchema = renderBreadcrumbJsonLd([
    ['Home', `${BASE_URL}/`],
    [tp.h1, canonical]
  ]);
  return `${renderHead({
    lang: 'en',
    title: tp.title,
    desc: tp.desc,
    canonical,
    keywords: `${tp.slug.replace(/-/g, ' ')}, AgroCalc policy, AgroCalc India`,
    schemas: [webSchema, bcSchema],
    assetPrefix: ''
  })}
  <script defer src="js/seo-widget.js?v=61"></script>
  <script defer src="js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-slug="${tp.slug}" data-seo-tool="calc">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="/">Home</a> › <span>${esc(tp.h1)}</span></nav>
      <article class="platform-card" style="margin-bottom:16px;">
        <h1 style="font-size:1.6rem; font-weight:800; margin-bottom:6px;">${esc(tp.h1)}</h1>
        <p style="font-size:0.82rem; color:var(--muted); margin-bottom:14px;">Last Verified / Updated: ${esc(tp.updated)}</p>
        ${tp.sections.map((s) => `
          <section style="margin-bottom:14px;">
            <h2 style="font-size:1.08rem; font-weight:700; margin-bottom:4px;">${esc(s.heading)}</h2>
            <p style="line-height:1.65; color:var(--ink);">${esc(s.body)}</p>
          </section>`).join('')}
      </article>
      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">Trust &amp; Platform Navigation</div>
        <div class="related-tools-row">
          <a href="/calculators" class="cat-filter-chip">All Calculators</a>
          <a href="/news" class="cat-filter-chip">Farmer News &amp; Schemes</a>
          ${TRUST_PAGES.filter((o) => o.slug !== tp.slug).map((o) => `<a href="/${o.slug}" class="cat-filter-chip">${esc(o.h1)}</a>`).join('')}
        </div>
      </section>
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

function renderNewsIndexPage(filterCat = null) {
  const slug = filterCat ? `news/category/${filterCat.slug}` : 'news';
  const assetPrefix = prefixForSlug(slug);
  const canonical = `${BASE_URL}/${slug}`;
  const list = filterCat ? NEWS_ARTICLES.filter((a) => a.category === filterCat.slug) : NEWS_ARTICLES;
  const activeArticles = list.filter((a) => !a.expired);
  const archivedArticles = list.filter((a) => a.expired);
  const h1 = filterCat ? `${filterCat.name} — AgroCalc News` : 'Farmer Schemes News, Advisories & Procurement Bulletins';
  const title = filterCat ? `${filterCat.name} (${filterCat.nameTe}) - AgroCalc` : 'Farmer News, Scheme Checklists & Advisories - AgroCalc';
  const desc = filterCat
    ? `Verified ${filterCat.name} operational guides, dates, and calculators for Indian and Telangana farmers on AgroCalc.`
    : 'Verified government scheme checklists, MSP procurement guides, and seasonal crop advisories with publication dates and source attribution.';

  const colSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: h1,
    url: canonical,
    description: desc
  });
  const bcItems = filterCat
    ? [['Home', `${BASE_URL}/`], ['News', `${BASE_URL}/news`], [filterCat.name, canonical]]
    : [['Home', `${BASE_URL}/`], ['News', canonical]];
  const bcSchema = renderBreadcrumbJsonLd(bcItems);

  const renderCards = (arr) => arr.map((a) => `
    <article class="platform-card" style="margin-bottom:12px;">
      <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap; font-size:0.78rem; color:var(--muted); margin-bottom:6px;">
        <span>Published: ${esc(a.datePublished)} • Updated: ${esc(a.dateModified)}</span>
        <span>${a.expired ? 'ARCHIVED ADVISORY' : 'ACTIVE GUIDE'} • ${esc(a.sourceName)}</span>
      </div>
      <h2 style="font-size:1.12rem; margin:0 0 6px;"><a href="/news/${a.slug}" style="color:var(--ink); text-decoration:none;">${esc(a.title)}</a></h2>
      <p style="color:var(--muted); font-size:0.9rem; margin:0 0 8px;">${esc(a.description)}</p>
      <a href="/news/${a.slug}" class="cat-filter-chip">Read Full Guide ➔</a>
    </article>`).join('');

  return `${renderHead({
    lang: 'en',
    title,
    desc,
    canonical,
    keywords: 'Telangana farmer news, Rythu Bharosa news, PM-KISAN guide, Paddy MSP news, AgroCalc advisories',
    schemas: [colSchema, bcSchema],
    assetPrefix
  })}
  <script defer src="${assetPrefix}js/seo-widget.js?v=61"></script>
  <script defer src="${assetPrefix}js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-slug="${slug}" data-seo-tool="calc">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="/">Home</a> › ${filterCat ? `<a href="/news">News</a> › <span>${esc(filterCat.name)}</span>` : '<span>News &amp; Advisories</span>'}</nav>
      <section class="platform-hero" style="margin-bottom:14px;">
        <h1>${esc(h1)}</h1>
        <p>${esc(desc)}</p>
      </section>
      <section class="related-tools-strip" style="margin-bottom:16px;">
        <div class="related-tools-row">
          <a href="/news" class="cat-filter-chip">All Bulletins</a>
          ${NEWS_CATEGORIES.map((nc) => `<a href="/news/category/${nc.slug}" class="cat-filter-chip">${esc(nc.name)}</a>`).join('')}
          <a href="/news/rss.xml" class="cat-filter-chip">RSS Feed</a>
        </div>
      </section>
      ${activeArticles.length ? `<section>${renderCards(activeArticles)}</section>` : ''}
      ${archivedArticles.length ? `<section style="margin-top:18px;"><h2 style="font-size:1.05rem; margin-bottom:8px;">Archived Seasonal Bulletins</h2>${renderCards(archivedArticles)}</section>` : ''}
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

function renderNewsArticlePage(art) {
  const slug = `news/${art.slug}`;
  const assetPrefix = prefixForSlug(slug);
  const canonical = `${BASE_URL}/${slug}`;
  const cat = NEWS_CATEGORIES.find((c) => c.slug === art.category) || NEWS_CATEGORIES[0];
  const related = NEWS_ARTICLES.filter((x) => x.slug !== art.slug).slice(0, 3);

  const articleSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: art.title,
    description: art.description,
    url: canonical,
    datePublished: art.datePublished,
    dateModified: art.dateModified,
    author: { '@type': 'Organization', name: art.author, url: `${BASE_URL}/editorial-policy` },
    publisher: { '@type': 'Organization', name: 'AgroCalc', url: BASE_URL },
    mainEntityOfPage: { '@type': 'WebPage', '@id': canonical }
  });
  const bcSchema = renderBreadcrumbJsonLd([
    ['Home', `${BASE_URL}/`],
    ['News', `${BASE_URL}/news`],
    [cat.name, `${BASE_URL}/news/category/${cat.slug}`],
    [art.title, canonical]
  ]);

  return `${renderHead({
    lang: 'en',
    title: `${art.title} - AgroCalc News`,
    desc: art.description,
    canonical,
    keywords: `${art.slug.replace(/-/g, ' ')}, Telangana farmer guide, AgroCalc`,
    schemas: [articleSchema, bcSchema],
    assetPrefix,
    ogType: 'article',
    extraMeta: `<meta property="article:published_time" content="${esc(art.datePublished)}">\n  <meta property="article:modified_time" content="${esc(art.dateModified)}">`
  })}
  <script defer src="${assetPrefix}js/seo-widget.js?v=61"></script>
  <script defer src="${assetPrefix}js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-slug="${slug}" data-seo-tool="calc">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="/">Home</a> › <a href="/news">News</a> › <a href="/news/category/${cat.slug}">${esc(cat.name)}</a> › <span>${esc(art.title)}</span></nav>
      <article class="platform-card" style="margin-bottom:16px;">
        <h1 style="font-size:1.55rem; font-weight:800; margin-bottom:8px;">${esc(art.title)}</h1>
        <div style="font-size:0.82rem; color:var(--muted); margin-bottom:12px;">
          By <strong><a href="/editorial-policy">${esc(art.author)}</a></strong> • Published: ${esc(art.datePublished)} • Updated: ${esc(art.dateModified)} • Source: ${esc(art.sourceName)}
        </div>
        ${art.expired ? `<div class="bullion-alert-box" style="margin-bottom:12px;"><strong>Archived / Expired Seasonal Warning:</strong> ${esc(art.expiryNote)}</div>` : ''}
        ${art.body.map((p) => `<p style="line-height:1.7; color:var(--ink); margin-bottom:12px;">${esc(p)}</p>`).join('')}
      </article>
      <section class="related-tools-strip" style="margin-bottom:14px;">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">Related Calculators</div>
        <div class="related-tools-row">
          ${art.relatedTools.map(([href, label]) => `<a href="${href}" class="cat-filter-chip">${esc(label)}</a>`).join('')}
        </div>
      </section>
      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">More News &amp; Bulletins</div>
        <div class="related-tools-row">
          <a href="/news" class="cat-filter-chip">All News &amp; Advisories</a>
          ${related.map((r) => `<a href="/news/${r.slug}" class="cat-filter-chip">${esc(r.title)}</a>`).join('')}
        </div>
      </section>
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

function renderGuideArticlePage(g) {
  const canonical = `${BASE_URL}/${g.slug}`;
  const articleSchema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: g.h1En,
    description: g.descEn,
    url: canonical,
    dateModified: LASTMOD,
    author: { '@type': 'Organization', name: 'AgroCalc' },
    publisher: { '@type': 'Organization', name: 'AgroCalc', url: BASE_URL }
  });
  const bcSchema = renderBreadcrumbJsonLd([
    ['Home', `${BASE_URL}/`],
    [g.h1En, canonical]
  ]);
  return `${renderHead({
    lang: 'en',
    title: g.titleEn,
    desc: g.descEn,
    canonical,
    keywords: `${g.slug.replace(/-/g, ' ')}, Telangana farmers, AgroCalc guides`,
    schemas: [articleSchema, bcSchema],
    assetPrefix: ''
  })}
  <script defer src="js/seo-widget.js?v=61"></script>
  <script defer src="js/telemetry.js?v=56"></script>
</head>
<body class="light-theme" data-seo-slug="${g.slug}" data-seo-tool="vaddi">
  <div class="app-container">
    <header class="app-header" id="seo-header"></header>
    <main class="main-content">
      <nav aria-label="Breadcrumb" style="font-size:0.84rem; margin:10px 0;"><a href="/">Home</a> › <span>${esc(g.h1En)}</span></nav>
      <article class="platform-card" style="margin-bottom:16px;">
        <h1 style="font-size:1.65rem; font-weight:800; margin-bottom:8px;">${esc(g.h1En)}</h1>
        <p style="color:var(--muted); margin-bottom:16px;">${esc(g.introEn)}</p>
        ${g.sections.map((s) => `
          <section style="margin-bottom:14px;">
            <h2 style="font-size:1.1rem; font-weight:700; margin-bottom:6px;">${esc(s.heading)}</h2>
            <p style="line-height:1.65; color:var(--ink);">${esc(s.body)}</p>
          </section>`).join('')}
      </article>
      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase; margin-bottom:8px;">Related Calculators</div>
        <div class="related-tools-row">
          <a href="/" class="cat-filter-chip">All 110 Calculators</a>
          ${g.relatedLinks.map(([href, label]) => `<a href="${href}" class="cat-filter-chip">${esc(label)}</a>`).join('')}
        </div>
      </section>
    </main>
    <footer class="app-footer" id="seo-footer"></footer>
  </div>
</body>
</html>`;
}

// =========================================================================
// BUILD ALL STATIC HTML PAGES + SITEMAP + ROUTES + HOMEPAGE CARD ANCHORS
// =========================================================================
const lightweightBySlug = Object.fromEntries(LIGHTWEIGHT_WIDGET_PAGES.map((p) => [p.slug, p]));
const canonicalUrls = [];
const auditMeta = [];

const registerPage = (slug, filePath, htmlStr, title, desc, priority, addToSitemap = true) => {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, htmlStr, 'utf8');
  const url = `${BASE_URL}/${slug}`;
  if (addToSitemap) canonicalUrls.push({ loc: url, priority });
  auditMeta.push({ slug, url, filePath: path.relative(rootDir, filePath), title, desc });
};

// Track root & special standalone page
canonicalUrls.push({ loc: `${BASE_URL}/`, priority: '1.0' });
canonicalUrls.push({ loc: `${BASE_URL}/gold-silver-rates`, priority: '0.9' });

// 0. /calculators directory + 8 canonical /calculators/<category> pages
registerPage('calculators', path.join(pubDir, 'calculators.html'), renderAllCalculatorsDirectoryPage(), `All ${CALCULATORS.length} Calculators Directory - AgroCalc`, `Browse all ${CALCULATORS.length} AgroCalc calculators across 8 categories.`, '0.95', true);

for (const cat of CATEGORIES) {
  // Canonical /calculators/<category> in sitemap & directory
  registerPage(cat.dirSlug, path.join(pubDir, `${cat.dirSlug}.html`), renderCategoryHubPage(cat, true), `${cat.titleEn} - AgroCalc`, cat.descEn, '0.9', true);
  // Preserve legacy root slug on disk for old bookmarks (canonical points to /calculators/<category>, not duplicated in sitemap)
  registerPage(cat.slug, path.join(pubDir, `${cat.slug}.html`), renderCategoryHubPage(cat, false), `${cat.titleEn} - AgroCalc`, cat.descEn, '0.85', false);
}

// 1. All 110 Canonical Calculator Pages (+ complementary lightweight slugs)
const handledSlugs = new Set();
for (const p of LIGHTWEIGHT_WIDGET_PAGES) {
  handledSlugs.add(p.slug);
  const relTools = CALCULATORS.filter((c) => c.category === p.category && c.slug !== p.slug).slice(0, 5);
  const htmlStr = renderLightweightPage(p, relTools);
  registerPage(p.slug, path.join(pubDir, `${p.slug}.html`), htmlStr, p.title, p.description, p.category === 'farm' || p.category === 'land' ? '0.9' : '0.85', true);
}

for (const tool of CALCULATORS) {
  if (!handledSlugs.has(tool.slug)) {
    handledSlugs.add(tool.slug);
    const relTools = CALCULATORS.filter((c) => c.category === tool.category && c.slug !== tool.slug).slice(0, 5);
    const htmlStr = renderFullMountToolPage(tool, false, relTools);
    registerPage(tool.slug, path.join(pubDir, `${tool.slug}.html`), htmlStr, `${tool.titleEn} - AgroCalc`, tool.descEn, tool.region === 'telangana' ? '0.85' : '0.8', true);
  }

  // Generate genuine Telugu /te/<slug> page when in curated set
  if (TELUGU_SEO_SLUGS.has(tool.slug) && !handledSlugs.has(`te/${tool.slug}`)) {
    handledSlugs.add(`te/${tool.slug}`);
    const relTools = CALCULATORS.filter((c) => c.category === tool.category && c.slug !== tool.slug).slice(0, 5);
    const htmlTe = renderFullMountToolPage(tool, true, relTools);
    registerPage(`te/${tool.slug}`, path.join(teDir, `${tool.slug}.html`), htmlTe, `${tool.titleTe} (${tool.titleEn}) - ఆగ్రోక్యాల్క్`, tool.descTe || tool.descEn, '0.85', true);
  }
}

// Handle complementary land alias Telugu pages (acre-to-gunta, gunta-to-gajam, paddy-yield-calculator)
for (const extraTeSlug of ['acre-to-gunta', 'gunta-to-gajam', 'paddy-yield-calculator']) {
  const lw = lightweightBySlug[extraTeSlug];
  if (!lw) continue;
  const syntheticTool = {
    id: `tool-${lw.toolId}`,
    slug: lw.slug,
    category: lw.category,
    titleEn: lw.h1,
    descEn: lw.description,
    titleTe: lw.h1,
    descTe: lw.teluguExplain,
    formula: lw.formula,
    keywords: lw.slug.replace(/-/g, ' ')
  };
  const relTools = CALCULATORS.filter((c) => c.category === lw.category).slice(0, 5);
  const htmlTe = renderFullMountToolPage(syntheticTool, true, relTools);
  registerPage(`te/${lw.slug}`, path.join(teDir, `${lw.slug}.html`), htmlTe, `${lw.h1} - తెలుగు ఆగ్రోక్యాల్క్`, lw.teluguExplain, '0.85', true);
}

// 2. 2 Genuine Guide Articles
for (const g of GUIDES) {
  registerPage(g.slug, path.join(pubDir, `${g.slug}.html`), renderGuideArticlePage(g), g.titleEn, g.descEn, '0.85', true);
}

// 3. 9 Trust & Transparency Pages
for (const tp of TRUST_PAGES) {
  registerPage(tp.slug, path.join(pubDir, `${tp.slug}.html`), renderTrustPage(tp), tp.title, tp.desc, '0.7', true);
}

// 4. News SEO Pages (/news, /news/category/*, /news/*, /news/rss.xml)
registerPage('news', path.join(pubDir, 'news.html'), renderNewsIndexPage(null), 'Farmer News, Scheme Checklists & Advisories - AgroCalc', 'Verified government scheme checklists, MSP procurement guides, and seasonal crop advisories with publication dates and source attribution.', '0.85', true);
for (const nc of NEWS_CATEGORIES) {
  registerPage(`news/category/${nc.slug}`, path.join(pubDir, 'news', 'category', `${nc.slug}.html`), renderNewsIndexPage(nc), `${nc.name} (${nc.nameTe}) - AgroCalc`, `Verified ${nc.name} operational guides, dates, and calculators for Indian and Telangana farmers on AgroCalc.`, '0.75', true);
}
for (const art of NEWS_ARTICLES) {
  registerPage(`news/${art.slug}`, path.join(pubDir, 'news', `${art.slug}.html`), renderNewsArticlePage(art), `${art.title} - AgroCalc News`, art.description, '0.8', true);
}

const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>AgroCalc Farmer News, Schemes &amp; Advisories</title>
    <link>${BASE_URL}/news</link>
    <description>Official scheme checklists, MSP procurement norms, and seasonal crop advisories from AgroCalc.</description>
    <language>en-IN</language>
    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
    <atom:link href="${BASE_URL}/news/rss.xml" rel="self" type="application/rss+xml" />
${NEWS_ARTICLES.map((a) => `    <item>
      <title>${esc(a.title)}</title>
      <link>${BASE_URL}/news/${a.slug}</link>
      <guid isPermaLink="true">${BASE_URL}/news/${a.slug}</guid>
      <pubDate>${new Date(a.datePublished).toUTCString()}</pubDate>
      <description>${esc(a.description)}</description>
    </item>`).join('\n')}
  </channel>
</rss>
`;
fs.writeFileSync(path.join(pubDir, 'news', 'rss.xml'), rssXml, 'utf8');

// Deduplicate canonicalUrls safely
const dedupedUrls = [];
const seenLocs = new Set();
for (const u of canonicalUrls) {
  if (seenLocs.has(u.loc)) continue;
  seenLocs.add(u.loc);
  dedupedUrls.push(u);
}

// Write public/sitemap.xml
const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${dedupedUrls.map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${LASTMOD}</lastmod>
    <changefreq>daily</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(pubDir, 'sitemap.xml'), sitemapXml, 'utf8');

// Write public/robots.txt synced to BASE_URL
fs.writeFileSync(
  path.join(pubDir, 'robots.txt'),
  `User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\n\nSitemap: ${BASE_URL}/sitemap.xml\n`,
  'utf8'
);

// Sync configured BASE_URL in public/gold-silver-rates.html if custom origin set
const gsPath = path.join(pubDir, 'gold-silver-rates.html');
if (fs.existsSync(gsPath)) {
  const gsHtml = fs.readFileSync(gsPath, 'utf8').replace(/https:\/\/agrocalcc\.pages\.dev/g, BASE_URL);
  fs.writeFileSync(gsPath, gsHtml, 'utf8');
}

// Write public/js/seo-routes.js
const routeMap = Object.fromEntries(CALCULATORS.map((t) => [t.id, t.slug]));
fs.writeFileSync(
  path.join(pubDir, 'js/seo-routes.js'),
  `/* AgroCalc Canonical SEO Routes */\n(function(g){\n  g.AGRO_SEO_ROUTES = ${JSON.stringify(routeMap, null, 2)};\n})(typeof window !== "undefined" ? window : globalThis);\n`,
  'utf8'
);

// Inject real crawlable <a href="/<slug>"> on all dashboard .tool-card arrows & full crawlable footer links in public/index.html
let indexHtml = fs.readFileSync(path.join(pubDir, 'index.html'), 'utf8');
indexHtml = indexHtml.replace(/https:\/\/agrocalcc\.pages\.dev/g, BASE_URL);
indexHtml = indexHtml.replace(/(<link rel="alternate" hreflang="x-default"[^>]*>)(?:\s*<link rel="alternate" hreflang="x-default"[^>]*>)+/g, '$1');
let updatedCardLinks = 0;
indexHtml = indexHtml.replace(
  /(<div class="tool-card" data-open="(tool-[a-z0-9-]+)"[^>]*>[\s\S]*?)(?:<span class="arrow-indicator">➔<\/span>|<a [^>]*class="arrow-indicator"[^>]*>➔<\/a>)/g,
  (full, prefixBlock, toolId) => {
    const slug = routeMap[toolId];
    if (!slug) return full;
    updatedCardLinks++;
    return `${prefixBlock}<a href="/${slug}" class="arrow-indicator" data-open="${toolId}" aria-label="Open ${toolId.replace(/^tool-/, '')} calculator">➔</a>`;
  }
);
const footerSeoNav = `<nav class="footer-seo-nav" aria-label="Calculator Categories and Guides" style="margin-top:12px; padding-top:10px; border-top:1px solid var(--card-border); display:flex; flex-wrap:wrap; justify-content:center; gap:8px 14px; font-size:0.8rem;">
        <a href="/calculators">All 110 Calculators Directory</a>
        ${CATEGORIES.map((c) => `<a href="/${c.dirSlug}">${esc(c.titleEn.split(',')[0])}</a>`).join('\n        ')}
        <a href="/gold-silver-rates">Gold &amp; Silver</a>
        <a href="/news">Farmer News &amp; Schemes</a>
        <a href="/telangana-farmer-schemes-guide">Telangana Schemes Guide</a>
        <a href="/telangana-land-measurement-guide">Land Measurement Guide</a>
        <a href="/mandi-prices">Mandi Prices</a>
        <a href="/village-weather">Village Weather</a>
        <a href="/te/vaddi-calculator">తెలుగు వడ్డీ</a>
        ${TRUST_PAGES.map((tp) => `<a href="/${tp.slug}">${esc(tp.h1)}</a>`).join('\n        ')}
      </nav>`;
indexHtml = indexHtml.replace(/<nav class="footer-seo-nav"[\s\S]*?<\/nav>/, footerSeoNav);
fs.writeFileSync(path.join(pubDir, 'index.html'), indexHtml, 'utf8');

// Verify uniqueness of titles & descriptions for canonical (sitemap) pages
const seenMetaByUrl = new Set();
const titleSet = new Set();
const descSet = new Set();
const dupTitles = [];
const dupDescs = [];
for (const m of auditMeta) {
  if (seenMetaByUrl.has(m.slug)) continue;
  seenMetaByUrl.add(m.slug);
  const isLegacyCatAlias = CATEGORIES.some((c) => c.slug === m.slug);
  if (isLegacyCatAlias) continue;
  if (titleSet.has(m.title)) dupTitles.push(m.slug);
  titleSet.add(m.title);
  if (descSet.has(m.desc)) dupDescs.push(m.slug);
  descSet.add(m.desc);
}
if (dupTitles.length || dupDescs.length) {
  console.error('SEO Uniqueness Error:', { dupTitles, dupDescs });
  process.exit(1);
}

console.log(`✓ Generated ${auditMeta.length} static SEO pages (/calculators, ${CATEGORIES.length} category dirs, ${handledSlugs.size} calculators, ${TELUGU_SEO_SLUGS.size + 3} /te/ pages, ${GUIDES.length} guides, ${TRUST_PAGES.length} trust pages, ${NEWS_ARTICLES.length} news articles).`);
console.log(`✓ Updated public/sitemap.xml (${dedupedUrls.length} canonical URLs, 0 duplicates) & public/news/rss.xml.`);
console.log(`✓ Updated ${updatedCardLinks} homepage calculator cards + footer SEO navigation with direct <a href="/..."> links.`);
