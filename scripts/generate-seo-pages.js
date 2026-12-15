const fs = require('fs');
const path = require('path');

const pubDir = path.resolve(__dirname, '..', 'public');
const BASE_URL = 'https://agrocalcc.pages.dev';
const TODAY = '2026-12-15';

const PAGES = [
  {
    slug: 'vaddi-calculator',
    toolId: 'vaddi',
    title: 'Village Monthly Vaddi Calculator (వడ్డీ కాలిక్యులేటర్) - AgroCalc',
    description: 'Free Telangana & AP Village Monthly Vaddi Calculator (₹1, ₹1.5, ₹2, ₹3 per ₹100/month) with exact months/days, compound APR comparison, and Telugu guide.',
    h1: 'Village Monthly Vaddi Calculator (నెలవారీ వడ్డీ లెక్క)',
    subtitle: 'Calculate exact rural monthly interest at ₹1, ₹1.5, ₹2, or ₹3 per ₹100 per month with days breakdown.',
    formula: 'Monthly Interest = Principal × (Vaddi Rate / 100). Daily Interest = Monthly Interest / 30. Total Interest = (Months × Monthly Interest) + (Days × Daily Interest). Annualized APR = Vaddi Rate × 12.',
    example: 'Principal = ₹1,00,000, Rate = ₹2 per ₹100/month, Duration = 8 months 15 days → 1 Month Interest = ₹2,000; 8.5 months = ₹17,000 interest; Total Payable = ₹1,17,000 (24% p.a.).',
    teluguExplain: 'తెలంగాణ మరియు ఆంధ్రప్రదేశ్ గ్రామాల్లో ₹100 కు నెలకు ₹1, ₹1.50, ₹2 లేదా ₹3 వడ్డీ చొప్పున అసలు మరియు వడ్డీని సులభంగా లెక్కించవచ్చు. 1 నెల = 30 రోజులుగా లెక్కించబడుతుంది.',
    faqs: [
      ['What is 2 rupees vaddi in annual percentage?', '₹2 per ₹100 per month equals 2% monthly simple interest, or 24% per annum (APR).'],
      ['How are extra days calculated in village vaddi?', 'One month is treated as 30 days, so each extra day adds (Monthly Interest / 30).'],
      ['Is 2 rupees vaddi high compared to KCC bank loans?', 'Yes. Kisan Credit Card (KCC) crop loans charge 7% p.a. (4% effective with 3% prompt repayment subvention), whereas ₹2 vaddi costs 24% p.a.']
    ],
    widget: {
      fields: [
        { id: 'p', label: 'Principal Amount (₹)', value: 50000, step: 100 },
        { id: 'r', label: 'Vaddi Rate (₹ per ₹100 / month)', value: 2, step: 0.25 },
        { id: 'm', label: 'Months', value: 8, step: 1 },
        { id: 'd', label: 'Extra Days', value: 0, step: 1 }
      ],
      calcBody: `
        const p = Math.max(0, v.p), r = Math.max(0, v.r), m = Math.max(0, v.m), d = Math.max(0, v.d);
        const monthly = p * (r / 100);
        const interest = monthly * m + (monthly / 30) * d;
        const total = p + interest;
        return { main: fmtInr(total), sub: 'Total Payable (Principal + Interest)', rows: [['Monthly Interest', fmtInr(monthly)], ['Total Interest', fmtInr(interest)], ['Effective Annual Rate (APR)', (r * 12).toFixed(1) + '% p.a.']] };
      `
    }
  },
  {
    slug: 'gunta-to-gajam',
    toolId: 'dharani',
    title: 'Gunta to Gajam Calculator (గుంట నుండి గజాలు) - Telangana Land Converter',
    description: 'Convert Gunta to Gajam (Sq. Yards), Acres, Cents, and Sq. Feet for Telangana Bhu Bharati / Dharani land records. 1 Gunta = 121 Gajalu (Sq. Yards).',
    h1: 'Gunta to Gajam Calculator (గుంటలు ⇄ గజాలు)',
    subtitle: 'Telangana official Bhu Bharati / Dharani standard land unit converter: 1 Gunta = 121 Gajalu = 1,089 Sq. Ft.',
    formula: 'Gajalu (Sq. Yards) = Guntas × 121. Acres = Guntas / 40. Cents = Acres × 100. Sq. Feet = Gajalu × 9.',
    example: '5 Guntas × 121 = 605 Gajalu (Sq. Yards) = 5,445 Sq. Feet = 0.125 Acres = 12.50 Cents.',
    teluguExplain: 'తెలంగాణ భూ భారతి (ధరణి) లెక్కల ప్రకారం 1 గుంట = 121 చదరపు గజాలు (1,089 చదరపు అడుగులు). 40 గుంటలు = 1 ఎకరం (4,840 గజాలు).',
    faqs: [
      ['How many Gajam is 1 Gunta in Telangana?', '1 Gunta equals exactly 121 Gajam (Square Yards), or 1,089 Square Feet.'],
      ['How many Guntas make 1 Acre?', '40 Guntas make 1 Acre (40 × 121 = 4,840 Square Yards).'],
      ['What is 1 Gunta in Cents?', '1 Gunta equals 2.5 Cents (since 40 Guntas = 100 Cents = 1 Acre).']
    ],
    widget: {
      fields: [
        { id: 'gn', label: 'Enter Guntas (గుంటలు)', value: 5, step: 0.25 },
        { id: 'rate', label: 'Rate per Gunta (₹, Optional)', value: 500000, step: 10000 }
      ],
      calcBody: `
        const gn = Math.max(0, v.gn), rate = Math.max(0, v.rate);
        const gajam = gn * 121, acres = gn / 40, cents = acres * 100, sqft = gajam * 9, val = gn * rate;
        return { main: fmtNum(gajam, 2) + ' Gajalu', sub: gn + ' Guntas in Telangana Sq. Yards', rows: [['Acres', acres.toFixed(4) + ' Ac'], ['Cents', cents.toFixed(2) + ' Cents'], ['Square Feet', fmtNum(sqft, 1) + ' Sq. Ft'], ['Estimated Land Value', fmtInr(val)]] };
      `
    }
  },
  {
    slug: 'acre-to-gunta',
    toolId: 'dharani',
    title: 'Acre to Gunta Conversion (ఎకరం నుండి గుంటలు) - AgroCalc',
    description: 'Convert Acres to Guntas, Gajalu (Sq. Yards), Cents, and Hectares instantly for Telangana & South India agriculture and registration.',
    h1: 'Acre to Gunta Converter (ఎకరాలు ⇄ గుంటలు)',
    subtitle: 'Instant land area conversion: 1 Acre = 40 Guntas = 4,840 Gajalu = 100 Cents = 43,560 Sq. Ft.',
    formula: 'Guntas = Acres × 40. Gajalu (Sq. Yds) = Acres × 4,840. Cents = Acres × 100. Hectares = Acres × 0.404686.',
    example: '2.5 Acres = 100 Guntas = 12,100 Gajalu (Sq. Yards) = 250 Cents = 1.0117 Hectares.',
    teluguExplain: '1 ఎకరం భూమిలో 40 గుంటలు, 4,840 గజాలు మరియు 100 సెంట్లు ఉంటాయి. భూమి కొనుగోలు, రైతు భరోసా మరియు పంట సాగు లెక్కలకు ఉపయోగపడుతుంది.',
    faqs: [
      ['How many Guntas in 1 Acre?', '1 Acre = 40 Guntas in Telangana and Karnataka standard land measurement.'],
      ['How many Gajalu in 1 Acre?', '1 Acre = 4,840 Gajalu (Square Yards) = 43,560 Square Feet.'],
      ['How many Cents in 1 Acre?', '1 Acre = 100 Cents (1 Cent = 48.4 Square Yards).']
    ],
    widget: {
      fields: [
        { id: 'ac', label: 'Enter Acres (ఎకరాలు)', value: 2.5, step: 0.25 },
        { id: 'rate', label: 'Rate per Acre (₹, Optional)', value: 2000000, step: 50000 }
      ],
      calcBody: `
        const ac = Math.max(0, v.ac), rate = Math.max(0, v.rate);
        return { main: fmtNum(ac * 40, 2) + ' Guntas', sub: ac + ' Acres Equivalent', rows: [['Gajalu (Sq. Yards)', fmtNum(ac * 4840, 2) + ' Sq. Yd'], ['Cents', fmtNum(ac * 100, 2) + ' Cents'], ['Hectares', (ac * 0.404686).toFixed(4) + ' Ha'], ['Total Value', fmtInr(ac * rate)]] };
      `
    }
  },
  {
    slug: 'paddy-calculator',
    toolId: 'paddy',
    title: 'Paddy Weight & MSP Calculator (వరి ధాన్యం లెక్క) - AgroCalc',
    description: 'Calculate Telangana paddy bags net weight, gunny tare deduction, moisture cut, MSP revenue (+₹500 fine bonus), and rice mill yield.',
    h1: 'Paddy Weight, Moisture Cut & MSP Calculator (వరి ధాన్యం కాటా)',
    subtitle: '40kg/75kg paddy bag tare, moisture >17% deduction, MSP value, and 67% milled rice output.',
    formula: 'Gross Kg = Bags × Bag Weight. Tare Kg = Bags × Tare/Bag. Moisture Cut = Gross after tare × (max(0, Moisture% - 17) / 100). Net Quintals = Net Kg / 100.',
    example: '100 bags × 40 kg = 4,000 kg gross. With 1 kg/bag tare (100 kg) and 19% moisture (2% excess cut): Net ≈ 3,822 kg = 38.22 Quintals.',
    teluguExplain: 'ఐకేపీ (IKP) మరియు PACS కొనుగోలు కేంద్రాల్లో బస్తా బరువు, తరుగు, 17% కంటే ఎక్కువ తేమ కోత మరియు మద్దతు ధర (MSP + సన్న వడ్ల ₹500 బోనస్) లెక్కించండి.',
    faqs: [
      ['What is the moisture limit for Telangana paddy MSP?', 'Standard FAQ moisture limit is 17%. Grain above 17% moisture requires drying or attracts moisture weight deduction.'],
      ['How much rice comes from 1 quintal of paddy?', 'Typically 66–68 kg of raw milled rice per 100 kg (1 quintal) of clean dry paddy.']
    ],
    widget: {
      fields: [
        { id: 'bags', label: 'No. of Bags (బస్తాలు)', value: 100, step: 1 },
        { id: 'wt', label: 'Weight per Bag (kg)', value: 40, step: 1 },
        { id: 'tare', label: 'Tare per Bag (kg)', value: 0.7, step: 0.1 },
        { id: 'msp', label: 'MSP + Bonus (₹ / Quintal)', value: 2820, step: 10 }
      ],
      calcBody: `
        const netKg = Math.max(0, v.bags * (v.wt - v.tare));
        const qtl = netKg / 100;
        const rev = qtl * Math.max(0, v.msp);
        return { main: fmtInr(rev), sub: qtl.toFixed(2) + ' Quintals Net Paddy', rows: [['Net Weight (kg)', fmtNum(netKg, 1) + ' kg'], ['Est. Milled Rice (67%)', (qtl * 0.67).toFixed(2) + ' Qtl'], ['Rate Applied', fmtInr(v.msp) + ' / Qtl']] };
      `
    }
  },
  {
    slug: 'mirchi-kaata',
    toolId: 'mirchi',
    title: 'Mirchi Kaata Calculator (మిర్చి కాటా లెక్క) - Warangal & Khammam',
    description: 'Calculate Warangal & Khammam Teja Mirchi (Red Chilli) market yard kaata: bag tare deduction, moisture %, hamali, commission & net cash.',
    h1: 'Mirchi Kaata & Yard Settlement Calculator (మిర్చి కాటా)',
    subtitle: 'Warangal Enumamula & Khammam market yard standard deductions for Teja chilli bags.',
    formula: 'Net Kg = ((Bags × Bag Weight) - (Bags × Tare)) × (1 - MoistureCut%/100). Gross Value = (Net Kg / 100) × Rate/Qtl. Net Payout = Gross Value - Commission - Hamali.',
    example: '50 bags × 40 kg = 2,000 kg. Less 1 kg/bag tare (50 kg) & 2% moisture = 1,911 kg (19.11 Qtl). At ₹16,500/Qtl = ₹3,15,315 gross before yard commission & hamali.',
    teluguExplain: 'వరంగల్, ఖమ్మం మరియు గుంటూరు మిర్చి యార్డుల్లో బస్తా తరుగు, తేమ కోత, కమిషన్ (%) మరియు హమాలీ తీసివేసి రైతు చేతికి వచ్చే నికర డబ్బును లెక్కించండి.',
    faqs: [
      ['What is standard tare weight per mirchi bag?', 'Gunny/bardan tare is typically 1 kg to 1.5 kg per 40 kg chilli bag depending on yard norms.'],
      ['What is market yard commission on chilli?', 'Commission varies by state/market yard (commonly 2%–4% where applicable); always check your patti slip.']
    ],
    widget: {
      fields: [
        { id: 'bags', label: 'Chilli Bags (మిర్చి బస్తాలు)', value: 50, step: 1 },
        { id: 'wt', label: 'Avg Weight / Bag (kg)', value: 40, step: 0.5 },
        { id: 'rate', label: 'Rate (₹ / Quintal)', value: 16500, step: 100 },
        { id: 'comm', label: 'Commission + Expenses (%)', value: 2, step: 0.5 }
      ],
      calcBody: `
        const netKg = Math.max(0, v.bags * (v.wt - 1));
        const qtl = netKg / 100;
        const gross = qtl * Math.max(0, v.rate);
        const ded = gross * (Math.max(0, v.comm) / 100) + v.bags * 30;
        const net = Math.max(0, gross - ded);
        return { main: fmtInr(net), sub: 'Estimated Net Farmer Payout', rows: [['Net Weight', qtl.toFixed(2) + ' Qtl'], ['Gross Value', fmtInr(gross)], ['Deductions (Comm + ₹30/bag Hamali)', fmtInr(ded)]] };
      `
    }
  },
  {
    slug: 'meter-vaddi',
    toolId: 'meter-vaddi',
    title: 'Daily Loan / Meter Vaddi Calculator (మీటర్ వడ్డీ) - AgroCalc',
    description: 'Calculate daily micro-loan / meter vaddi interest, total repayment, flat cost, and true annualized APR to compare against bank loans.',
    h1: 'Meter Vaddi & Daily Micro-Loan Calculator (మీటర్ వడ్డీ)',
    subtitle: 'Reveal the true cost and annualized APR of daily/weekly collection loans.',
    formula: 'Total Repaid = Daily Installment × Days. Interest Cost = Total Repaid - Cash Received. True APR (%) ≈ (Interest / Avg Principal) × (365 / Days) × 100.',
    example: 'Borrow ₹10,000 and repay ₹1,000 daily for 12 days: Total Repaid = ₹12,000, Interest = ₹2,000 in 12 days (extremely high effective APR).',
    teluguExplain: 'రోజువారీ లేదా వారపు మీటర్ వడ్డీ రుణాల్లో అసలు కంటే ఎంత అదనంగా చెల్లిస్తున్నారు మరియు దాని అసలు వార్షిక వడ్డీ రేటు (APR) ఎంతో స్పష్టంగా తెలుసుకోండి.',
    faqs: [
      ['Why is Meter Vaddi so expensive?', 'Even a 10–20% flat fee over 10–12 days compounds into several hundred percent annualized APR because principal drops daily.'],
      ['What are safer alternatives?', 'KCC crop loans (4% p.a.), SHG/Stree Nidhi loans, and bank gold loans (8.5%–11% p.a.) cost a fraction of meter vaddi.']
    ],
    widget: {
      fields: [
        { id: 'cash', label: 'Cash Received (₹)', value: 10000, step: 500 },
        { id: 'daily', label: 'Daily Repayment (₹)', value: 1000, step: 50 },
        { id: 'days', label: 'Total Days', value: 12, step: 1 }
      ],
      calcBody: `
        const total = Math.max(0, v.daily) * Math.max(1, v.days);
        const interest = total - Math.max(0, v.cash);
        const apr = v.cash > 0 ? ((interest / (v.cash / 2)) * (365 / Math.max(1, v.days)) * 100) : 0;
        return { main: fmtInr(total), sub: 'Total Repaid Over ' + v.days + ' Days', rows: [['Interest Paid', fmtInr(interest)], ['Flat Cost %', (v.cash > 0 ? (interest / v.cash * 100).toFixed(1) : '0') + '%'], ['Effective Annual APR', apr.toFixed(0) + '% p.a.']] };
      `
    }
  },
  {
    slug: 'fertilizer-calculator',
    toolId: 'fertilizer',
    title: 'Fertilizer Calculator Per Acre (ఎరువుల మోతాదు) - Urea, DAP, MOP',
    description: 'Calculate Urea (45kg), DAP (50kg), and MOP Potash bags per acre & gunta for Paddy, Cotton, Mirchi, and Maize with split schedule & safety check.',
    h1: 'Crop Fertilizer NPK Calculator per Acre (ఎరువుల లెక్క)',
    subtitle: 'Exact Urea, DAP, and Potash bags for Paddy, Cotton, Mirchi & Maize with basal + top-dressing schedule.',
    formula: 'Total Acres = Acres + (Guntas / 40). Required Bags = ceil(Total Acres × Recommended Bags/Acre × 10) / 10.',
    example: '2 Acres of Paddy ≈ 5.0 bags Urea (45kg) + 2.0 bags DAP (50kg) + 1.6 bags MOP Potash (50kg) split across basal, 25-day, and 45-day stages.',
    teluguExplain: 'ఎకరం మరియు గుంటల విస్తీర్ణం ఆధారంగా వరి, పత్తి, మిర్చి, మొక్కజొన్న పంటలకు యూరియా, డీఏపీ, పొటాష్ బస్తాలు మరియు దఫాల వారీగా వేసే సమయం తెలుసుకోండి.',
    faqs: [
      ['When should DAP be applied?', 'Apply 100% of recommended DAP as basal dose during puddling or sowing so phosphorus reaches active roots.'],
      ['Why split Urea into 3 doses?', 'Splitting Urea prevents nitrogen leaching losses and reduces pest/blast disease susceptibility.']
    ],
    widget: {
      fields: [
        { id: 'ac', label: 'Acres (ఎకరాలు)', value: 2, step: 0.5 },
        { id: 'gn', label: 'Extra Guntas (0-39)', value: 0, step: 1 },
        { id: 'uRate', label: 'Urea Bags / Acre', value: 2.5, step: 0.5 },
        { id: 'dRate', label: 'DAP Bags / Acre', value: 1.0, step: 0.5 }
      ],
      calcBody: `
        const totalAc = Math.max(0, v.ac) + Math.min(39, Math.max(0, v.gn)) / 40;
        const urea = Math.ceil(totalAc * Math.max(0, v.uRate) * 10) / 10;
        const dap = Math.ceil(totalAc * Math.max(0, v.dRate) * 10) / 10;
        const mop = Math.ceil(totalAc * 0.8 * 10) / 10;
        return { main: (urea + dap + mop).toFixed(1) + ' Bags', sub: totalAc.toFixed(2) + ' Acres Total NPK Bags', rows: [['Urea (45kg)', urea + ' Bags'], ['DAP (50kg)', dap + ' Bags'], ['MOP Potash (50kg)', mop + ' Bags']] };
      `
    }
  },
  {
    slug: 'gold-calculator',
    toolId: 'gold',
    title: 'Gold Jewellery Price Calculator India (బంగారం ధర) + 3% GST - AgroCalc',
    description: 'Calculate exact gold jewellery bill with 24K/22K/18K rate per 10g, making charges (₹/g or %), wastage, and 3% GST. Includes live IBJA rates link.',
    h1: 'Gold Jewellery Price & GST Calculator (బంగారం బిల్లు లెక్క)',
    subtitle: 'Check fair gold bill: Base metal value + making charges + 3% GST before buying at a showroom.',
    formula: 'Rate/g = Rate per 10g / 10. Metal Value = Weight × Rate/g. Subtotal = Metal Value + Making Charges. Final Bill = Subtotal × (1 + GST%/100).',
    example: '10g of 22K (916) gold at ₹1,26,150/10g with ₹350/g making = ₹1,26,150 + ₹3,500 = ₹1,29,650 + 3% GST (₹3,889.50) = ₹1,33,539.50.',
    teluguExplain: '22 క్యారెట్లు (916 KDM) లేదా 24 క్యారెట్ల బంగారం కొనేటప్పుడు తరుగు/మేకింగ్ ఛార్జీలు మరియు 3% GST కలిపి మొత్తం బిల్లు ఎంత అవుతుందో ముందే లెక్కించండి.',
    faqs: [
      ['What is the GST rate on gold jewellery in India?', 'Gold and silver jewellery attract 3% GST on the total value (metal value + making charges).'],
      ['How is 22K (916) rate related to 24K (999)?', '22K gold contains 91.6% pure gold; check official daily AM/PM benchmarks on our IBJA Gold & Silver Rates page.']
    ],
    widget: {
      fields: [
        { id: 'rate10', label: 'Gold Rate (₹ per 10g)', value: 126150, step: 100 },
        { id: 'wt', label: 'Weight (Grams)', value: 10, step: 0.5 },
        { id: 'mk', label: 'Making Charges (₹ / gram)', value: 350, step: 25 },
        { id: 'gst', label: 'GST (%)', value: 3, step: 0.5 }
      ],
      calcBody: `
        const rpg = Math.max(0, v.rate10) / 10;
        const base = rpg * Math.max(0, v.wt);
        const mk = Math.max(0, v.mk) * Math.max(0, v.wt);
        const sub = base + mk;
        const gst = sub * (Math.max(0, v.gst) / 100);
        return { main: fmtInr(sub + gst), sub: 'Final Jewellery Estimate (Incl. GST)', rows: [['Metal Value', fmtInr(base)], ['Making Charges', fmtInr(mk)], ['GST (' + v.gst + '%)', fmtInr(gst)]] };
      `
    }
  },
  {
    slug: 'land-partition',
    toolId: 'land-partition',
    title: 'Family Land Partition Calculator (భూమి వాటాల లెక్క) - AgroCalc',
    description: 'Divide ancestral agricultural land or plots equally among family members in Acres, Guntas, and Gajalu (Sq. Yards) with road deduction support.',
    h1: 'Family Land Partition Calculator (కుటుంబ భూమి వాటాలు)',
    subtitle: 'Split Acres & Guntas fairly among brothers/heirs with each share in Acres, Guntas & Gajalu.',
    formula: 'Total Guntas = (Acres × 40) + Guntas. Net Guntas = Total Guntas × (1 - Road%/100). Each Share = Net Guntas / Heirs.',
    example: '4 Acres 20 Guntas (180 Guntas) split equally among 3 heirs = 60 Guntas each = 1 Acre 20 Guntas (7,260 Gajalu) per person.',
    teluguExplain: 'కుటుంబ సభ్యుల మధ్య పిత్రార్జిత వ్యవసాయ భూమిని లేదా ప్లాట్‌ను ఎకరాలు, గుంటలు మరియు గజాల్లో సమానంగా పంచడానికి ఉపయోగపడే సులభమైన కాలిక్యులేటర్.',
    faqs: [
      ['How are leftover Guntas converted to Gajalu?', 'Multiply fractional Guntas by 121 to get exact Square Yards (Gajalu) for boundary marking.'],
      ['Should road access be deducted first?', 'Yes, deduct common cart-track or internal road % before dividing equally so all heirs get fair frontage.']
    ],
    widget: {
      fields: [
        { id: 'ac', label: 'Total Acres (ఎకరాలు)', value: 4, step: 0.5 },
        { id: 'gn', label: 'Extra Guntas (0-39)', value: 20, step: 1 },
        { id: 'heirs', label: 'Number of Heirs / Shares', value: 3, step: 1 },
        { id: 'road', label: 'Common Road Deduction (%)', value: 0, step: 1 }
      ],
      calcBody: `
        const totGn = Math.max(0, v.ac) * 40 + Math.max(0, v.gn);
        const netGn = totGn * (1 - Math.min(50, Math.max(0, v.road)) / 100);
        const shares = Math.max(1, Math.round(v.heirs));
        const perGn = netGn / shares;
        const acPart = Math.floor(perGn / 40);
        const gnPart = perGn - acPart * 40;
        return { main: acPart + ' Ac ' + gnPart.toFixed(2) + ' Gn', sub: 'Each Heir Share (' + shares + ' Equal Shares)', rows: [['Guntas per Share', perGn.toFixed(2) + ' Guntas'], ['Gajalu per Share', fmtNum(perGn * 121, 1) + ' Sq. Yds'], ['Total Net Land', (netGn / 40).toFixed(2) + ' Acres']] };
      `
    }
  }
];

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function renderPage(p) {
  const canonical = `${BASE_URL}/${p.slug}`;
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: p.faqs.map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a }
    }))
  };
  const appSchema = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: p.h1,
    url: canonical,
    applicationCategory: 'FinanceApplication, UtilitiesApplication',
    operatingSystem: 'All',
    inLanguage: ['en-IN', 'te-IN'],
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' }
  };

  const fieldsHtml = p.widget.fields.map((f) => `
    <div class="form-group">
      <label for="seo-${f.id}">${escapeHtml(f.label)}</label>
      <input type="number" inputmode="decimal" id="seo-${f.id}" class="form-control" value="${f.value}" step="${f.step}" min="0">
    </div>
  `).join('');

  const otherLinks = PAGES.filter((o) => o.slug !== p.slug)
    .map((o) => `<a href="./${o.slug}.html" class="cat-filter-chip">${escapeHtml(o.slug.replace(/-/g, ' '))}</a>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#064E3B">
  <meta name="google-site-verification" content="K8l1tFoEDSzVoLCaQggMmtKboqv66kL2w5XTHX-DozY">
  <meta name="agro-ga-id" content="">
  <meta name="agro-clarity-id" content="">
  <title>${escapeHtml(p.title)}</title>
  <meta name="description" content="${escapeHtml(p.description)}">
  <meta name="keywords" content="${escapeHtml(p.slug.replace(/-/g, ' '))}, ${escapeHtml(p.h1)}, AgroCalc, Telangana farmer calculator, Telugu calculator">
  <meta property="og:title" content="${escapeHtml(p.title)}">
  <meta property="og:description" content="${escapeHtml(p.description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${BASE_URL}/screenshots/screenshot-wide.png">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="canonical" href="${canonical}">
  <link rel="manifest" href="manifest.json">
  <link rel="icon" type="image/png" href="icons/favicon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+Telugu:wght@400;600;700&family=Plus+Jakarta+Sans:wght@500;700;800&display=swap" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="css/tokens.css?v=55">
  <link rel="stylesheet" href="style.css?v=55">
  <script defer src="js/telemetry.js?v=56"></script>
  <script type="application/ld+json">${JSON.stringify(appSchema)}</script>
  <script type="application/ld+json">${JSON.stringify(faqSchema)}</script>
</head>
<body class="light-theme">
  <div class="app-container">
    <header class="app-header">
      <div class="header-main-bar">
        <a href="./index.html" class="brand" style="text-decoration:none; color:inherit;">
          <img src="icons/logo-sm.png" width="32" height="32" class="brand-logo-img" alt="AgroCalc Logo">
          <div class="brand-text-wrap">
            <span class="brand-title">AgroCalc</span>
            <span class="brand-subtitle">Every Calculation. Every Farmer. Every Day.</span>
          </div>
        </a>
        <div class="header-actions">
          <a href="./gold-silver-rates.html" class="lang-switch-btn" style="text-decoration:none;">IBJA Rates</a>
          <a href="./?tool=${p.toolId}" class="rates-cta-btn">Open Full App →</a>
        </div>
      </div>
    </header>

    <main class="main-content">
      <section class="platform-hero">
        <h1>${escapeHtml(p.h1)}</h1>
        <p>${escapeHtml(p.subtitle)}</p>
      </section>

      <section class="tool-detail-card" style="margin-bottom:16px;">
        <div class="calc-two-panel">
          <div class="calc-panel-left">
            <h2 style="font-size:1.05rem; margin-bottom:12px;">Instant Offline Calculator</h2>
            <div class="form-grid-2">${fieldsHtml}</div>
            <div style="margin-top:8px;">
              <a href="./?tool=${p.toolId}" class="btn-calc-large" style="text-decoration:none;">⚡ Open Full Tool (PDF, WhatsApp &amp; Telugu) →</a>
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
        <h2 style="font-size:1.05rem; margin-bottom:8px;">Formula &amp; Worked Example</h2>
        <div class="formula-explain-box" style="margin-bottom:10px;"><strong>Formula:</strong> ${escapeHtml(p.formula)}</div>
        <div class="weather-advisory-box"><strong>Worked Example:</strong> ${escapeHtml(p.example)}</div>
        <div class="surface-subtle" style="padding:12px; margin-top:10px;">
          <strong>తెలుగు వివరణ (Telugu Guide):</strong>
          <p style="margin-top:4px; color:var(--muted);">${escapeHtml(p.teluguExplain)}</p>
        </div>
      </section>

      <section class="platform-card" style="margin-bottom:16px;">
        <h2 style="font-size:1.05rem; margin-bottom:10px;">Frequently Asked Questions</h2>
        <div style="display:grid; gap:10px;">
          ${p.faqs.map(([q, a]) => `<div class="surface-subtle" style="padding:12px;"><strong>${escapeHtml(q)}</strong><p style="margin-top:4px; color:var(--muted); font-size:0.88rem;">${escapeHtml(a)}</p></div>`).join('')}
        </div>
      </section>

      <section class="related-tools-strip">
        <div style="font-size:0.82rem; font-weight:800; color:var(--text-muted); text-transform:uppercase;">More AgroCalc Calculators</div>
        <div class="related-tools-row">
          <a href="./index.html" class="cat-filter-chip">All 110 Calculators</a>
          <a href="./gold-silver-rates.html" class="cat-filter-chip">IBJA Gold &amp; Silver Rates</a>
          ${otherLinks}
        </div>
      </section>
    </main>

    <footer class="app-footer">
      <div class="footer-note-text">AgroCalc • Every Calculation. Every Farmer. Every Day. • రైతు లెక్కలు ఇక చాలా సులభం.</div>
    </footer>
  </div>

  <script>
    (function () {
      const t = localStorage.getItem('agrocalc_theme_mode') || localStorage.getItem('omni_theme') || 'light';
      const c = localStorage.getItem('omni_color_theme') || 'emerald';
      document.documentElement.setAttribute('data-theme', t);
      document.documentElement.setAttribute('data-color-theme', c);
      document.body.classList.toggle('dark-theme', t === 'dark' || t === 'amoled');

      const fmtInr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
      const fmtNum = (n, d = 2) => (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: d });
      const ids = ${JSON.stringify(p.widget.fields.map((f) => f.id))};
      const compute = (v) => { ${p.widget.calcBody} };
      const update = () => {
        const v = {};
        ids.forEach((id) => { v[id] = parseFloat(document.getElementById('seo-' + id).value) || 0; });
        const out = compute(v);
        document.getElementById('seo-main').textContent = out.main;
        document.getElementById('seo-sub').textContent = out.sub;
        document.getElementById('seo-rows').innerHTML = out.rows.map(([k, val]) =>
          '<div class="breakdown-table-row"><span class="breakdown-row-label">' + k + '</span><span class="breakdown-row-val">' + val + '</span></div>'
        ).join('');
      };
      ids.forEach((id) => document.getElementById('seo-' + id).addEventListener('input', update));
      update();
    })();
  </script>
</body>
</html>`;
}

for (const p of PAGES) {
  fs.writeFileSync(path.join(pubDir, `${p.slug}.html`), renderPage(p), 'utf8');
}

const sitemapUrls = [
  { loc: `${BASE_URL}/`, priority: '1.0' },
  { loc: `${BASE_URL}/gold-silver-rates`, priority: '0.9' },
  ...PAGES.map((p) => ({ loc: `${BASE_URL}/${p.slug}`, priority: '0.85' }))
];

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls.map((u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${TODAY}</lastmod>
    <changefreq>daily</changefreq>
    <priority>${u.priority}</priority>
  </url>`).join('\n')}
</urlset>
`;
fs.writeFileSync(path.join(pubDir, 'sitemap.xml'), sitemapXml, 'utf8');
console.log(`Generated ${PAGES.length} SEO landing pages and updated sitemap.xml (${sitemapUrls.length} URLs).`);
