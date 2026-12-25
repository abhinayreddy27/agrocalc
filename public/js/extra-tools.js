/**
 * AgroCalc 3.0 - Declarative Calculator Registry Extension (33 Tools -> 110 Total)
 * Real-time oninput calculation, 48px touch inputs, preset chips, step-by-step formulas,
 * WhatsApp Share, Copy Receipt, Save to History, and PDF/Excel export.
 */
(function (global) {
  'use strict';

  const fmtInr = (n) => {
    const v = Number(n);
    if (!Number.isFinite(v)) return '₹0';
    const abs = Math.abs(v);
    const s = abs.toLocaleString('en-IN', { maximumFractionDigits: 2 });
    return (v < 0 ? '-₹' : '₹') + s;
  };
  const fmtNum = (n, d = 2) => (Number.isFinite(Number(n)) ? Number(n).toLocaleString('en-IN', { maximumFractionDigits: d }) : '0');

  const CALCULATORS = [
    // 1. TELANGANA & AGRICULTURE
    {
      id: 'tool-rythu-bharosa',
      region: 'telangana',
      category: 'farm',
      subCategory: 'Crops & Inputs',
      icon: 'wheat',
      title: 'Rythu Bharosa & Paddy Bonus Estimator',
      titleTe: 'రైతు భరోసా & వరి బోనస్ అంచనా',
      desc: 'Estimate seasonal & annual Rythu Bharosa assistance plus Fine Paddy state bonus.',
      descTe: 'ఎకరాలు, గుంటల ఆధారంగా రైతు భరోసా మరియు సన్న వడ్ల బోనస్ లెక్క.',
      keywords: ['rythu', 'bharosa', 'rythu bandhu', 'paddy bonus', 'రైతు భరోసా', 'సన్న వడ్లు'],
      inputs: [
        { id: 'acres', label: 'Acres', labelTe: 'ఎకరాలు', type: 'number', value: 2, min: 0, step: 0.5, presets: [1, 2, 5, 10] },
        { id: 'guntas', label: 'Extra Guntas (0-39)', labelTe: 'గుంటలు (0-39)', type: 'number', value: 20, min: 0, max: 39, step: 1, presets: [0, 10, 20, 30] },
        { id: 'season', label: 'Season', labelTe: 'సీజన్', type: 'select', value: 'both', options: [['vanakalam', 'Vanakalam (Kharif)'], ['yasangi', 'Yasangi (Rabi)'], ['both', 'Full Year (Both Seasons)']] },
        { id: 'ratePerAcre', label: 'Assistance / Acre / Season (₹)', labelTe: 'ఎకరాకు సీజన్ సాయం (₹)', type: 'number', value: 6000, min: 0, presets: [5000, 6000, 7500] },
        { id: 'fineQtl', label: 'Fine Paddy Sold (Quintals)', labelTe: 'సన్న వడ్లు (క్వింటాళ్లు)', type: 'number', value: 40, min: 0, presets: [0, 25, 40, 80] },
        { id: 'bonusPerQtl', label: 'Fine Paddy Bonus (₹/Qtl)', labelTe: 'క్వింటాల్ బోనస్ (₹)', type: 'number', value: 500, min: 0, presets: [0, 500] }
      ],
      calculate(v) {
        const totalAcres = Math.max(0, v.acres) + Math.min(39, Math.max(0, v.guntas)) / 40;
        const mult = v.season === 'both' ? 2 : 1;
        const bharosa = Math.round(totalAcres * Math.max(0, v.ratePerAcre) * mult);
        const bonus = Math.round(Math.max(0, v.fineQtl) * Math.max(0, v.bonusPerQtl));
        const total = bharosa + bonus;
        return {
          heroLabel: 'Total Benefit',
          heroValue: fmtInr(total),
          metrics: [
            ['Land Area', `${totalAcres.toFixed(2)} Acres`],
            ['Rythu Bharosa', fmtInr(bharosa)],
            ['Fine Paddy Bonus', fmtInr(bonus)]
          ],
          formula: `Total Acres = Acres + (Guntas / 40) = ${totalAcres.toFixed(2)} Ac. Bharosa = ${totalAcres.toFixed(2)} × ₹${fmtNum(v.ratePerAcre, 0)} × ${mult} season(s) = ${fmtInr(bharosa)}. Paddy Bonus = ${v.fineQtl} Qtl × ₹${v.bonusPerQtl} = ${fmtInr(bonus)}.`
        };
      }
    },
    {
      id: 'tool-cold-storage',
      region: 'telangana',
      category: 'farm',
      subCategory: 'Mandi & Kaata',
      icon: 'scale',
      title: 'Cold Storage & Warehouse Pledge',
      titleTe: 'కోల్డ్ స్టోరేజ్ & గిడ్డంగి రుణ లెక్క',
      desc: 'Calculate Mirchi/Turmeric/Cotton storage rent, hamali & pledge loan settlement.',
      descTe: 'మిర్చి, పసుపు, పత్తి కోల్డ్ స్టోరేజ్ అద్దె, హమాలీ మరియు ప్లెడ్జ్ లోన్ లెక్క.',
      keywords: ['cold storage', 'warehouse', 'pledge', 'mirchi', 'turmeric', 'కోల్డ్ స్టోరేజ్'],
      inputs: [
        { id: 'bags', label: 'No. of Bags', labelTe: 'బస్తాల సంఖ్య', type: 'number', value: 100, min: 1, presets: [50, 100, 250, 500] },
        { id: 'wtPerBag', label: 'Weight per Bag (kg)', labelTe: 'బస్తా బరువు (కిలోలు)', type: 'number', value: 40, min: 1, presets: [40, 50, 75] },
        { id: 'rateQtlMo', label: 'Storage Rate (₹/Qtl/Month)', labelTe: 'నెల అద్దె (₹/క్వింటాల్)', type: 'number', value: 180, min: 0, presets: [150, 180, 220] },
        { id: 'months', label: 'Duration (Months)', labelTe: 'నెలలు', type: 'number', value: 4, min: 1, presets: [3, 4, 6, 9] },
        { id: 'hamaliPerBag', label: 'Loading/Unloading Hamali (₹/Bag)', labelTe: 'హమాలీ (₹/బస్తా)', type: 'number', value: 25, min: 0 },
        { id: 'pledgeLoan', label: 'Pledge Loan Taken (₹, Optional)', labelTe: 'గిడ్డంగి రుణం (₹)', type: 'number', value: 0, min: 0 },
        { id: 'loanPct', label: 'Pledge Interest (% p.a.)', labelTe: 'వడ్డీ రేటు (% సంవత్సరానికి)', type: 'number', value: 11, min: 0, step: 0.5 }
      ],
      calculate(v) {
        const totalQtl = (Math.max(0, v.bags) * Math.max(0, v.wtPerBag)) / 100;
        const storageRent = Math.round(totalQtl * Math.max(0, v.rateQtlMo) * Math.max(0, v.months));
        const hamali = Math.round(Math.max(0, v.bags) * Math.max(0, v.hamaliPerBag));
        const loanInt = Math.round(Math.max(0, v.pledgeLoan) * (Math.max(0, v.loanPct) / 100) * (Math.max(0, v.months) / 12));
        const totalOutflow = storageRent + hamali + Math.max(0, v.pledgeLoan) + loanInt;
        return {
          heroLabel: 'Total Storage + Settlement',
          heroValue: fmtInr(totalOutflow),
          metrics: [
            ['Total Weight', `${totalQtl.toFixed(2)} Qtl`],
            ['Storage Rent', fmtInr(storageRent)],
            ['Hamali + Loan Int.', fmtInr(hamali + loanInt)]
          ],
          formula: `Quintals = (${v.bags} × ${v.wtPerBag}kg)/100 = ${totalQtl.toFixed(2)} Qtl. Rent = ${totalQtl.toFixed(2)} × ₹${v.rateQtlMo} × ${v.months}m = ${fmtInr(storageRent)}. Loan Int = ₹${fmtNum(v.pledgeLoan, 0)} × ${v.loanPct}% × ${v.months}/12 = ${fmtInr(loanInt)}.`
        };
      }
    },

    // 2. ALL-INDIA FINANCE, TAX & BUSINESS
    {
      id: 'tool-income-tax',
      region: 'india',
      category: 'gold',
      subCategory: 'Loans & Tax',
      icon: 'receipt',
      title: 'Income Tax Comparator (New vs Old)',
      titleTe: 'ఆదాయపు పన్ను (కొత్త vs పాత విధానం)',
      desc: 'Compare FY 2025-26 New Regime vs Old Regime with 80C, 80D, HRA & 4% Cess.',
      descTe: 'కొత్త మరియు పాత పన్ను విధానాల పోలిక (80C, 80D, HRA & 4% సెస్).',
      keywords: ['income tax', 'new regime', 'old regime', '80c', 'cess', 'ఆదాయపు పన్ను'],
      inputs: [
        { id: 'gross', label: 'Annual Gross Income (₹)', labelTe: 'వార్షిక ఆదాయం (₹)', type: 'number', value: 1200000, min: 0, presets: [750000, 1000000, 1200000, 1800000] },
        { id: 'stdDed', label: 'Standard Deduction (₹)', labelTe: 'స్టాండర్డ్ డిడక్షన్ (₹)', type: 'number', value: 75000, min: 0 },
        { id: 'sec80c', label: '80C Investments (Max ₹1.5L)', labelTe: '80C పొదుపు (గరిష్టంగా ₹1.5L)', type: 'number', value: 150000, min: 0, max: 150000 },
        { id: 'sec80d', label: '80D Health Insurance (₹)', labelTe: '80D హెల్త్ ఇన్సూరెన్స్ (₹)', type: 'number', value: 25000, min: 0 },
        { id: 'hraEx', label: 'Exempt HRA + Home Loan Int. (₹)', labelTe: 'HRA & హోమ్ లోన్ వడ్డీ (₹)', type: 'number', value: 100000, min: 0 }
      ],
      calculate(v) {
        const calcNew = (inc) => {
          const ti = Math.max(0, inc - Math.min(75000, v.stdDed));
          const slabs = [[400000, 0], [400000, 0.05], [400000, 0.10], [400000, 0.15], [400000, 0.20], [400000, 0.25], [Infinity, 0.30]];
          let rem = ti, tax = 0;
          for (const [lim, r] of slabs) {
            const take = Math.min(rem, lim);
            tax += take * r;
            rem -= take;
            if (rem <= 0) break;
          }
          if (ti <= 1200000) tax = 0; // 87A rebate
          return Math.round(tax * 1.04);
        };
        const calcOld = (inc) => {
          const ded = Math.min(50000, v.stdDed) + Math.min(150000, Math.max(0, v.sec80c)) + Math.max(0, v.sec80d) + Math.max(0, v.hraEx);
          const ti = Math.max(0, inc - ded);
          let tax = 0;
          if (ti > 1000000) tax += (ti - 1000000) * 0.30 + 112500;
          else if (ti > 500000) tax += (ti - 500000) * 0.20 + 12500;
          else if (ti > 250000) tax += (ti - 250000) * 0.05;
          if (ti <= 500000) tax = 0;
          return Math.round(tax * 1.04);
        };
        const newTax = calcNew(v.gross);
        const oldTax = calcOld(v.gross);
        const best = newTax <= oldTax ? 'New Regime' : 'Old Regime';
        const diff = Math.abs(newTax - oldTax);
        return {
          heroLabel: `${best} Saves ${fmtInr(diff)}`,
          heroValue: fmtInr(Math.min(newTax, oldTax)),
          metrics: [
            ['New Regime Tax', fmtInr(newTax)],
            ['Old Regime Tax', fmtInr(oldTax)],
            ['Effective Rate', `${(v.gross > 0 ? (Math.min(newTax, oldTax) / v.gross) * 100 : 0).toFixed(1)}%`]
          ],
          formula: `New Regime applies ₹75k std deduction + FY25-26 slabs + 87A rebate up to ₹12L + 4% cess. Old Regime deducts ₹50k std + 80C + 80D + HRA/24b + 4% cess.`
        };
      }
    },
    {
      id: 'tool-ppf',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'landmark',
      title: 'PPF Calculator (15-Yr + Extensions)',
      titleTe: 'PPF పబ్లిక్ ప్రావిడెంట్ ఫండ్',
      desc: 'Calculate tax-free Public Provident Fund maturity over 15 to 30 years.',
      descTe: '15 నుండి 30 ఏళ్ల PPF మెచ్యూరిటీ మరియు పన్ను రహిత వడ్డీ లెక్క.',
      keywords: ['ppf', 'public provident fund', '7.1', 'tax free', 'పిపిఎఫ్'],
      inputs: [
        { id: 'yearly', label: 'Yearly Deposit (₹)', labelTe: 'వార్షిక జమ (₹)', type: 'number', value: 150000, min: 500, max: 150000, presets: [24000, 60000, 100000, 150000] },
        { id: 'years', label: 'Tenure (Years)', labelTe: 'కాలపరిమితి (సంవత్సరాలు)', type: 'number', value: 15, min: 15, max: 35, step: 5, presets: [15, 20, 25, 30] },
        { id: 'rate', label: 'PPF Interest Rate (% p.a.)', labelTe: 'వడ్డీ రేటు (%)', type: 'number', value: 7.1, min: 1, step: 0.1 }
      ],
      calculate(v) {
        const r = Math.max(0, v.rate) / 100;
        const n = Math.max(1, Math.round(v.years));
        const p = Math.max(0, v.yearly);
        let bal = 0;
        for (let i = 0; i < n; i++) bal = (bal + p) * (1 + r);
        const invested = p * n;
        const interest = Math.round(bal - invested);
        return {
          heroLabel: 'Tax-Free Maturity Value',
          heroValue: fmtInr(Math.round(bal)),
          metrics: [
            ['Total Invested', fmtInr(invested)],
            ['Total Interest', fmtInr(interest)],
            ['Tenure', `${n} Years`]
          ],
          formula: `Annual compounding formula: A = P × [((1 + r)^n − 1) / r] × (1 + r) with r = ${v.rate}% and n = ${n} years.`
        };
      }
    },
    {
      id: 'tool-epf',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'landmark',
      title: 'EPF Retirement Corpus Calculator',
      titleTe: 'EPF రిటైర్మెంట్ నిధి కాలిక్యులేటర్',
      desc: 'Estimate Employee + Employer EPF corpus with annual salary increments.',
      descTe: 'ఉద్యోగి 12% + సంస్థ 3.67% EPF జమ మరియు వార్షిక వేతన పెరుగుదల లెక్క.',
      keywords: ['epf', 'pf', 'provident fund', 'retirement', 'ఇపిఎఫ్'],
      inputs: [
        { id: 'basic', label: 'Monthly Basic + DA (₹)', labelTe: 'నెలవారీ బేసిక్ + DA (₹)', type: 'number', value: 30000, min: 1000, presets: [20000, 30000, 50000, 80000] },
        { id: 'years', label: 'Years to Retirement', labelTe: 'రిటైర్మెంట్‌కు ఏళ్లు', type: 'number', value: 20, min: 1, max: 40, presets: [10, 15, 20, 25] },
        { id: 'hike', label: 'Annual Salary Hike (%)', labelTe: 'వార్షిక పెరుగుదల (%)', type: 'number', value: 5, min: 0, step: 0.5 },
        { id: 'rate', label: 'EPF Interest Rate (% p.a.)', labelTe: 'EPF వడ్డీ (%)', type: 'number', value: 8.25, min: 1, step: 0.05 }
      ],
      calculate(v) {
        let sal = Math.max(0, v.basic);
        let bal = 0;
        let totalContrib = 0;
        const mRate = Math.max(0, v.rate) / 1200;
        const yrs = Math.max(1, Math.round(v.years));
        for (let y = 0; y < yrs; y++) {
          const monthlyEpf = sal * (0.12 + 0.0367);
          for (let m = 0; m < 12; m++) {
            bal = (bal + monthlyEpf) * (1 + mRate);
            totalContrib += monthlyEpf;
          }
          sal *= 1 + Math.max(0, v.hike) / 100;
        }
        return {
          heroLabel: 'Estimated EPF Corpus',
          heroValue: fmtInr(Math.round(bal)),
          metrics: [
            ['Total Contribution', fmtInr(Math.round(totalContrib))],
            ['Interest Earned', fmtInr(Math.round(bal - totalContrib))],
            ['Emp + Empr', '12% + 3.67%']
          ],
          formula: `Monthly EPF = 15.67% of (Basic+DA), compounded monthly at ${v.rate}% p.a. with ${v.hike}% annual salary increment over ${yrs} years.`
        };
      }
    },
    {
      id: 'tool-nps',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'landmark',
      title: 'NPS Pension & Corpus Calculator',
      titleTe: 'NPS పెన్షన్ & నిధి కాలిక్యులేటర్',
      desc: 'Calculate National Pension System corpus, 60% lump sum & monthly pension.',
      descTe: 'NPS 60 ఏళ్ల నిధి, పన్ను రహిత లంప్-సమ్ మరియు నెలవారీ పెన్షన్ అంచనా.',
      keywords: ['nps', 'pension', 'national pension', 'annuity', 'పెన్షన్'],
      inputs: [
        { id: 'monthly', label: 'Monthly Contribution (₹)', labelTe: 'నెలవారీ జమ (₹)', type: 'number', value: 5000, min: 500, presets: [2000, 5000, 10000, 20000] },
        { id: 'years', label: 'Investment Years', labelTe: 'పెట్టుబడి సంవత్సరాలు', type: 'number', value: 25, min: 1, max: 42, presets: [15, 20, 25, 30] },
        { id: 'retPct', label: 'Expected Return (% p.a.)', labelTe: 'అంచనా రాబడి (%)', type: 'number', value: 10, min: 1, step: 0.5 },
        { id: 'annuityPct', label: 'Annuity Allocation (%)', labelTe: 'యాన్యుటీ వాటా (%)', type: 'number', value: 40, min: 40, max: 100 },
        { id: 'annuityRate', label: 'Annuity Pension Rate (%)', labelTe: 'పెన్షన్ వడ్డీ రేటు (%)', type: 'number', value: 6.5, min: 1, step: 0.5 }
      ],
      calculate(v) {
        const i = Math.max(0, v.retPct) / 1200;
        const n = Math.max(1, Math.round(v.years)) * 12;
        const p = Math.max(0, v.monthly);
        const corpus = i > 0 ? p * (((Math.pow(1 + i, n) - 1) / i) * (1 + i)) : p * n;
        const annFrac = Math.min(100, Math.max(40, v.annuityPct)) / 100;
        const annuityAmt = corpus * annFrac;
        const lumpSum = corpus - annuityAmt;
        const monthlyPension = Math.round((annuityAmt * (Math.max(0, v.annuityRate) / 100)) / 12);
        return {
          heroLabel: 'Estimated Monthly Pension',
          heroValue: fmtInr(monthlyPension) + '/mo',
          metrics: [
            ['Total Corpus', fmtInr(Math.round(corpus))],
            ['Lump-Sum (Tax-Free)', fmtInr(Math.round(lumpSum))],
            ['Annuity Corpus', fmtInr(Math.round(annuityAmt))]
          ],
          formula: `Corpus = SIP FV at ${v.retPct}% over ${v.years}y. ${Math.round(annFrac * 100)}% goes to Annuity at ${v.annuityRate}% p.a. -> ${fmtInr(monthlyPension)}/month.`
        };
      }
    },
    {
      id: 'tool-lumpsum',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'coins',
      title: 'Lumpsum Mutual Fund Calculator',
      titleTe: 'లంప్-సమ్ మ్యూచువల్ ఫండ్',
      desc: 'Calculate compound growth on a one-time mutual fund investment.',
      descTe: 'ఒకేసారి పెట్టిన పెట్టుబడిపై రాబడి మరియు మొత్తం విలువ లెక్క.',
      keywords: ['lumpsum', 'mutual fund', 'cagr', 'investment', 'లంప్ సమ్'],
      inputs: [
        { id: 'amount', label: 'One-Time Investment (₹)', labelTe: 'పెట్టుబడి మొత్తం (₹)', type: 'number', value: 100000, min: 500, presets: [50000, 100000, 500000, 1000000] },
        { id: 'rate', label: 'Expected Return (% p.a.)', labelTe: 'అంచనా రాబడి (%)', type: 'number', value: 12, min: 0, step: 0.5, presets: [8, 10, 12, 15] },
        { id: 'years', label: 'Duration (Years)', labelTe: 'సంవత్సరాలు', type: 'number', value: 10, min: 1, presets: [5, 10, 15, 20] }
      ],
      calculate(v) {
        const fv = Math.round(Math.max(0, v.amount) * Math.pow(1 + Math.max(0, v.rate) / 100, Math.max(0, v.years)));
        const gain = fv - Math.max(0, v.amount);
        return {
          heroLabel: 'Future Value',
          heroValue: fmtInr(fv),
          metrics: [
            ['Invested', fmtInr(v.amount)],
            ['Est. Returns', fmtInr(gain)],
            ['Multiplier', `${(v.amount > 0 ? fv / v.amount : 0).toFixed(2)}×`]
          ],
          formula: `FV = P × (1 + r)^t = ₹${fmtNum(v.amount, 0)} × (1 + ${v.rate}%)^${v.years} = ${fmtInr(fv)}.`
        };
      }
    },
    {
      id: 'tool-stepup-sip',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'coins',
      title: 'Step-Up SIP Calculator',
      titleTe: 'స్టెప్-అప్ SIP కాలిక్యులేటర్',
      desc: 'Calculate wealth when increasing your monthly SIP by a fixed % each year.',
      descTe: 'ప్రతి ఏటా SIP మొత్తం పెంచుతూ పొందే రాబడి లెక్క.',
      keywords: ['step up sip', 'top up sip', 'mutual fund', 'స్టెప్ అప్'],
      inputs: [
        { id: 'sip', label: 'Initial Monthly SIP (₹)', labelTe: 'ప్రారంభ నెలవారీ SIP (₹)', type: 'number', value: 10000, min: 500, presets: [5000, 10000, 25000] },
        { id: 'stepPct', label: 'Annual Step-Up (%)', labelTe: 'వార్షిక పెరుగుదల (%)', type: 'number', value: 10, min: 0, presets: [5, 10, 15] },
        { id: 'rate', label: 'Expected Return (% p.a.)', labelTe: 'అంచనా రాబడి (%)', type: 'number', value: 12, min: 0, step: 0.5 },
        { id: 'years', label: 'Tenure (Years)', labelTe: 'సంవత్సరాలు', type: 'number', value: 15, min: 1, presets: [10, 15, 20] }
      ],
      calculate(v) {
        let curSip = Math.max(0, v.sip);
        let bal = 0, invested = 0;
        const mRate = Math.max(0, v.rate) / 1200;
        const yrs = Math.max(1, Math.round(v.years));
        for (let y = 0; y < yrs; y++) {
          for (let m = 0; m < 12; m++) {
            bal = (bal + curSip) * (1 + mRate);
            invested += curSip;
          }
          curSip *= 1 + Math.max(0, v.stepPct) / 100;
        }
        return {
          heroLabel: 'Step-Up SIP Corpus',
          heroValue: fmtInr(Math.round(bal)),
          metrics: [
            ['Total Invested', fmtInr(Math.round(invested))],
            ['Wealth Gain', fmtInr(Math.round(bal - invested))],
            ['Final Yr SIP', fmtInr(Math.round(curSip / (1 + v.stepPct / 100)))]
          ],
          formula: `Monthly compounding at ${v.rate}% p.a. with ${v.stepPct}% annual SIP increase over ${yrs} years.`
        };
      }
    },
    {
      id: 'tool-swp',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'coins',
      title: 'SWP (Systematic Withdrawal Plan)',
      titleTe: 'SWP నెలవారీ ఉపసంహరణ లెక్క',
      desc: 'Calculate remaining corpus after regular monthly withdrawals.',
      descTe: 'నెలవారీ పింఛన్/ఆదాయం తీసుకున్నాక మిగిలే అసలు లెక్క.',
      keywords: ['swp', 'withdrawal', 'pension', 'corpus', 'ఎస్‌డబ్ల్యూపి'],
      inputs: [
        { id: 'corpus', label: 'Initial Corpus (₹)', labelTe: 'ప్రారంభ నిధి (₹)', type: 'number', value: 1500000, min: 1000, presets: [1000000, 1500000, 2500000] },
        { id: 'withdraw', label: 'Monthly Withdrawal (₹)', labelTe: 'నెలవారీ తీసుకునే మొత్తం (₹)', type: 'number', value: 10000, min: 500, presets: [8000, 10000, 20000] },
        { id: 'rate', label: 'Expected Return (% p.a.)', labelTe: 'అంచనా రాబడి (%)', type: 'number', value: 8, min: 0, step: 0.5 },
        { id: 'years', label: 'Duration (Years)', labelTe: 'సంవత్సరాలు', type: 'number', value: 10, min: 1, presets: [5, 10, 15, 20] }
      ],
      calculate(v) {
        let bal = Math.max(0, v.corpus);
        let withdrawn = 0;
        const mRate = Math.max(0, v.rate) / 1200;
        const months = Math.max(1, Math.round(v.years)) * 12;
        for (let m = 0; m < months; m++) {
          bal = bal * (1 + mRate);
          const take = Math.min(bal, Math.max(0, v.withdraw));
          bal -= take;
          withdrawn += take;
          if (bal <= 0) break;
        }
        return {
          heroLabel: 'Remaining Final Balance',
          heroValue: fmtInr(Math.round(bal)),
          metrics: [
            ['Initial Corpus', fmtInr(v.corpus)],
            ['Total Withdrawn', fmtInr(Math.round(withdrawn))],
            ['Duration', `${v.years} Years`]
          ],
          formula: `Each month balance grows at ${(v.rate / 12).toFixed(2)}% then subtracts ₹${fmtNum(v.withdraw, 0)}.`
        };
      }
    },
    {
      id: 'tool-hra',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'receipt',
      title: 'HRA Tax Exemption Calculator',
      titleTe: 'HRA ఇంటి అద్దె పన్ను మినహాయింపు',
      desc: 'Calculate exempt vs taxable HRA using Metro 50% / Non-Metro 40% rules.',
      descTe: 'మెట్రో 50% / నాన్-మెట్రో 40% నియమాల ప్రకారం HRA మినహాయింపు.',
      keywords: ['hra', 'house rent', 'salary', 'exemption', 'ఇంటి అద్దె'],
      inputs: [
        { id: 'basic', label: 'Annual Basic + DA (₹)', labelTe: 'వార్షిక బేసిక్ + DA (₹)', type: 'number', value: 600000, min: 0, presets: [400000, 600000, 900000] },
        { id: 'hraRec', label: 'Annual HRA Received (₹)', labelTe: 'వార్షిక HRA మొత్తం (₹)', type: 'number', value: 240000, min: 0 },
        { id: 'rent', label: 'Annual Rent Paid (₹)', labelTe: 'చెల్లించిన వార్షిక అద్దె (₹)', type: 'number', value: 180000, min: 0 },
        { id: 'metro', label: 'City Tier', labelTe: 'నగర రకం', type: 'select', value: 'metro', options: [['metro', 'Metro (50% of Basic)'], ['nonmetro', 'Non-Metro (40% of Basic)']] }
      ],
      calculate(v) {
        const pct = v.metro === 'metro' ? 0.5 : 0.4;
        const c1 = Math.max(0, v.hraRec);
        const c2 = Math.max(0, v.basic) * pct;
        const c3 = Math.max(0, v.rent - 0.1 * Math.max(0, v.basic));
        const exempt = Math.round(Math.min(c1, c2, c3));
        const taxable = Math.max(0, c1 - exempt);
        return {
          heroLabel: 'Exempt HRA (Tax-Free)',
          heroValue: fmtInr(exempt),
          metrics: [
            ['Taxable HRA', fmtInr(taxable)],
            ['Rent - 10% Basic', fmtInr(Math.round(c3))],
            ['City Cap', fmtInr(Math.round(c2))]
          ],
          formula: `Exempt HRA = min(Actual HRA ${fmtInr(c1)}, ${Math.round(pct * 100)}% Basic ${fmtInr(c2)}, Rent − 10% Basic ${fmtInr(c3)}) = ${fmtInr(exempt)}.`
        };
      }
    },
    {
      id: 'tool-gratuity',
      region: 'india',
      category: 'money',
      subCategory: 'Savings & Salary',
      icon: 'receipt',
      title: 'Gratuity Calculator',
      titleTe: 'గ్రాట్యుటీ కాలిక్యులేటర్',
      desc: 'Calculate statutory employee gratuity using the 15/26 monthly wage formula.',
      descTe: '15 × చివరి జీతం × సర్వీసు ఏళ్లు / 26 సూత్రంతో గ్రాట్యుటీ లెక్క.',
      keywords: ['gratuity', 'salary', 'retirement', '15/26', 'గ్రాట్యుటీ'],
      inputs: [
        { id: 'salary', label: 'Last Drawn Basic + DA (₹/mo)', labelTe: 'చివరి నెలవారీ బేసిక్ + DA (₹)', type: 'number', value: 50000, min: 0, presets: [30000, 50000, 80000] },
        { id: 'years', label: 'Completed Years of Service', labelTe: 'సర్వీసు సంవత్సరాలు', type: 'number', value: 7, min: 1, presets: [5, 7, 10, 15] }
      ],
      calculate(v) {
        const yrs = Math.max(0, Math.round(v.years));
        const grat = yrs >= 5 ? Math.round((15 * Math.max(0, v.salary) * yrs) / 26) : 0;
        return {
          heroLabel: yrs >= 5 ? 'Eligible Gratuity' : 'Minimum 5 Years Required',
          heroValue: fmtInr(grat),
          metrics: [
            ['Monthly Basic+DA', fmtInr(v.salary)],
            ['Service Years', `${yrs} Years`],
            ['Tax-Free Limit', '₹20,00,000']
          ],
          formula: `Gratuity = (15 × Last Drawn Salary × Years) / 26 = (15 × ₹${fmtNum(v.salary, 0)} × ${yrs}) / 26 = ${fmtInr(grat)}.`
        };
      }
    },
    {
      id: 'tool-sgb-gold',
      region: 'india',
      category: 'gold',
      subCategory: 'Gold & Chit',
      icon: 'gem',
      title: 'SGB / Digital vs Physical Gold',
      titleTe: 'SGB / డిజిటల్ vs భౌతిక బంగారం పోలిక',
      desc: 'Compare net returns after making charges, VA%, 3% GST & 2.5% SGB interest.',
      descTe: 'మేకింగ్ ఛార్జీలు, 3% GST మరియు 2.5% SGB వడ్డీతో బంగారం రాబడి పోలిక.',
      keywords: ['sgb', 'sovereign gold', 'digital gold', 'physical gold', 'బంగారం'],
      inputs: [
        { id: 'amount', label: 'Investment Amount (₹)', labelTe: 'పెట్టుబడి మొత్తం (₹)', type: 'number', value: 100000, min: 1000, presets: [50000, 100000, 250000] },
        { id: 'years', label: 'Holding Period (Years)', labelTe: 'కాలపరిమితి (సంవత్సరాలు)', type: 'number', value: 8, min: 1, presets: [3, 5, 8] },
        { id: 'goldCagr', label: 'Gold Price Growth (% p.a.)', labelTe: 'బంగారం ధర పెరుగుదల (%)', type: 'number', value: 10, min: 0, step: 0.5 },
        { id: 'makingPct', label: 'Physical Making/VA (%)', labelTe: 'మేకింగ్ / తరుగు (%)', type: 'number', value: 12, min: 0 }
      ],
      calculate(v) {
        const growth = Math.pow(1 + Math.max(0, v.goldCagr) / 100, Math.max(0, v.years));
        const sgbGoldVal = Math.round(v.amount * growth);
        const sgbInt = Math.round(v.amount * 0.025 * v.years);
        const sgbTotal = sgbGoldVal + sgbInt;
        const physNetGold = v.amount / ((1 + Math.max(0, v.makingPct) / 100) * 1.03);
        const physVal = Math.round(physNetGold * growth);
        return {
          heroLabel: `SGB / Digital Advantage: ${fmtInr(sgbTotal - physVal)}`,
          heroValue: fmtInr(sgbTotal),
          metrics: [
            ['SGB Final Value', fmtInr(sgbTotal)],
            ['Physical Gold Value', fmtInr(physVal)],
            ['SGB 2.5% Interest', fmtInr(sgbInt)]
          ],
          formula: `SGB avoids ${v.makingPct}% making + 3% GST and earns 2.5%/yr interest (${fmtInr(sgbInt)}).`
        };
      }
    },
    {
      id: 'tool-break-even',
      region: 'india',
      category: 'money',
      subCategory: 'Finance',
      icon: 'percent',
      title: 'Business Break-Even Calculator',
      titleTe: 'వ్యాపార బ్రేక్-ఈవెన్ కాలిక్యులేటర్',
      desc: 'Find exact units and revenue needed to cover fixed & variable costs.',
      descTe: 'నష్టం లేకుండా లాభం మొదలయ్యే బ్రేక్-ఈవెన్ యూనిట్లు & అమ్మకాలు.',
      keywords: ['break even', 'fixed cost', 'margin', 'business', 'బ్రేక్ ఈవెన్'],
      inputs: [
        { id: 'fixed', label: 'Monthly Fixed Costs (₹)', labelTe: 'స్థిర ఖర్చులు (₹)', type: 'number', value: 50000, min: 0, presets: [20000, 50000, 100000] },
        { id: 'varCost', label: 'Variable Cost / Unit (₹)', labelTe: 'యూనిట్ ఖర్చు (₹)', type: 'number', value: 120, min: 0 },
        { id: 'price', label: 'Selling Price / Unit (₹)', labelTe: 'అమ్మకం ధర / యూనిట్ (₹)', type: 'number', value: 200, min: 1 }
      ],
      calculate(v) {
        const contrib = v.price - v.varCost;
        const units = contrib > 0 ? Math.ceil(v.fixed / contrib) : 0;
        const rev = units * v.price;
        return {
          heroLabel: contrib > 0 ? 'Break-Even Units' : 'Selling Price must exceed Cost',
          heroValue: `${fmtNum(units, 0)} Units`,
          metrics: [
            ['Break-Even Sales', fmtInr(rev)],
            ['Margin / Unit', fmtInr(contrib)],
            ['Margin %', `${(v.price > 0 ? (contrib / v.price) * 100 : 0).toFixed(1)}%`]
          ],
          formula: `Break-Even Units = Fixed Cost / (Price − Variable Cost) = ₹${fmtNum(v.fixed, 0)} / ₹${fmtNum(contrib, 0)} = ${units} units.`
        };
      }
    },
    {
      id: 'tool-roi',
      region: 'intl',
      category: 'money',
      subCategory: 'Finance',
      icon: 'percent',
      title: 'ROI & CAGR Calculator',
      titleTe: 'ROI & CAGR రాబడి శాతం',
      desc: 'Calculate total Return on Investment (ROI %) and annualized CAGR %.',
      descTe: 'పెట్టుబడిపై మొత్తం రాబడి (ROI %) మరియు వార్షిక వృద్ధి (CAGR %).',
      keywords: ['roi', 'cagr', 'return', 'annualized', 'రాబడి'],
      inputs: [
        { id: 'invested', label: 'Initial Investment (₹)', labelTe: 'ప్రారంభ పెట్టుబడి (₹)', type: 'number', value: 100000, min: 1, presets: [50000, 100000, 500000] },
        { id: 'returned', label: 'Final Value (₹)', labelTe: 'చివరి విలువ (₹)', type: 'number', value: 185000, min: 0 },
        { id: 'years', label: 'Holding Years', labelTe: 'సంవత్సరాలు', type: 'number', value: 5, min: 0.1, step: 0.5, presets: [1, 3, 5, 10] }
      ],
      calculate(v) {
        const gain = v.returned - v.invested;
        const roi = v.invested > 0 ? (gain / v.invested) * 100 : 0;
        const cagr = v.invested > 0 && v.returned > 0 && v.years > 0 ? (Math.pow(v.returned / v.invested, 1 / v.years) - 1) * 100 : 0;
        return {
          heroLabel: 'Annualized CAGR',
          heroValue: `${cagr.toFixed(2)}% p.a.`,
          metrics: [
            ['Total ROI', `${roi.toFixed(2)}%`],
            ['Net Gain', fmtInr(gain)],
            ['Multiple', `${(v.invested > 0 ? v.returned / v.invested : 0).toFixed(2)}×`]
          ],
          formula: `ROI = (${fmtNum(gain, 0)} / ${fmtNum(v.invested, 0)}) × 100 = ${roi.toFixed(2)}%. CAGR = ((Final/Initial)^(1/${v.years}) − 1) × 100 = ${cagr.toFixed(2)}%.`
        };
      }
    },

    // 3. CIVIL CONSTRUCTION, ELECTRICAL & HOME
    {
      id: 'tool-plaster',
      region: 'india',
      category: 'home',
      subCategory: 'Construction',
      icon: 'brick',
      title: 'Wall Plastering & Mortar Calculator',
      titleTe: 'గోడ ప్లాస్టరింగ్ & సిమెంట్ లెక్క',
      desc: 'Calculate cement bags (50kg) and sand (CFT & tons) for 12mm/15mm/20mm plaster.',
      descTe: 'గోడ ప్లాస్టరింగ్ కోసం సిమెంట్ బస్తాలు మరియు ఇసుక (CFT/టన్నులు) లెక్క.',
      keywords: ['plaster', 'mortar', 'cement', 'sand', 'wall', 'ప్లాస్టరింగ్'],
      inputs: [
        { id: 'length', label: 'Wall Length (ft)', labelTe: 'గోడ పొడవు (అడుగులు)', type: 'number', value: 20, min: 1 },
        { id: 'height', label: 'Wall Height (ft)', labelTe: 'గోడ ఎత్తు (అడుగులు)', type: 'number', value: 10, min: 1 },
        { id: 'walls', label: 'No. of Walls', labelTe: 'గోడల సంఖ్య', type: 'number', value: 2, min: 1 },
        { id: 'deduct', label: 'Doors/Windows Area (sq ft)', labelTe: 'తలుపులు/కిటికీలు (sq ft)', type: 'number', value: 35, min: 0 },
        { id: 'thick', label: 'Thickness (mm)', labelTe: 'మందం (mm)', type: 'select', value: '12', options: [['12', '12 mm (Internal)'], ['15', '15 mm (Rough)'], ['20', '20 mm (External)']] },
        { id: 'ratio', label: 'Mortar Mix Ratio', labelTe: 'మిశ్రమం నిష్పత్తి', type: 'select', value: '5', options: [['4', '1 : 4 (Rich)'], ['5', '1 : 5 (Standard)'], ['6', '1 : 6 (Lean)']] }
      ],
      calculate(v) {
        const netSqft = Math.max(0, v.length * v.height * v.walls - v.deduct);
        const areaM2 = netSqft * 0.092903;
        const wetVol = areaM2 * (Number(v.thick) / 1000);
        const dryVol = wetVol * 1.33; // 33% dry bulkage
        const parts = 1 + Number(v.ratio);
        const cementM3 = dryVol * (1 / parts);
        const bags = Math.ceil(cementM3 / 0.035);
        const sandCft = dryVol * (Number(v.ratio) / parts) * 35.3147;
        return {
          heroLabel: 'Cement Required',
          heroValue: `${bags} Bags`,
          metrics: [
            ['Net Area', `${netSqft.toFixed(0)} sq ft`],
            ['Sand (CFT)', `${sandCft.toFixed(1)} CFT`],
            ['Dry Mortar', `${dryVol.toFixed(2)} m³`]
          ],
          formula: `Net Area = ${netSqft.toFixed(0)} sq ft (${areaM2.toFixed(1)} m²). Dry Mortar (1.33×) = ${dryVol.toFixed(2)} m³. At 1:${v.ratio}, Cement = ${bags} bags (50kg), Sand = ${sandCft.toFixed(1)} CFT.`
        };
      }
    },
    {
      id: 'tool-rebar',
      region: 'india',
      category: 'home',
      subCategory: 'Construction',
      icon: 'brick',
      title: 'Steel / Rebar Weight Calculator',
      titleTe: 'స్టీల్ / ఇనుప కడ్డీల బరువు',
      desc: 'Calculate TMT steel bar weight in kg, quintals & tons using D² / 162.',
      descTe: 'D²/162 సూత్రంతో 8mm–32mm TMT కడ్డీల బరువు మరియు ఖర్చు లెక్క.',
      keywords: ['steel', 'rebar', 'tmt', 'd2/162', 'rod weight', 'స్టీల్'],
      inputs: [
        { id: 'dia', label: 'Bar Diameter (mm)', labelTe: 'కడ్డీ సైజు (mm)', type: 'select', value: '12', options: [['8', '8 mm'], ['10', '10 mm'], ['12', '12 mm'], ['16', '16 mm'], ['20', '20 mm'], ['25', '25 mm'], ['32', '32 mm']] },
        { id: 'lenFt', label: 'Length per Bar (Feet)', labelTe: 'ఒక్క కడ్డీ పొడవు (అడుగులు)', type: 'number', value: 40, min: 1, presets: [12, 20, 40] },
        { id: 'count', label: 'Number of Bars', labelTe: 'కడ్డీల సంఖ్య', type: 'number', value: 50, min: 1, presets: [10, 25, 50, 100] },
        { id: 'rateKg', label: 'Steel Rate (₹/kg)', labelTe: 'కిలో స్టీల్ ధర (₹)', type: 'number', value: 68, min: 0 }
      ],
      calculate(v) {
        const d = Number(v.dia);
        const lenM = Math.max(0, v.lenFt) * 0.3048;
        const unitWt = (d * d) / 162;
        const totalKg = unitWt * lenM * Math.max(0, v.count);
        const cost = Math.round(totalKg * Math.max(0, v.rateKg));
        return {
          heroLabel: 'Total Steel Weight',
          heroValue: `${totalKg.toFixed(1)} kg`,
          metrics: [
            ['Quintals / Tons', `${(totalKg / 100).toFixed(2)} Qtl (${(totalKg / 1000).toFixed(3)} T)`],
            ['Est. Cost', fmtInr(cost)],
            ['Weight / Meter', `${unitWt.toFixed(3)} kg/m`]
          ],
          formula: `Unit weight = ${d}² / 162 = ${unitWt.toFixed(3)} kg/m. Total = ${unitWt.toFixed(3)} × ${lenM.toFixed(2)}m × ${v.count} bars = ${totalKg.toFixed(1)} kg.`
        };
      }
    },
    {
      id: 'tool-inverter',
      region: 'india',
      category: 'home',
      subCategory: 'Home Bills',
      icon: 'zap',
      title: 'Inverter & Battery Backup Calculator',
      titleTe: 'ఇన్వర్టర్ & బ్యాటరీ బ్యాకప్',
      desc: 'Calculate total home load (Watts), recommended inverter VA & backup hours.',
      descTe: 'ఫ్యాన్లు, లైట్లు, టీవీ లోడ్‌కు తగిన ఇన్వర్టర్ VA & బ్యాకప్ గంటలు.',
      keywords: ['inverter', 'battery', 'backup', 'va', 'watts', 'ఇన్వర్టర్'],
      inputs: [
        { id: 'fans', label: 'Ceiling Fans (75W each)', labelTe: 'సీలింగ్ ఫ్యాన్లు (75W)', type: 'number', value: 3, min: 0, presets: [2, 3, 4, 6] },
        { id: 'leds', label: 'LED Bulbs (12W each)', labelTe: 'LED బల్బులు (12W)', type: 'number', value: 5, min: 0, presets: [4, 6, 8] },
        { id: 'tvWifi', label: 'TV + Wi-Fi Load (Watts)', labelTe: 'టీవీ + వైఫై లోడ్ (Watts)', type: 'number', value: 120, min: 0 },
        { id: 'ah', label: 'Battery Capacity (Ah)', labelTe: 'బ్యాటరీ సామర్థ్యం (Ah)', type: 'number', value: 150, min: 40, presets: [100, 150, 200] },
        { id: 'volt', label: 'Battery System (12V / 24V)', labelTe: 'బ్యాటరీ వోల్టేజ్', type: 'select', value: '12', options: [['12', '12V (Single Battery)'], ['24', '24V (Double Battery)']] }
      ],
      calculate(v) {
        const watts = Math.max(0, v.fans) * 75 + Math.max(0, v.leds) * 12 + Math.max(0, v.tvWifi);
        const recVa = Math.ceil((watts / 0.8) / 100) * 100;
        const usableWh = Math.max(0, v.ah) * Number(v.volt) * 0.8;
        const hrs = watts > 0 ? usableWh / watts : 0;
        return {
          heroLabel: 'Estimated Backup Time',
          heroValue: `${hrs.toFixed(1)} Hours`,
          metrics: [
            ['Total Load', `${watts} W`],
            ['Recommended VA', `${Math.max(600, recVa)} VA`],
            ['Usable Energy', `${usableWh.toFixed(0)} Wh`]
          ],
          formula: `Load = ${watts}W. Backup = (${v.ah}Ah × ${v.volt}V × 0.8 eff) / ${watts}W = ${hrs.toFixed(1)} hrs.`
        };
      }
    },
    {
      id: 'tool-ac-ton',
      region: 'india',
      category: 'home',
      subCategory: 'Home Bills',
      icon: 'zap',
      title: 'AC Tonnage & Cooling Estimator',
      titleTe: 'AC టన్నుల సామర్థ్యం & కరెంట్ బిల్లు',
      desc: 'Find ideal AC capacity (1.0T/1.5T/2.0T) and monthly electricity cost.',
      descTe: 'గది సైజుకు తగిన AC టన్నేజ్ మరియు నెలవారీ కరెంట్ ఖర్చు అంచనా.',
      keywords: ['ac', 'tonnage', 'cooling', 'air conditioner', 'ఏసీ'],
      inputs: [
        { id: 'len', label: 'Room Length (ft)', labelTe: 'గది పొడవు (అడుగులు)', type: 'number', value: 14, min: 5 },
        { id: 'wid', label: 'Room Width (ft)', labelTe: 'గది వెడల్పు (అడుగులు)', type: 'number', value: 12, min: 5 },
        { id: 'topFloor', label: 'Top Floor / Direct Sun?', labelTe: 'టాప్ ఫ్లోర్ / ఎండ ఎక్కువ?', type: 'select', value: 'no', options: [['no', 'No (Shaded / Lower Floor)'], ['yes', 'Yes (+0.3T Extra Heat)']] },
        { id: 'hoursDay', label: 'Daily Usage (Hours)', labelTe: 'రోజుకు వాడే గంటలు', type: 'number', value: 8, min: 1, max: 24, presets: [6, 8, 12] },
        { id: 'unitRate', label: 'Tariff (₹/Unit)', labelTe: 'యూనిట్ ధర (₹)', type: 'number', value: 7, min: 1, step: 0.5 }
      ],
      calculate(v) {
        const sqft = Math.max(0, v.len) * Math.max(0, v.wid);
        let tons = sqft / 120 + (v.topFloor === 'yes' ? 0.3 : 0);
        const rec = tons <= 1.1 ? '1.0 Ton' : tons <= 1.65 ? '1.5 Ton' : '2.0 Ton';
        const kw = tons <= 1.1 ? 0.95 : tons <= 1.65 ? 1.35 : 1.85;
        const monthlyCost = Math.round(kw * 0.7 * Math.max(0, v.hoursDay) * 30 * Math.max(0, v.unitRate));
        return {
          heroLabel: 'Recommended AC Capacity',
          heroValue: rec,
          metrics: [
            ['Room Area', `${sqft} sq ft`],
            ['Est. Monthly Bill', fmtInr(monthlyCost)],
            ['Calculated Load', `${tons.toFixed(2)} T`]
          ],
          formula: `Base Tonnage = ${sqft} sq ft / 120${v.topFloor === 'yes' ? ' + 0.3T heat load' : ''} -> ${rec}. Monthly bill assumes 70% compressor duty cycle.`
        };
      }
    },
    {
      id: 'tool-rainwater',
      region: 'telangana',
      category: 'farm',
      subCategory: 'Crops & Inputs',
      icon: 'droplet',
      title: 'Rainwater Harvesting Potential',
      titleTe: 'వర్షపు నీటి సంరక్షణ (ఇంకుడు గుంత)',
      desc: 'Estimate annual harvestable rainwater liters from roof area & rainfall.',
      descTe: 'ఇంటి పైకప్పు విస్తీర్ణం & వర్షపాతం ద్వారా ఏటా సేకరించే నీరు (లీటర్లు).',
      keywords: ['rainwater', 'harvesting', 'recharge', 'roof', 'వర్షపు నీరు'],
      inputs: [
        { id: 'sqft', label: 'Roof / Catchment Area (sq ft)', labelTe: 'పైకప్పు విస్తీర్ణం (sq ft)', type: 'number', value: 1200, min: 50, presets: [800, 1200, 2000] },
        { id: 'rainMm', label: 'Annual Rainfall (mm)', labelTe: 'వార్షిక వర్షపాతం (mm)', type: 'number', value: 850, min: 50, presets: [600, 850, 1100] },
        { id: 'coeff', label: 'Roof Type', labelTe: 'పైకప్పు రకం', type: 'select', value: '0.85', options: [['0.85', 'RCC Concrete (85%)'], ['0.75', 'Tiled / Sheet (75%)'], ['0.6', 'Open Yard (60%)']] }
      ],
      calculate(v) {
        const m2 = Math.max(0, v.sqft) * 0.092903;
        const liters = Math.round(m2 * Math.max(0, v.rainMm) * Number(v.coeff));
        return {
          heroLabel: 'Annual Harvestable Water',
          heroValue: `${fmtNum(liters, 0)} L`,
          metrics: [
            ['Roof Area', `${m2.toFixed(1)} m²`],
            ['Tankers (10k L)', `${(liters / 10000).toFixed(1)} Tankers`],
            ['Efficiency', `${Math.round(Number(v.coeff) * 100)}%`]
          ],
          formula: `Liters = Roof Area (${m2.toFixed(1)} m²) × Rainfall (${v.rainMm} mm) × ${v.coeff} = ${fmtNum(liters, 0)} Liters/year.`
        };
      }
    },

    // 4. UNIVERSAL MATH, SCIENCE & EVERYDAY
    {
      id: 'tool-loan-compare',
      region: 'india',
      category: 'money',
      subCategory: 'Loans & Tax',
      icon: 'landmark',
      title: 'Loan Offer Comparator (A vs B)',
      titleTe: 'లోన్ ఆఫర్ల పోలిక (బ్యాంక్ A vs B)',
      desc: 'Compare two bank loan offers side-by-side including processing fees.',
      descTe: 'రెండు బ్యాంకు రుణాల EMI, మొత్తం వడ్డీ మరియు ప్రాసెసింగ్ ఫీజు పోలిక.',
      keywords: ['loan compare', 'emi compare', 'bank offer', 'రుణ పోలిక'],
      inputs: [
        { id: 'p', label: 'Loan Amount (₹)', labelTe: 'రుణం మొత్తం (₹)', type: 'number', value: 500000, min: 1000, presets: [200000, 500000, 1000000] },
        { id: 'r1', label: 'Offer A Rate (% p.a.)', labelTe: 'ఆఫర్ A వడ్డీ (%)', type: 'number', value: 9.5, min: 0.1, step: 0.1 },
        { id: 'm1', label: 'Offer A Tenure (Months)', labelTe: 'ఆఫర్ A నెలలు', type: 'number', value: 36, min: 1 },
        { id: 'f1', label: 'Offer A Fee (₹)', labelTe: 'ఆఫర్ A ఫీజు (₹)', type: 'number', value: 5000, min: 0 },
        { id: 'r2', label: 'Offer B Rate (% p.a.)', labelTe: 'ఆఫర్ B వడ్డీ (%)', type: 'number', value: 10.5, min: 0.1, step: 0.1 },
        { id: 'm2', label: 'Offer B Tenure (Months)', labelTe: 'ఆఫర్ B నెలలు', type: 'number', value: 36, min: 1 },
        { id: 'f2', label: 'Offer B Fee (₹)', labelTe: 'ఆఫర్ B ఫీజు (₹)', type: 'number', value: 1000, min: 0 }
      ],
      calculate(v) {
        const calcLoan = (P, r, n, fee) => {
          const mr = r / 1200;
          const emi = mr > 0 ? (P * mr * Math.pow(1 + mr, n)) / (Math.pow(1 + mr, n) - 1) : P / n;
          const total = emi * n + fee;
          return { emi: Math.round(emi), total: Math.round(total), int: Math.round(total - P) };
        };
        const a = calcLoan(v.p, v.r1, v.m1, v.f1);
        const b = calcLoan(v.p, v.r2, v.m2, v.f2);
        const winner = a.total <= b.total ? 'Offer A' : 'Offer B';
        const save = Math.abs(a.total - b.total);
        return {
          heroLabel: `${winner} Saves ${fmtInr(save)}`,
          heroValue: `EMI ${fmtInr(Math.min(a.emi, b.emi))}/mo`,
          metrics: [
            ['Offer A Total', `${fmtInr(a.total)} (${fmtInr(a.emi)}/m)`],
            ['Offer B Total', `${fmtInr(b.total)} (${fmtInr(b.emi)}/m)`],
            ['Net Savings', fmtInr(save)]
          ],
          formula: `Reducing-balance EMI + processing fee compared across Offer A (${v.r1}%, ${v.m1}m) and Offer B (${v.r2}%, ${v.m2}m).`
        };
      }
    },
    {
      id: 'tool-fraction-ratio',
      region: 'intl',
      category: 'sci',
      subCategory: 'Math & Stats',
      icon: 'calc',
      title: 'Fraction, Ratio & Proportion',
      titleTe: 'భిన్నాలు & నిష్పత్తి కాలిక్యులేటర్',
      desc: 'Solve A : B = C : X proportions and simplify fractions step-by-step.',
      descTe: 'A : B = C : X నిష్పత్తి మరియు భిన్నాల సూక్ష్మీకరణ.',
      keywords: ['fraction', 'ratio', 'proportion', 'math', 'నిష్పత్తి'],
      inputs: [
        { id: 'a', label: 'A (Numerator / Left)', labelTe: 'A విలువ', type: 'number', value: 3 },
        { id: 'b', label: 'B (Denominator / Right)', labelTe: 'B విలువ', type: 'number', value: 4 },
        { id: 'c', label: 'C (Target Left in A:B = C:X)', labelTe: 'C విలువ', type: 'number', value: 15 }
      ],
      calculate(v) {
        const gcd = (x, y) => (!y ? Math.abs(x) : gcd(y, x % y));
        const g = gcd(Math.round(v.a), Math.round(v.b)) || 1;
        const x = v.a !== 0 ? (v.b * v.c) / v.a : 0;
        const pct = v.b !== 0 ? (v.a / v.b) * 100 : 0;
        return {
          heroLabel: `Proportion X (in ${v.a}:${v.b} = ${v.c}:X)`,
          heroValue: `X = ${fmtNum(x, 3)}`,
          metrics: [
            ['Simplified Ratio', `${Math.round(v.a / g)} : ${Math.round(v.b / g)}`],
            ['Decimal Value', `${v.b !== 0 ? (v.a / v.b).toFixed(4) : '∞'}`],
            ['Percentage', `${pct.toFixed(2)}%`]
          ],
          formula: `X = (B × C) / A = (${v.b} × ${v.c}) / ${v.a} = ${fmtNum(x, 3)}. GCD(${v.a}, ${v.b}) = ${g}.`
        };
      }
    },
    {
      id: 'tool-number-base',
      region: 'intl',
      category: 'sci',
      subCategory: 'Math & Stats',
      icon: 'calc',
      title: 'Number Base & Roman Converter',
      titleTe: 'బైనరీ, హెక్స్ & రోమన్ కన్వర్టర్',
      desc: 'Instant conversion between Decimal, Binary, Octal, Hex & Roman Numerals.',
      descTe: 'డెసిమల్, బైనరీ, ఆక్టల్, హెక్సాడెసిమల్ & రోమన్ అంకెల మార్పిడి.',
      keywords: ['binary', 'hex', 'octal', 'decimal', 'roman', 'బైనరీ'],
      inputs: [
        { id: 'dec', label: 'Decimal Integer (0 – 3999 for Roman)', labelTe: 'డెసిమల్ సంఖ్య', type: 'number', value: 2026, min: 0, step: 1, presets: [15, 255, 1024, 2026] }
      ],
      calculate(v) {
        const n = Math.max(0, Math.floor(v.dec));
        const toRoman = (num) => {
          if (num <= 0 || num > 3999) return 'N/A (1–3999)';
          const map = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
          let out = '', rem = num;
          for (const [val, sym] of map) while (rem >= val) { out += sym; rem -= val; }
          return out;
        };
        return {
          heroLabel: 'Binary & Roman Equivalent',
          heroValue: `0b${n.toString(2)}`,
          metrics: [
            ['Hexadecimal', `0x${n.toString(16).toUpperCase()}`],
            ['Octal', `0o${n.toString(8)}`],
            ['Roman Numeral', toRoman(n)]
          ],
          formula: `Decimal ${n} = Binary ${n.toString(2)} = Octal ${n.toString(8)} = Hex ${n.toString(16).toUpperCase()}.`
        };
      }
    },
    {
      id: 'tool-group-split',
      region: 'intl',
      category: 'conv',
      subCategory: 'Finance',
      icon: 'users',
      title: 'Group Expense Splitter',
      titleTe: 'గ్రూప్ ఖర్చుల భాగస్వామ్య లెక్క',
      desc: 'Split trip, event, or shared farm expenses equally and see net per-person balance.',
      descTe: 'ప్రయాణం లేదా ఉమ్మడి ఖర్చులను అందరి మధ్య సమానంగా పంచే లెక్క.',
      keywords: ['split', 'group expense', 'trip', 'bill split', 'భాగస్వామ్యం'],
      inputs: [
        { id: 'people', label: 'Number of People', labelTe: 'వ్యక్తుల సంఖ్య', type: 'number', value: 4, min: 1, presets: [2, 3, 4, 6] },
        { id: 'exp1', label: 'Person 1 Paid (₹)', labelTe: 'మొదటి వ్యక్తి చెల్లించినది (₹)', type: 'number', value: 2400, min: 0 },
        { id: 'exp2', label: 'Person 2 Paid (₹)', labelTe: 'రెండో వ్యక్తి చెల్లించినది (₹)', type: 'number', value: 800, min: 0 },
        { id: 'exp3', label: 'Others Total Paid (₹)', labelTe: 'మిగిలిన వారు చెల్లించినది (₹)', type: 'number', value: 400, min: 0 }
      ],
      calculate(v) {
        const ppl = Math.max(1, Math.round(v.people));
        const total = Math.max(0, v.exp1) + Math.max(0, v.exp2) + Math.max(0, v.exp3);
        const share = total / ppl;
        const p1Net = v.exp1 - share;
        const p2Net = v.exp2 - share;
        return {
          heroLabel: 'Equal Share Per Person',
          heroValue: fmtInr(Math.round(share)),
          metrics: [
            ['Total Group Spend', fmtInr(total)],
            ['Person 1 Balance', `${p1Net >= 0 ? 'Gets ' : 'Owes '}${fmtInr(Math.abs(Math.round(p1Net)))}`],
            ['Person 2 Balance', `${p2Net >= 0 ? 'Gets ' : 'Owes '}${fmtInr(Math.abs(Math.round(p2Net)))}`]
          ],
          formula: `Total = ${fmtInr(total)} / ${ppl} people = ${fmtInr(Math.round(share))} each.`
        };
      }
    },
    {
      id: 'tool-discount',
      region: 'india',
      category: 'conv',
      subCategory: 'Finance',
      icon: 'percent',
      title: 'Discount & Final Price Calculator',
      titleTe: 'డిస్కౌంట్ & తుది ధర లెక్క',
      desc: 'Calculate MRP discount, extra coupon % off, and final payable amount.',
      descTe: 'MRP పై డిస్కౌంట్ శాతం, కూపన్ తగ్గింపు మరియు తుది ధర లెక్క.',
      keywords: ['discount', 'offer', 'mrp', 'sale', 'డిస్కౌంట్'],
      inputs: [
        { id: 'mrp', label: 'MRP / Original Price (₹)', labelTe: 'అసలు ధర (₹)', type: 'number', value: 2500, min: 0, presets: [500, 1000, 2500, 5000] },
        { id: 'disc1', label: 'Discount (%)', labelTe: 'డిస్కౌంట్ (%)', type: 'number', value: 20, min: 0, max: 100, presets: [10, 20, 30, 50] },
        { id: 'disc2', label: 'Extra Coupon (% Off)', labelTe: 'అదనపు కూపన్ (%)', type: 'number', value: 5, min: 0, max: 100 }
      ],
      calculate(v) {
        const after1 = Math.max(0, v.mrp) * (1 - Math.min(100, Math.max(0, v.disc1)) / 100);
        const finalPrice = Math.round(after1 * (1 - Math.min(100, Math.max(0, v.disc2)) / 100));
        const saved = Math.round(Math.max(0, v.mrp) - finalPrice);
        return {
          heroLabel: 'Final Payable Price',
          heroValue: fmtInr(finalPrice),
          metrics: [
            ['You Save', fmtInr(saved)],
            ['Effective Off', `${(v.mrp > 0 ? (saved / v.mrp) * 100 : 0).toFixed(1)}%`],
            ['Original MRP', fmtInr(v.mrp)]
          ],
          formula: `₹${fmtNum(v.mrp, 0)} × (1 − ${v.disc1}%) × (1 − ${v.disc2}%) = ${fmtInr(finalPrice)}.`
        };
      }
    },
    {
      id: 'tool-compound',
      region: 'intl',
      category: 'money',
      subCategory: 'Finance',
      icon: 'coins',
      title: 'Compound Interest Calculator',
      titleTe: 'చక్రవడ్డీ (Compound Interest)',
      desc: 'Calculate compound interest with monthly, quarterly, or yearly compounding.',
      descTe: 'నెలవారీ, త్రైమాసిక లేదా వార్షిక చక్రవడ్డీ లెక్క.',
      keywords: ['compound interest', 'ci', 'chakravaddi', 'చక్రవడ్డీ'],
      inputs: [
        { id: 'p', label: 'Principal (₹)', labelTe: 'అసలు (₹)', type: 'number', value: 100000, min: 0, presets: [50000, 100000, 500000] },
        { id: 'r', label: 'Annual Rate (%)', labelTe: 'వార్షిక వడ్డీ (%)', type: 'number', value: 10, min: 0, step: 0.5 },
        { id: 't', label: 'Time (Years)', labelTe: 'సంవత్సరాలు', type: 'number', value: 5, min: 0.5, step: 0.5 },
        { id: 'n', label: 'Compounding', labelTe: 'చక్రవడ్డీ విధానం', type: 'select', value: '4', options: [['1', 'Yearly (1×)'], ['4', 'Quarterly (4×)'], ['12', 'Monthly (12×)']] }
      ],
      calculate(v) {
        const freq = Number(v.n) || 1;
        const amt = Math.round(Math.max(0, v.p) * Math.pow(1 + Math.max(0, v.r) / (100 * freq), freq * Math.max(0, v.t)));
        const ci = amt - Math.max(0, v.p);
        return {
          heroLabel: 'Total Maturity Amount',
          heroValue: fmtInr(amt),
          metrics: [
            ['Compound Interest', fmtInr(ci)],
            ['Principal', fmtInr(v.p)],
            ['Compounding', `${freq}× / yr`]
          ],
          formula: `A = P(1 + r/n)^(nt) = ₹${fmtNum(v.p, 0)} × (1 + ${v.r}%/${freq})^(${freq}×${v.t}) = ${fmtInr(amt)}.`
        };
      }
    },
    {
      id: 'tool-crop-calendar',
      region: 'telangana',
      category: 'farm',
      subCategory: 'Agri Planner',
      icon: 'calendar',
      title: 'Crop Sowing-to-Harvest Calendar',
      titleTe: 'పంట విత్తనం నుండి కోత క్యాలెండర్',
      desc: 'Sowing date to nursery, fertilizer windows (20d/45d), irrigation stages & harvest date.',
      descTe: 'విత్తన తేదీ నుండి నారుమడి, ఎరువుల దశలు (20/45 రోజులు), నీటి తడులు & కోత తేదీ.',
      keywords: ['crop calendar', 'sowing', 'harvest', 'paddy', 'cotton', 'పంట క్యాలెండర్'],
      inputs: [
        { id: 'crop', label: 'Crop', labelTe: 'పంట', type: 'select', value: 'paddy', options: [['paddy', 'Paddy (130 Days)'], ['cotton', 'Bt Cotton (165 Days)'], ['mirchi', 'Mirchi / Chilli (180 Days)'], ['maize', 'Maize (110 Days)'], ['redgram', 'Red Gram / Tur (160 Days)'], ['groundnut', 'Groundnut (115 Days)']] },
        { id: 'sowDate', label: 'Sowing / Nursery Date', labelTe: 'విత్తన తేదీ', type: 'date', value: new Date().toISOString().slice(0, 10) }
      ],
      calculate(v) {
        const durations = { paddy: 130, cotton: 165, mirchi: 180, maize: 110, redgram: 160, groundnut: 115 };
        const days = durations[v.crop] || 130;
        const base = v.sowDate ? new Date(v.sowDate) : new Date();
        const addDays = (d) => { const x = new Date(base); x.setDate(x.getDate() + d); return x.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); };
        return {
          heroLabel: 'Estimated Harvest Date',
          heroValue: addDays(days),
          metrics: [
            ['Nursery / Germination', addDays(v.crop === 'paddy' || v.crop === 'mirchi' ? 21 : 7)],
            ['1st Top-Dressing (20 Days)', addDays(20)],
            ['2nd Top-Dressing (45 Days)', addDays(45)],
            ['Peak Irrigation / Flowering', addDays(Math.round(days * 0.55))],
            ['Crop Duration', `${days} Days`]
          ],
          formula: `Sowing ${addDays(0)} + ${days} days = Harvest ${addDays(days)}.`
        };
      }
    },
    {
      id: 'tool-kusum-pump',
      region: 'india',
      category: 'farm',
      subCategory: 'Solar Subsidy',
      icon: 'sun',
      title: 'PM-KUSUM Solar Agri Pump Subsidy',
      titleTe: 'PM-KUSUM సోలార్ పంపు సబ్సిడీ',
      desc: 'Calculate 3–10 HP solar pump cost, 60%–90% subsidy, farmer share & diesel savings.',
      descTe: '3–10 HP సోలార్ పంపు ధర, 60%–90% సబ్సిడీ, రైతు వాటా & డీజిల్ ఆదా లెక్క.',
      keywords: ['kusum', 'solar pump', 'subsidy', 'irrigation', 'సోలార్ పంపు'],
      inputs: [
        { id: 'hp', label: 'Pump Capacity', labelTe: 'పంపు సామర్థ్యం', type: 'select', value: '5', options: [['3', '3 HP Solar Pump'], ['5', '5 HP Solar Pump'], ['7.5', '7.5 HP Solar Pump'], ['10', '10 HP Solar Pump']] },
        { id: 'subPct', label: 'Total Subsidy (%)', labelTe: 'మొత్తం సబ్సిడీ (%)', type: 'number', value: 60, min: 0, max: 95, presets: [60, 75, 90] },
        { id: 'dieselHrs', label: 'Diesel Pump Hours/Yr Saved', labelTe: 'ఆదా అయ్యే గంటలు/సం.', type: 'number', value: 600, min: 0 }
      ],
      calculate(v) {
        const costs = { '3': 210000, '5': 295000, '7.5': 415000, '10': 540000 };
        const totalCost = costs[String(v.hp)] || 295000;
        const pct = Math.min(95, Math.max(0, Number(v.subPct) || 60));
        const subsidyAmt = Math.round(totalCost * (pct / 100));
        const farmerShare = totalCost - subsidyAmt;
        const annualDieselSaved = Math.round((Number(v.dieselHrs) || 0) * 1.2 * 96);
        const paybackYears = annualDieselSaved > 0 ? (farmerShare / annualDieselSaved).toFixed(1) : '—';
        return {
          heroLabel: 'Farmer Contribution',
          heroValue: fmtInr(farmerShare),
          metrics: [
            ['Benchmark Pump Cost', fmtInr(totalCost)],
            [`Govt Subsidy (${pct}%)`, fmtInr(subsidyAmt)],
            ['Est. Annual Diesel Savings', fmtInr(annualDieselSaved)],
            ['Farmer Payback Period', `${paybackYears} Years`]
          ],
          formula: `Farmer Share = ${fmtInr(totalCost)} × (1 - ${pct}%) = ${fmtInr(farmerShare)}.`
        };
      }
    },
    {
      id: 'tool-compost-pit',
      region: 'telangana',
      category: 'farm',
      subCategory: 'Organic Inputs',
      icon: 'leaf',
      title: 'Vermicompost & Silage Pit Volume',
      titleTe: 'వర్మీకంపోస్ట్ & సైలేజ్ గుంట లెక్క',
      desc: 'Calculate pit volume (L × W × D ft), compost/silage metric tons & per-acre dosage.',
      descTe: 'గుంట కొలతల నుండి కంపోస్ట్/సైలేజ్ టన్నులు & ఎకరా మోతాదు.',
      keywords: ['compost', 'vermicompost', 'silage', 'manure', 'వర్మీకంపోస్ట్'],
      inputs: [
        { id: 'l', label: 'Pit Length (ft)', labelTe: 'పొడవు (అడుగులు)', type: 'number', value: 12, min: 1 },
        { id: 'w', label: 'Pit Width (ft)', labelTe: 'వెడల్పు (అడుగులు)', type: 'number', value: 4, min: 1 },
        { id: 'd', label: 'Pit Depth (ft)', labelTe: 'లోతు (అడుగులు)', type: 'number', value: 3, min: 1 },
        { id: 'type', label: 'Pit Type', labelTe: 'రకం', type: 'select', value: 'vermi', options: [['vermi', 'Vermicompost (~550 kg/m³)'], ['fym', 'Farmyard Manure (~650 kg/m³)'], ['silage', 'Maize Silage (~600 kg/m³)']] }
      ],
      calculate(v) {
        const cuFt = Math.max(0, v.l) * Math.max(0, v.w) * Math.max(0, v.d);
        const cuM = cuFt * 0.0283168;
        const density = v.type === 'fym' ? 650 : v.type === 'silage' ? 600 : 550;
        const kg = Math.round(cuM * density);
        const tons = (kg / 1000).toFixed(2);
        const acresCovered = (kg / 2000).toFixed(1);
        return {
          heroLabel: 'Estimated Output Weight',
          heroValue: `${tons} Tons (${fmtNum(kg, 0)} kg)`,
          metrics: [
            ['Pit Volume', `${fmtNum(cuFt, 1)} cu.ft (${cuM.toFixed(2)} m³)`],
            ['Est. Acres Covered (@ 2t/ac)', `${acresCovered} Acres`],
            ['50 kg Bags Equivalent', `${Math.round(kg / 50)} Bags`]
          ],
          formula: `Volume = ${v.l}×${v.w}×${v.d} ft³ = ${cuM.toFixed(2)} m³ × ${density} kg/m³ = ${tons} Tons.`
        };
      }
    },
    {
      id: 'tool-ppf-nps',
      region: 'india',
      category: 'money',
      subCategory: 'Tax-Free & Pension',
      icon: 'shield',
      title: 'PPF (15-Yr) & NPS Pension Planner',
      titleTe: 'PPF (15 సం.) & NPS పెన్షన్ ప్లానర్',
      desc: 'Compare 15-year PPF tax-free corpus and NPS 60% lump sum + 40% monthly pension.',
      descTe: '15 ఏళ్ల PPF మొత్తం మరియు NPS 60% నగదు + 40% నెలవారీ పెన్షన్.',
      keywords: ['ppf', 'nps', 'pension', 'retirement', 'పెన్షన్'],
      inputs: [
        { id: 'monthly', label: 'Monthly Investment (₹)', labelTe: 'నెలవారీ పొదుపు (₹)', type: 'number', value: 5000, min: 500, presets: [2500, 5000, 12500] },
        { id: 'years', label: 'Tenure (Years)', labelTe: 'కాలపరిమితి (సం.)', type: 'number', value: 15, min: 15, max: 40, presets: [15, 20, 25, 30] },
        { id: 'npsRate', label: 'NPS Expected Return (%)', labelTe: 'NPS రాబడి (%)', type: 'number', value: 10, min: 6, max: 14, step: 0.5 }
      ],
      calculate(v) {
        const yrAmt = Math.max(0, v.monthly) * 12;
        const yrs = Math.max(15, Number(v.years) || 15);
        const ppfRate = 0.071;
        let ppfCorpus = 0;
        for (let y = 0; y < yrs; y++) ppfCorpus = (ppfCorpus + yrAmt) * (1 + ppfRate);
        const rM = (Number(v.npsRate) || 10) / 1200;
        const nM = yrs * 12;
        const npsCorpus = Math.round(v.monthly * ((Math.pow(1 + rM, nM) - 1) / rM) * (1 + rM));
        const npsLump = Math.round(npsCorpus * 0.6);
        const npsAnnuity = Math.round(npsCorpus * 0.4);
        const monthlyPension = Math.round((npsAnnuity * 0.062) / 12);
        return {
          heroLabel: `PPF Corpus (${yrs} Yrs @ 7.1%)`,
          heroValue: fmtInr(Math.round(ppfCorpus)),
          metrics: [
            ['Total Invested', fmtInr(yrAmt * yrs)],
            ['NPS Total Corpus', fmtInr(npsCorpus)],
            ['NPS 60% Tax-Free Lump Sum', fmtInr(npsLump)],
            ['NPS 40% Est. Monthly Pension', `${fmtInr(monthlyPension)} / mo`]
          ],
          formula: `PPF @ 7.1% p.a. over ${yrs}y = ${fmtInr(Math.round(ppfCorpus))}; NPS @ ${v.npsRate}% = ${fmtInr(npsCorpus)}.`
        };
      }
    },
    {
      id: 'tool-cagr',
      region: 'intl',
      category: 'money',
      subCategory: 'Returns',
      icon: 'chart',
      title: 'Lump Sum & CAGR Return Calculator',
      titleTe: 'లంప్‌సమ్ & CAGR రాబడి లెక్క',
      desc: 'Calculate annualized CAGR %, absolute gain, and total return % for land, gold, or funds.',
      descTe: 'భూమి, బంగారం లేదా మ్యూచువల్ ఫండ్స్ వార్షిక CAGR % రాబడి.',
      keywords: ['cagr', 'return', 'lump sum', 'growth', 'రాబడి'],
      inputs: [
        { id: 'startVal', label: 'Initial Investment (₹)', labelTe: 'ప్రారంభ పెట్టుబడి (₹)', type: 'number', value: 100000, min: 1, presets: [50000, 100000, 500000] },
        { id: 'endVal', label: 'Final / Current Value (₹)', labelTe: 'ప్రస్తుత విలువ (₹)', type: 'number', value: 250000, min: 1 },
        { id: 'years', label: 'Holding Period (Years)', labelTe: 'సంవత్సరాలు', type: 'number', value: 5, min: 0.25, step: 0.25, presets: [3, 5, 10] }
      ],
      calculate(v) {
        const s = Math.max(1, Number(v.startVal) || 1);
        const e = Math.max(0, Number(v.endVal) || 0);
        const y = Math.max(0.1, Number(v.years) || 1);
        const cagr = (Math.pow(e / s, 1 / y) - 1) * 100;
        const absGain = e - s;
        const totalPct = (absGain / s) * 100;
        return {
          heroLabel: 'Annualized Return (CAGR)',
          heroValue: `${cagr.toFixed(2)}% p.a.`,
          metrics: [
            ['Absolute Gain / Loss', fmtInr(absGain)],
            ['Total Return (%)', `${totalPct.toFixed(1)}%`],
            ['Wealth Multiplier', `${(e / s).toFixed(2)}×`]
          ],
          formula: `CAGR = ((${fmtNum(e, 0)} / ${fmtNum(s, 0)})^(1/${y}) - 1) × 100 = ${cagr.toFixed(2)}%.`
        };
      }
    },
    {
      id: 'tool-pmfby-insurance',
      region: 'telangana',
      category: 'farm',
      subCategory: 'Schemes & Credit',
      icon: 'scheme',
      title: 'PMFBY Crop Insurance & Claim Estimator',
      titleTe: 'PMFBY పంట బీమా ప్రీమియం & క్లెయిమ్',
      desc: 'Calculate Kharif (2%), Rabi (1.5%) & Commercial (5%) PMFBY farmer premium and yield shortfall claim.',
      descTe: 'ఖరీఫ్ (2%), రబీ (1.5%) & వాణిజ్య పంటల (5%) PMFBY పంట బీమా ప్రీమియం మరియు నష్టపరిహారం.',
      keywords: ['pmfby', 'crop insurance', 'fasal bima', 'claim', 'బీమా', 'పంట బీమా'],
      inputs: [
        { id: 'acres', label: 'Insured Area (Acres)', labelTe: 'బీమా విస్తీర్ణం (ఎకరాలు)', type: 'number', value: 3, min: 0.25, step: 0.25, presets: [1, 2, 5, 10] },
        { id: 'sumPerAcre', label: 'Sum Insured per Acre (₹)', labelTe: 'ఎకరాకు బీమా మొత్తం (₹)', type: 'number', value: 45000, min: 1000, step: 1000, presets: [35000, 45000, 75000] },
        { id: 'seasonCap', label: 'Season Cap Rate', labelTe: 'సీజన్ ప్రీమియం రేటు', type: 'select', value: '2', options: [['2', 'Kharif Food/Oilseeds (Max 2%)'], ['1.5', 'Rabi Food/Oilseeds (Max 1.5%)'], ['5', 'Annual Commercial / Cotton / Chilli (Max 5%)']] },
        { id: 'actuarial', label: 'Actuarial Rate (%)', labelTe: 'యాక్చురియల్ రేటు (%)', type: 'number', value: 8, min: 0.5, step: 0.5 },
        { id: 'shortfallPct', label: 'Assumed Yield Shortfall (%)', labelTe: 'దిగుబడి నష్టం అంచనా (%)', type: 'number', value: 40, min: 0, max: 100, step: 5 }
      ],
      calculate(v) {
        const ac = Math.max(0, v.acres);
        const si = ac * Math.max(0, v.sumPerAcre);
        const capPct = Math.max(0, Number(v.seasonCap) || 2);
        const actPct = Math.max(capPct, v.actuarial);
        const farmerPct = Math.min(capPct, actPct);
        const farmerPrem = si * (farmerPct / 100);
        const totalActPrem = si * (actPct / 100);
        const govtSubsidy = Math.max(0, totalActPrem - farmerPrem);
        const lossPct = Math.min(100, Math.max(0, v.shortfallPct));
        const estClaim = si * (lossPct / 100);
        return {
          heroLabel: 'Farmer Premium Share (Statutory Cap)',
          heroValue: fmtInr(farmerPrem),
          metrics: [
            ['Total Sum Insured', fmtInr(si)],
            ['Govt Premium Subsidy Share', fmtInr(govtSubsidy)],
            [`Est. Claim @ ${lossPct.toFixed(0)}% Shortfall`, fmtInr(estClaim)],
            ['Effective Farmer Rate', `${farmerPct.toFixed(1)}%`]
          ],
          formula: `Sum Insured = ${ac} Ac × ${fmtInr(v.sumPerAcre)} = ${fmtInr(si)}. Farmer pays capped ${farmerPct}% = ${fmtInr(farmerPrem)}; Central/State pay remaining ${fmtInr(govtSubsidy)}.`
        };
      }
    },
    {
      id: 'tool-cgpa-marks',
      region: 'india',
      category: 'sci',
      subCategory: 'Education',
      icon: 'grid',
      title: 'CGPA / SGPA to Percentage & Marks',
      titleTe: 'CGPA నుండి శాతం (%) & మార్కుల లెక్క',
      desc: 'Convert 10-point CGPA/SGPA (JNTU, Osmania, CBSE) or raw marks to exact percentage and division.',
      descTe: 'JNTU, ఉస్మానియా, CBSE 10-పాయింట్ CGPA మరియు మార్కుల శాతం లెక్కింపు.',
      keywords: ['cgpa', 'sgpa', 'percentage', 'marks', 'jntu', 'osmania', 'cbse', 'education'],
      inputs: [
        { id: 'mode', label: 'Input Type', labelTe: 'లెక్కింపు రకం', type: 'select', value: 'jntu', options: [['jntu', 'CGPA — Telangana JNTU / OU ((CGPA - 0.5) × 10)'], ['cbse', 'CGPA — CBSE / NCERT (CGPA × 9.5)'], ['std10', 'CGPA — Direct 10-Point (CGPA × 10)'], ['marks', 'Raw Marks (Obtained / Max Marks)']] },
        { id: 'cgpa', label: 'CGPA / SGPA (0 - 10)', labelTe: 'CGPA / SGPA స్కోరు', type: 'number', value: 8.4, min: 0, max: 10, step: 0.1 },
        { id: 'obt', label: 'Obtained Marks (Marks Mode)', labelTe: 'వచ్చిన మార్కులు', type: 'number', value: 495, min: 0 },
        { id: 'max', label: 'Maximum Marks (Marks Mode)', labelTe: 'మొత్తం మార్కులు', type: 'number', value: 600, min: 1 }
      ],
      calculate(v) {
        let pct = 0;
        if (v.mode === 'marks') {
          const mx = Math.max(1, v.max);
          pct = (Math.min(mx, Math.max(0, v.obt)) / mx) * 100;
        } else if (v.mode === 'cbse') {
          pct = Math.min(10, Math.max(0, v.cgpa)) * 9.5;
        } else if (v.mode === 'std10') {
          pct = Math.min(10, Math.max(0, v.cgpa)) * 10;
        } else {
          pct = Math.max(0, (Math.min(10, Math.max(0, v.cgpa)) - 0.5) * 10);
        }
        const grade = pct >= 75 ? 'Distinction' : pct >= 60 ? 'First Class' : pct >= 50 ? 'Second Class' : pct >= 35 ? 'Pass' : 'Below Pass (<35%)';
        return {
          heroLabel: 'Converted Percentage',
          heroValue: `${pct.toFixed(2)}%`,
          metrics: [
            ['Classification', grade],
            ['Equivalent Marks (out of 1000)', `${Math.round(pct * 10)} / 1000`],
            ['Formula Basis', v.mode.toUpperCase()]
          ],
          formula: v.mode === 'marks'
            ? `Percentage = (${Math.max(0, v.obt)} / ${Math.max(1, v.max)}) × 100 = ${pct.toFixed(2)}%.`
            : `Converted Percentage = ${pct.toFixed(2)}% (${grade}).`
        };
      }
    },
    {
      id: 'tool-ev-vs-petrol',
      region: 'india',
      category: 'conv',
      subCategory: 'Transport & Energy',
      icon: 'zap',
      title: 'EV vs Petrol Vehicle Running Cost',
      titleTe: 'ఎలక్ట్రిక్ వాహనం (EV) vs పెట్రోల్ ఖర్చు',
      desc: 'Compare electric scooter/car charging cost vs petrol per km, monthly spend, and 5-year savings.',
      descTe: 'EV ఛార్జింగ్ ఖర్చు vs పెట్రోల్ వాహనం కిలోమీటర్ ఖర్చు మరియు వార్షిక పొదుపు.',
      keywords: ['ev', 'electric vehicle', 'petrol', 'charging', 'scooter', 'mileage savings'],
      inputs: [
        { id: 'dailyKm', label: 'Daily Distance (km)', labelTe: 'రోజువారీ దూరం (km)', type: 'number', value: 40, min: 1, presets: [20, 40, 60, 100] },
        { id: 'batKwh', label: 'EV Battery Capacity (kWh)', labelTe: 'EV బ్యాటరీ సామర్థ్యం (kWh)', type: 'number', value: 3.4, min: 0.5, step: 0.1 },
        { id: 'evRange', label: 'EV Real Range / Charge (km)', labelTe: 'ఫుల్ ఛార్జ్ రేంజ్ (km)', type: 'number', value: 110, min: 10, step: 5 },
        { id: 'unitCost', label: 'Electricity Tariff (₹/kWh Unit)', labelTe: 'కరెంటు యూనిట్ ధర (₹)', type: 'number', value: 7.5, min: 0, step: 0.5 },
        { id: 'petrolPrice', label: 'Petrol Price (₹/Liter)', labelTe: 'పెట్రోల్ ధర (₹/లీటర్)', type: 'number', value: 108, min: 1 },
        { id: 'petrolMileage', label: 'Petrol Vehicle Mileage (km/L)', labelTe: 'పెట్రోల్ మైలేజ్ (km/L)', type: 'number', value: 45, min: 1 }
      ],
      calculate(v) {
        const distYr = Math.max(0, v.dailyKm) * 365;
        const evFullCost = Math.max(0, v.batKwh) * Math.max(0, v.unitCost);
        const evPerKm = evFullCost / Math.max(1, v.evRange);
        const petrolPerKm = Math.max(0, v.petrolPrice) / Math.max(1, v.petrolMileage);
        const annualSavings = (petrolPerKm - evPerKm) * distYr;
        return {
          heroLabel: 'Estimated Annual Fuel Savings (EV)',
          heroValue: fmtInr(annualSavings),
          metrics: [
            ['EV Cost per km', `₹${evPerKm.toFixed(2)} / km`],
            ['Petrol Cost per km', `₹${petrolPerKm.toFixed(2)} / km`],
            ['Monthly Savings', fmtInr(annualSavings / 12)],
            ['5-Year Fuel Savings', fmtInr(annualSavings * 5)]
          ],
          formula: `EV = (${v.batKwh} kWh × ₹${v.unitCost}) / ${Math.max(1, v.evRange)} km = ₹${evPerKm.toFixed(2)}/km vs Petrol = ₹${v.petrolPrice} / ${Math.max(1, v.petrolMileage)} = ₹${petrolPerKm.toFixed(2)}/km.`
        };
      }
    }
  ];

  function injectExtraCards() {
    const isTe = global.STATE?.lang === 'te';
    const grids = {
      telangana: document.querySelector('.dashboard-category[data-region-group="telangana"] .tools-grid'),
      india: document.querySelector('.dashboard-category[data-region-group="india"] .tools-grid'),
      intl: document.querySelector('.dashboard-category[data-region-group="intl"] .tools-grid')
    };
    for (const calc of CALCULATORS) {
      const targetGrid = grids[calc.region] || grids.india;
      if (!targetGrid) continue;
      let card = targetGrid.querySelector(`.tool-card[data-open="${calc.id}"]`);
      if (!card) {
        card = document.createElement('div');
        card.className = 'tool-card';
        card.setAttribute('data-open', calc.id);
        card.setAttribute('data-cat', calc.category || 'conv');
        card.setAttribute('data-subcat', calc.subCategory || '');
        card.setAttribute('data-keywords', (calc.keywords || []).join(' '));
        const slug = (global.AGRO_SEO_ROUTES && global.AGRO_SEO_ROUTES[calc.id]) || calc.id.replace(/^tool-/, '');
        card.innerHTML = `
          <div class="tool-card-icon tool-svg-badge"></div>
          <div class="tool-card-info">
            <h4></h4>
            <p></p>
          </div>
          <a href="/${slug}" class="arrow-indicator" data-open="${calc.id}" aria-label="Open ${calc.title}">➔</a>
        `;
        targetGrid.appendChild(card);
      } else {
        card.setAttribute('data-cat', calc.category || 'conv');
      }
      const iconBox = card.querySelector('.tool-card-icon, .tool-icon');
      if (iconBox && global.AgroIcons) {
        iconBox.innerHTML = global.AgroIcons.render(calc.icon || 'calc', { size: 22 });
        iconBox.dataset.svgInjected = '1';
      }
      card.querySelector('h4').textContent = isTe ? calc.titleTe : calc.title;
      card.querySelector('p').textContent = isTe ? calc.descTe : calc.desc;
    }
  }

  const EXTRA_TE_MAP = {
    'Total Benefit': 'మొత్తం ప్రయోజనం',
    'Total Storage + Settlement': 'మొత్తం నిల్వ + సెటిల్‌మెంట్',
    'Tax-Free Maturity Value': 'పన్ను రహిత మెచ్యూరిటీ విలువ',
    'Estimated EPF Corpus': 'అంచనా EPF నిధి',
    'Estimated Monthly Pension': 'అంచనా నెలవారీ పెన్షన్',
    'Future Value': 'భవిష్యత్ విలువ',
    'Step-Up SIP Corpus': 'స్టెప్-అప్ SIP నిధి',
    'Remaining Final Balance': 'మిగిలిన తుది బ్యాలెన్స్',
    'Exempt HRA (Tax-Free)': 'పన్ను మినహాయింపు HRA',
    'Annualized CAGR': 'వార్షిక వృద్ధి రేటు (CAGR)',
    'Cement Required': 'అవసరమైన సిమెంట్',
    'Total Steel Weight': 'మొత్తం స్టీల్ బరువు',
    'Estimated Backup Time': 'అంచనా బ్యాకప్ సమయం',
    'Recommended AC Capacity': 'సిఫార్సు చేసిన AC సామర్థ్యం',
    'Annual Harvestable Water': 'వార్షిక వర్షపు నీటి సేకరణ',
    'Binary & Roman Equivalent': 'బైనరీ & రోమన్ విలువలు',
    'Equal Share Per Person': 'ఒక్కొక్కరి సమాన వాటా',
    'Final Payable Price': 'చెల్లించాల్సిన తుది ధర',
    'Total Maturity Amount': 'మొత్తం మెచ్యూరిటీ మొత్తం',
    'Estimated Harvest Date': 'అంచనా కోత తేదీ',
    'Farmer Contribution': 'రైతు వాటా ఖర్చు',
    'Estimated Output Weight': 'అంచనా ఉత్పత్తి బరువు',
    'Annualized Return (CAGR)': 'వార్షిక రాబడి (CAGR)',
    'Farmer Premium Share (Statutory Cap)': 'రైతు ప్రీమియం వాటా (గరిష్ట పరిమితి)',
    'Converted Percentage': 'మార్చిన శాతం (%)',
    'Estimated Annual Fuel Savings (EV)': 'అంచనా వార్షిక ఇంధన ఆదా (EV)',
    'Land Area': 'భూమి విస్తీర్ణం',
    'Rythu Bharosa': 'రైతు భరోసా',
    'Fine Paddy Bonus': 'సన్న వరి బోనస్',
    'Total Weight': 'మొత్తం బరువు',
    'Storage Rent': 'నిల్వ అద్దె',
    'Hamali + Loan Int.': 'హమాలీ + రుణ వడ్డీ',
    'New Regime Tax': 'కొత్త విధానం పన్ను',
    'Old Regime Tax': 'పాత విధానం పన్ను',
    'Effective Rate': 'నికర పన్ను రేటు',
    'Total Invested': 'మొత్తం పెట్టుబడి',
    'Total Interest': 'మొత్తం వడ్డీ',
    'Tenure': 'కాలపరిమితి',
    'Total Corpus': 'మొత్తం నిధి',
    'Total Contribution': 'మొత్తం జమ',
    'Interest Earned': 'వచ్చిన వడ్డీ',
    'Emp + Empr': 'ఉద్యోగి + సంస్థ వాటా',
    'Lump-Sum (Tax-Free)': 'పన్ను రహిత లంప్-సమ్',
    'Annuity Corpus': 'యాన్యుటీ (పెన్షన్) నిధి',
    'Invested': 'పెట్టుబడి',
    'Est. Returns': 'అంచనా రాబడి',
    'Multiplier': 'పెట్టుబడి రెట్లు',
    'Wealth Gain': 'సంపద వృద్ధి',
    'Final Yr SIP': 'చివరి ఏడాది SIP',
    'Initial Corpus': 'ప్రారంభ నిధి',
    'Total Withdrawn': 'మొత్తం ఉపసంహరణ',
    'Duration': 'వ్యవధి',
    'Taxable HRA': 'పన్ను వర్తించే HRA',
    'Rent - 10% Basic': 'అద్దె - 10% బేసిక్',
    'City Cap': 'నగర పరిమితి',
    'Monthly Basic+DA': 'నెలవారీ బేసిక్+DA',
    'Service Years': 'సర్వీసు సంవత్సరాలు',
    'Tax-Free Limit': 'పన్ను మినహాయింపు పరిమితి',
    'SGB Final Value': 'SGB తుది విలువ',
    'Physical Gold Value': 'భౌతిక బంగారం విలువ',
    'SGB 2.5% Interest': 'SGB 2.5% వడ్డీ',
    'Break-Even Sales': 'బ్రేక్-ఈవెన్ అమ్మకాలు',
    'Margin / Unit': 'యూనిట్ లాభం',
    'Margin %': 'లాభ శాతం %',
    'Total ROI': 'మొత్తం రాబడి (ROI)',
    'Net Gain': 'నికర లాభం',
    'Multiple': 'గుణిజం',
    'Net Area': 'నికర విస్తీర్ణం',
    'Sand (CFT)': 'ఇసుక (CFT)',
    'Dry Mortar': 'పొడి మోర్టార్',
    'Quintals / Tons': 'క్వింటాళ్లు / టన్నులు',
    'Est. Cost': 'అంచనా ఖర్చు',
    'Weight / Meter': 'మీటరుకు బరువు',
    'Total Load': 'మొత్తం లోడ్',
    'Recommended VA': 'సిఫార్సు చేసిన VA',
    'Usable Energy': 'వినియోగ శక్తి',
    'Room Area': 'గది విస్తీర్ణం',
    'Est. Monthly Bill': 'అంచనా నెలవారీ బిల్లు',
    'Calculated Load': 'లెక్కించిన లోడ్',
    'Roof Area': 'పైకప్పు విస్తీర్ణం',
    'Tankers (10k L)': 'ట్యాంకర్లు (10 వేల లీ.)',
    'Efficiency': 'సామర్థ్యం',
    'Offer A Total': 'ఆఫర్ A మొత్తం',
    'Offer B Total': 'ఆఫర్ B మొత్తం',
    'Net Savings': 'నికర ఆదా',
    'Simplified Ratio': 'సరళీకృత నిష్పత్తి',
    'Decimal Value': 'దశాంశ విలువ',
    'Percentage': 'శాతం (%)',
    'Hexadecimal': 'హెక్సాడెసిమల్',
    'Octal': 'ఆక్టల్',
    'Roman Numeral': 'రోమన్ సంఖ్య',
    'Total Group Spend': 'మొత్తం గ్రూప్ ఖర్చు',
    'Person 1 Balance': '1వ వ్యక్తి బ్యాలెన్స్',
    'Person 2 Balance': '2వ వ్యక్తి బ్యాలెన్స్',
    'You Save': 'మీ ఆదా',
    'Effective Off': 'నికర తగ్గింపు',
    'Original MRP': 'అసలు MRP ధర',
    'Compound Interest': 'చక్రవడ్డీ',
    'Principal': 'అసలు',
    'Compounding': 'చక్రవడ్డీ లెక్క',
    'Nursery / Germination': 'నారు / మొలకెత్తు దశ',
    '1st Top-Dressing (20 Days)': '1వ ఎరువు దశ (20 రోజులు)',
    '2nd Top-Dressing (45 Days)': '2వ ఎరువు దశ (45 రోజులు)',
    'Peak Irrigation / Flowering': 'పూత / కీలక నీటి దశ',
    'Crop Duration': 'పంట కాలం',
    'Benchmark Pump Cost': 'బెంచ్‌మార్క్ పంపు ధర',
    'Est. Annual Diesel Savings': 'వార్షిక డీజిల్ ఆదా',
    'Farmer Payback Period': 'పెట్టుబడి తిరిగి వచ్చే కాలం',
    'Pit Volume': 'గుంట పరిమాణం',
    'Est. Acres Covered (@ 2t/ac)': 'సరిపడే ఎకరాలు (@ 2ట/ఎ)',
    '50 kg Bags Equivalent': '50 కిలోల బస్తాలు',
    'NPS Total Corpus': 'NPS మొత్తం నిధి',
    'NPS 60% Tax-Free Lump Sum': 'NPS 60% పన్ను రహిత మొత్తం',
    'NPS 40% Est. Monthly Pension': 'NPS 40% అంచనా నెలవారీ పెన్షన్',
    'Absolute Gain / Loss': 'నికర లాభం / నష్టం',
    'Total Return (%)': 'మొత్తం రాబడి (%)',
    'Wealth Multiplier': 'సంపద రెట్లు',
    'Total Sum Insured': 'మొత్తం బీమా విలువ',
    'Govt Premium Subsidy Share': 'ప్రభుత్వ ప్రీమియం సబ్సిడీ వాటా',
    'Effective Farmer Rate': 'రైతు ప్రీమియం రేటు',
    'Classification': 'గ్రేడ్ / వర్గీకరణ',
    'Equivalent Marks (out of 1000)': 'సమాన మార్కులు (1000కి)',
    'Formula Basis': 'సూత్ర ఆధారం',
    'EV Cost per km': 'EV ఖర్చు / కి.మీ',
    'Petrol Cost per km': 'పెట్రోల్ ఖర్చు / కి.మీ',
    'Monthly Savings': 'నెలవారీ ఆదా',
    '5-Year Fuel Savings': '5-ఏళ్ళ ఇంధన ఆదా'
  };

  function trExtraLabel(label, isTe) {
    if (!isTe || !label) return label;
    if (EXTRA_TE_MAP[label]) return EXTRA_TE_MAP[label];
    return String(label)
      .replace(/^Govt Subsidy \(/, 'ప్రభుత్వ సబ్సిడీ (')
      .replace(/^Est\. Claim @ (.+) Shortfall$/, 'అంచనా బీమా క్లెయిమ్ ($1 నష్టానికి)')
      .replace(/^PPF Corpus \((.+) Yrs @ 7\.1%\)$/, 'PPF నిధి ($1 సం. @ 7.1%)')
      .replace(/ Saves /, ' ఆదా: ');
  }

  function renderExtraCalculator(calc, container, isTe) {
    const esc = global.escapeHtml || ((s) => String(s ?? ''));
    const state = {};
    calc.inputs.forEach((inp) => {
      state[inp.id] = (inp.type === 'select' || inp.type === 'date' || inp.type === 'text') ? inp.value : Number(inp.value);
    });

    const inputsHtml = calc.inputs.map((inp) => {
      const lbl = isTe ? inp.labelTe : inp.label;
      if (inp.type === 'select') {
        return `
          <div class="form-group">
            <label for="ex-${inp.id}">${esc(lbl)}</label>
            <select id="ex-${inp.id}" class="select-control">
              ${inp.options.map(([val, txt]) => `<option value="${esc(val)}" ${String(val) === String(inp.value) ? 'selected' : ''}>${esc(txt)}</option>`).join('')}
            </select>
          </div>
        `;
      }
      if (inp.type === 'date' || inp.type === 'text') {
        return `
          <div class="form-group">
            <label for="ex-${inp.id}">${esc(lbl)}</label>
            <input type="${inp.type}" id="ex-${inp.id}" class="form-control" value="${esc(inp.value || '')}">
          </div>
        `;
      }
      const presetsHtml = Array.isArray(inp.presets)
        ? `<div class="preset-row">${inp.presets.map((p) => `<button type="button" class="preset-pill" data-ex-preset="${inp.id}" data-ex-val="${p}">${fmtNum(p, 0)}</button>`).join('')}</div>`
        : '';
      return `
        <div class="form-group">
          <label for="ex-${inp.id}">${esc(lbl)}</label>
          <input type="number" inputmode="decimal" id="ex-${inp.id}" class="form-control" value="${inp.value}" ${inp.min !== undefined ? `min="${inp.min}"` : ''} ${inp.max !== undefined ? `max="${inp.max}"` : ''} ${inp.step !== undefined ? `step="${inp.step}"` : ''}>
          ${presetsHtml}
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${esc(isTe ? calc.titleTe : calc.title)}</h3>
          <p>${esc(isTe ? calc.descTe : calc.desc)}</p>
        </div>
        <div class="form-grid-2">${inputsHtml}</div>
        <div class="output-card" id="ex-output" style="display:flex; margin-top:1.1rem;">
          <div class="output-hero">
            <span class="output-hero-label" id="ex-hero-lbl"></span>
            <span class="output-hero-val" id="ex-hero-val"></span>
          </div>
          <div class="output-breakdown-grid" id="ex-metrics"></div>
          <div class="formula-explain-box" id="ex-formula"></div>
          <div class="result-export-bar">
            <button type="button" class="btn-export-pill" id="ex-save">${global.AgroIcons ? global.AgroIcons.render('save', { size: 15 }) : ''} ${isTe ? 'సేవ్' : 'Save Record'}</button>
            <button type="button" class="btn-export-pill" id="ex-copy">${global.AgroIcons ? global.AgroIcons.render('copy', { size: 15 }) : ''} ${isTe ? 'కాపీ' : 'Copy Receipt'}</button>
            <button type="button" class="btn-export-pill" id="ex-wa">${global.AgroIcons ? global.AgroIcons.render('share', { size: 15 }) : ''} WhatsApp</button>
            <button type="button" class="btn-export-pill" id="ex-pdf">${global.AgroIcons ? global.AgroIcons.render('file-text', { size: 15 }) : ''} PDF</button>
            <button type="button" class="btn-export-pill" id="ex-xls">${global.AgroIcons ? global.AgroIcons.render('table', { size: 15 }) : ''} Excel</button>
          </div>
        </div>
      </div>
    `;

    const recompute = () => {
      calc.inputs.forEach((inp) => {
        const el = document.getElementById(`ex-${inp.id}`);
        if (!el) return;
        state[inp.id] = (inp.type === 'select' || inp.type === 'date' || inp.type === 'text') ? el.value : (parseFloat(el.value) || 0);
      });
      const res = calc.calculate(state);
      const heroLabelText = trExtraLabel(res.heroLabel, isTe);
      const metricRows = (res.metrics || []).map(([k, v]) => [trExtraLabel(k, isTe), v]);
      document.getElementById('ex-hero-lbl').textContent = heroLabelText;
      document.getElementById('ex-hero-val').textContent = res.heroValue;
      document.getElementById('ex-metrics').innerHTML = metricRows.map(([k, v]) => `
        <div class="breakdown-item">
          <span class="breakdown-label">${esc(k)}</span>
          <span class="breakdown-val">${esc(v)}</span>
        </div>
      `).join('');
      document.getElementById('ex-formula').innerHTML = `<strong>${isTe ? 'లెక్కింపు విధానం:' : 'Step-by-Step Breakdown:'}</strong> ${esc(res.formula)}`;

      const titleText = isTe ? (calc.titleTe || calc.title) : calc.title;
      const summary = `🌾 AgroCalc — ${titleText}\n${isTe ? 'ఫలితం' : 'Result'}: ${res.heroValue}\n${metricRows.map(([k, v]) => `${k}: ${v}`).join('\n')}`;
      document.getElementById('ex-save').onclick = () => global.saveHistory?.(titleText, res.heroValue);
      document.getElementById('ex-copy').onclick = () => global.copyText?.(summary);
      document.getElementById('ex-wa').onclick = () => global.shareWhatsApp?.(summary);
      document.getElementById('ex-pdf').onclick = async () => {
        if (!global.AgroExports && global.AgroLazy?.ensureExports) await global.AgroLazy.ensureExports().catch(() => {});
        if (!global.AgroExports) return;
        const blob = global.AgroExports.buildPdfBlob(titleText, isTe ? 'AgroCalc గణన రసీదు' : 'AgroCalc Calculation Receipt', [{ heading: heroLabelText, rows: metricRows }]);
        global.AgroExports.triggerDownload(blob, `${calc.id}.pdf`);
      };
      document.getElementById('ex-xls').onclick = async () => {
        if (!global.AgroExports && global.AgroLazy?.ensureExports) await global.AgroLazy.ensureExports().catch(() => {});
        if (!global.AgroExports) return;
        const blob = global.AgroExports.buildExcelBlob(calc.id, isTe ? ['వివరం', 'విలువ'] : ['Metric', 'Value'], metricRows);
        global.AgroExports.triggerDownload(blob, `${calc.id}.xls`);
      };
    };

    calc.inputs.forEach((inp) => {
      const el = document.getElementById(`ex-${inp.id}`);
      if (!el) return;
      el.addEventListener('input', recompute);
      el.addEventListener('change', recompute);
    });
    container.querySelectorAll('[data-ex-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-ex-preset');
        const val = btn.getAttribute('data-ex-val');
        const inp = document.getElementById(`ex-${id}`);
        if (inp) {
          inp.value = val;
          recompute();
        }
      });
    });

    recompute();
  }

  function hookOpenTool() {
    if (typeof global.openTool !== 'function' || global.openTool.__extraWrapped) return;
    const prevOpen = global.openTool;
    const byId = Object.fromEntries(CALCULATORS.map((c) => [c.id, c]));
    const wrapped = function (toolId) {
      const calc = byId[toolId];
      if (!calc) return prevOpen.apply(this, arguments);

      if (global.STATE) global.STATE.currentTool = toolId;
      ['view-dashboard', 'view-all-tools', 'view-farmers-news', 'view-platform'].forEach((vid) => {
        const el = document.getElementById(vid);
        if (el) { el.classList.remove('view-active'); el.classList.add('view-hidden'); }
      });
      const tv = document.getElementById('view-tool-detail');
      if (tv) { tv.classList.remove('view-hidden'); tv.classList.add('view-active'); }

      const isTe = global.STATE?.lang === 'te';
      const badge = document.getElementById('tool-view-category-badge') || document.getElementById('tool-cat-badge');
      if (badge) badge.textContent = calc.subCategory || (isTe ? calc.titleTe : calc.title);
      if (typeof document !== 'undefined') {
        document.title = `${isTe ? calc.titleTe : calc.title} — AgroCalc`;
      }
      const content = document.getElementById('tool-view-content');
      if (content) renderExtraCalculator(calc, content, isTe);
      if (typeof global.syncFocusedToolHeader === 'function') global.syncFocusedToolHeader(toolId, isTe ? calc.titleTe : calc.title);

      if (global.AgroCore?.enhanceOpenedTool) global.AgroCore.enhanceOpenedTool(toolId);
      if (global.AgroShell?.wrapToolIntoTwoPanel) global.AgroShell.wrapToolIntoTwoPanel(toolId);
      if (global.AgroShell?.recordRecentTool) global.AgroShell.recordRecentTool(toolId);
      try {
        const slug = toolId.replace(/^tool-/, '');
        const targetHash = `#/${slug}`;
        if (global.location?.hash !== targetHash && global.history?.pushState) {
          global.history.pushState({ toolId }, '', targetHash);
        }
      } catch {}
      if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });
    };
    wrapped.__extraWrapped = true;
    global.openTool = wrapped;
  }

  for (const calc of CALCULATORS) {
    const rawCalculate = calc.calculate;
    calc.calculate = function (inputState = {}) {
      const safeState = {};
      for (const inp of calc.inputs) {
        const raw = inputState?.[inp.id];
        if (inp.type === 'select' || inp.type === 'date' || inp.type === 'text') {
          safeState[inp.id] = raw ?? inp.value ?? '';
        } else {
          const n = Number(raw);
          safeState[inp.id] = Number.isFinite(n) ? n : 0;
        }
      }
      return rawCalculate.call(this, safeState);
    };
  }

  global.AgroExtraTools = {
    __fullLoaded: true,
    CALCULATORS,
    injectExtraCards,
    renderById: function (toolId, container, isTe) {
      const calc = CALCULATORS.find((c) => c.id === toolId);
      if (!calc || !container) return false;
      renderExtraCalculator(calc, container, isTe);
      return true;
    }
  };

  function boot() {
    injectExtraCards();
    hookOpenTool();
    global.AgroShell?.renderCategoryCards?.();
    global.AgroShell?.renderCategoryToolsView?.();
    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) langBtn.addEventListener('click', () => setTimeout(injectExtraCards, 30));
  }

  if (typeof document !== 'undefined') {
    injectExtraCards();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
