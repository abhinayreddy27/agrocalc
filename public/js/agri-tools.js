/**
 * AgroCalc 2.0 - Module 2: Expanded Agriculture Super Tools
 * Adds 5 dedicated farmer calculators without breaking any existing 71 tools:
 *  1. Seed Rate & Germination Calculator (tool-seed-rate)
 *  2. Irrigation & Crop Water Requirement (tool-irrigation)
 *  3. Crop Profit, Break-Even & Cost-Benefit (tool-crop-profit)
 *  4. Plant Population & Spacing Calculator (tool-plant-population)
 *  5. Agri Machinery & Farm Labour Expense Calculator (tool-machinery-labour)
 */
(function (global) {
  'use strict';

  const NEW_AGRI_CARDS = [
    {
      id: 'tool-seed-rate',
      icon: '🌾',
      bg: '#dcfce7',
      color: '#15803d',
      enName: 'Seed Rate & Germination Calculator',
      teName: 'విత్తన మోతాదు & మొలక శాతం',
      enDesc: 'Calculate exact kg/acre seed needed with germination %, row spacing & seed treatment.',
      teDesc: 'పంటల వారీగా ఎకరానికి కావాల్సిన విత్తనాలు, మొలక శాతం & విత్తన శుద్ధి మందు.'
    },
    {
      id: 'tool-irrigation',
      icon: '🚿',
      bg: '#e0f2fe',
      color: '#0369a1',
      enName: 'Irrigation & Crop Water Requirement',
      teName: 'నీటి పారుదల & మోటార్ రన్ టైమ్',
      enDesc: 'Crop water liters/day by soil & growth stage, drip vs flood savings & pump hours.',
      teDesc: 'నేల రకం, పంట దశ ఆధారంగా నీటి అవసరం, డ్రిప్ ఆదా & మోటార్ నడిచే గంటలు.'
    },
    {
      id: 'tool-crop-profit',
      icon: '💹',
      bg: '#fef3c7',
      color: '#b45309',
      enName: 'Crop Profit & Break-Even Estimator',
      teName: 'పంట లాభం & బ్రేక్-ఈవెన్ లెక్క',
      enDesc: 'Full seed-to-mandi input cost, net profit, break-even price/yield & ROI %.',
      teDesc: 'పెట్టుబడి ఖర్చులు, దిగుబడి ఆదాయం, నికర లాభం & బ్రేక్-ఈవెన్ ధర.'
    },
    {
      id: 'tool-plant-population',
      icon: '🌿',
      bg: '#dcfce7',
      color: '#166534',
      enName: 'Plant Population & Spacing Calculator',
      teName: 'మొక్కల సంఖ్య & వరుస దూరం',
      enDesc: 'Exact plants per acre, total seedlings with gap-filling % from row & plant spacing.',
      teDesc: 'వరుసల మధ్య, మొక్కల మధ్య దూరం ఆధారంగా ఎకరానికి పట్టే మొక్కల సంఖ్య.'
    },
    {
      id: 'tool-machinery-labour',
      icon: '👷',
      bg: '#ffedd5',
      color: '#c2410c',
      enName: 'Machinery & Farm Labour Expense',
      teName: 'యంత్రాలు & వ్యవసాయ కూలీ ఖర్చు',
      enDesc: 'Combine ploughing, harvester, sprayer & men/women labour wages with per-acre cost.',
      teDesc: 'దుక్కి, హార్వెస్టర్, స్ప్రే మరియు కూలీల రోజువారీ ఖర్చుల పూర్తి లెక్క.'
    }
  ];

  function injectAgriCards() {
    const tgGrid = document.querySelector('.dashboard-category[data-region-group="telangana"] .tools-grid');
    if (!tgGrid) return;
    const isTe = global.STATE?.lang === 'te';

    for (const tool of NEW_AGRI_CARDS) {
      let card = tgGrid.querySelector(`.tool-card[data-open="${tool.id}"]`);
      if (!card) {
        card = document.createElement('div');
        card.className = 'tool-card';
        card.setAttribute('data-open', tool.id);
        const slug = (global.AGRO_SEO_ROUTES && global.AGRO_SEO_ROUTES[tool.id]) || tool.id.replace(/^tool-/, '');
        card.innerHTML = `
          <div class="tool-card-icon" style="background:${tool.bg}; color:${tool.color};">${tool.icon}</div>
          <div class="tool-card-info">
            <h4></h4>
            <p></p>
          </div>
          <a href="/${slug}" class="arrow-indicator" data-open="${tool.id}" aria-label="Open ${tool.enName}">➔</a>
        `;
        tgGrid.appendChild(card);
      }
      card.querySelector('h4').textContent = isTe ? tool.teName : tool.enName;
      card.querySelector('p').textContent = isTe ? tool.teDesc : tool.enDesc;
    }

    if (typeof global.initFavorites === 'function') global.initFavorites();
    if (global.AgroCore) {
      global.AgroCore.updateHeroToolCount();
      global.AgroCore.renderRecentShelf();
    }
  }

  function renderSeedRateTool(container, isTe) {
    const CROPS = {
      paddy_tp: { name: 'Paddy (Transplanting)', baseKg: 25, stdGerm: 85, seedPrice: 65 },
      paddy_ds: { name: 'Paddy (Direct Seeded)', baseKg: 14, stdGerm: 85, seedPrice: 70 },
      cotton: { name: 'Cotton (Bt Packets)', baseKg: 0.9, stdGerm: 75, seedPrice: 1850 },
      maize: { name: 'Maize / Corn', baseKg: 8, stdGerm: 90, seedPrice: 280 },
      chilli: { name: 'Chilli / Mirchi', baseKg: 0.4, stdGerm: 75, seedPrice: 9500 },
      groundnut: { name: 'Groundnut (Pods/Kernel)', baseKg: 50, stdGerm: 80, seedPrice: 120 },
      redgram: { name: 'Red Gram (Kandi)', baseKg: 5, stdGerm: 80, seedPrice: 160 },
      soybean: { name: 'Soybean', baseKg: 30, stdGerm: 75, seedPrice: 95 }
    };

    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${isTe ? '🌾 విత్తన మోతాదు & మొలక శాతం కాలిక్యులేటర్' : '🌾 Seed Rate & Germination Calculator'}</h3>
          <p>${isTe ? 'ఎకరాలు/గుంటలు మరియు విత్తన మొలక శాతాన్ని బట్టి ఖచ్చితమైన విత్తన మోతాదు.' : 'Calculate exact seed quantity per acre & gunta adjusted for actual germination %.'}</p>
        </div>
        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'పంట రకం' : 'Select Crop'}</label>
            <select id="sr-crop" class="select-control">
              ${Object.entries(CROPS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'ఎకరాలు (Acres)' : 'Land Acres'}</label>
            <input type="number" id="sr-acres" class="form-control" value="2" min="0" step="0.25">
          </div>
          <div class="form-group">
            <label>${isTe ? 'గుంటలు (0-39)' : 'Extra Guntas (0-39)'}</label>
            <input type="number" id="sr-guntas" class="form-control" value="0" min="0" max="39">
          </div>
        </div>
        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'ఎకరాకు సాధారణ విత్తనం (KG)' : 'Base Seed Rate (kg/acre)'}</label>
            <input type="number" id="sr-base" class="form-control" value="25" step="0.1" min="0.1">
          </div>
          <div class="form-group">
            <label>${isTe ? 'మొలక శాతం (Germination %)' : 'Actual Germination (%)'}</label>
            <input type="number" id="sr-germ" class="form-control" value="85" min="30" max="100">
          </div>
          <div class="form-group">
            <label>${isTe ? 'కిలో విత్తన ధర (₹)' : 'Seed Price (₹ / kg)'}</label>
            <input type="number" id="sr-price" class="form-control" value="65" min="0">
          </div>
        </div>
        <button type="button" class="btn-calc-large" id="btn-run-sr">⚡ ${isTe ? 'విత్తన మోతాదు లెక్కించు' : 'Calculate Seed Requirement'}</button>
        <div id="sr-output" style="margin-top:1rem;"></div>
      </div>
    `;

    const cropEl = document.getElementById('sr-crop');
    cropEl.addEventListener('change', () => {
      const c = CROPS[cropEl.value];
      if (c) {
        document.getElementById('sr-base').value = c.baseKg;
        document.getElementById('sr-germ').value = c.stdGerm;
        document.getElementById('sr-price').value = c.seedPrice;
        run();
      }
    });

    function run() {
      const acres = (parseFloat(document.getElementById('sr-acres').value) || 0) + ((parseFloat(document.getElementById('sr-guntas').value) || 0) / 40);
      const base = parseFloat(document.getElementById('sr-base').value) || 0;
      const germ = Math.max(30, Math.min(100, parseFloat(document.getElementById('sr-germ').value) || 85));
      const price = parseFloat(document.getElementById('sr-price').value) || 0;
      const c = CROPS[cropEl.value] || CROPS.paddy_tp;
      if (acres <= 0) return;

      const adjPerAcre = base * (c.stdGerm / germ);
      const totalKg = adjPerAcre * acres;
      const totalCost = totalKg * price;
      const treatmentGm = totalKg * 2.5; // 2.5 g/kg Carbendazim/Thiram standard

      const out = document.getElementById('sr-output');
      out.innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${totalKg.toFixed(2)} KG</div>
          <div class="res-hero-sub">${acres.toFixed(2)} Acres • Adjusted @ ${germ}% Germination • Est. Cost ₹${Math.round(totalCost).toLocaleString('en-IN')}</div>
        </div>
        <div class="breakdown-table-card">
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'ఎకరాకు విత్తన మోతాదు' : 'Adjusted Seed / Acre'}</span><span class="breakdown-row-val">${adjPerAcre.toFixed(2)} kg</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'మొత్తం విత్తన పరిమాణం' : 'Total Seed Quantity'}</span><span class="breakdown-row-val">${totalKg.toFixed(2)} kg</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'విత్తన శుద్ధి మందు (~2.5g/kg)' : 'Seed Treatment Chemical (~2.5g/kg)'}</span><span class="breakdown-row-val">${Math.round(treatmentGm)} grams</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'అంచనా విత్తన ఖర్చు' : 'Estimated Seed Cost'}</span><span class="breakdown-row-val">₹${Math.round(totalCost).toLocaleString('en-IN')}</span></div>
        </div>
        <div class="tool-action-trio">
          <button type="button" class="btn-action-save" id="sr-save">💾 ${isTe ? 'సేవ్' : 'Save Record'}</button>
          <button type="button" class="btn-action-copy" id="sr-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button type="button" class="btn-action-whatsapp" id="sr-wa">💬 WhatsApp</button>
        </div>
      `;
      const summary = `🌾 AgroCalc Seed Rate (${c.name}):\nArea: ${acres.toFixed(2)} Ac\nTotal Seed: ${totalKg.toFixed(2)} kg\nTreatment: ${Math.round(treatmentGm)} g\nEst Cost: ₹${Math.round(totalCost).toLocaleString('en-IN')}`;
      document.getElementById('sr-save').onclick = () => global.AgroLegacy?.saveHistory(`Seed: ${c.name} (${acres.toFixed(2)} Ac)`, `${totalKg.toFixed(2)} kg`);
      document.getElementById('sr-copy').onclick = () => global.AgroLegacy?.copyText(summary);
      document.getElementById('sr-wa').onclick = () => global.AgroLegacy?.shareWhatsApp(summary);
    }

    document.getElementById('btn-run-sr').onclick = run;
    container.querySelectorAll('input, select').forEach((el) => el.addEventListener('input', run));
    run();
  }

  function renderIrrigationTool(container, isTe) {
    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${isTe ? '🚿 నీటి పారుదల & పంట నీటి అవసరం' : '🚿 Irrigation & Crop Water Requirement'}</h3>
          <p>${isTe ? 'పంట దశ, నేల మరియు డ్రిప్/ఫ్లడ్ పద్ధతి ప్రకారం నీటి లీటర్లు & బోరు మోటార్ గంటలు.' : 'Calculate daily/weekly crop water volume, drip vs flood savings, and pump operating hours.'}</p>
        </div>
        <div class="form-grid-3">
          <div class="form-group">
            <label>${isTe ? 'ఎకరాలు (Acres)' : 'Land Acres'}</label>
            <input type="number" id="ir-acres" class="form-control" value="2" min="0.1" step="0.25">
          </div>
          <div class="form-group">
            <label>${isTe ? 'పంట రకం' : 'Crop Type'}</label>
            <select id="ir-crop" class="select-control">
              <option value="6.5">Paddy (6.5 mm/day peak)</option>
              <option value="5.2" selected>Cotton (5.2 mm/day)</option>
              <option value="4.8">Chilli / Vegetables (4.8 mm/day)</option>
              <option value="4.5">Maize / Groundnut (4.5 mm/day)</option>
              <option value="5.5">Sugarcane / Banana (5.5 mm/day)</option>
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'సాగు పద్ధతి' : 'Irrigation Method'}</label>
            <select id="ir-method" class="select-control">
              <option value="0.90" selected>Drip Irrigation (90% Efficiency)</option>
              <option value="0.75">Sprinkler (75% Efficiency)</option>
              <option value="0.55">Flood / Furrow (55% Efficiency)</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2">
          <div class="form-group">
            <label>${isTe ? 'పంట దశ (Stage Multiplier)' : 'Growth Stage'}</label>
            <select id="ir-stage" class="select-control">
              <option value="0.55">Initial / Nursery (0.55x)</option>
              <option value="0.85">Vegetative Development (0.85x)</option>
              <option value="1.15" selected>Flowering / Peak Mid-Season (1.15x)</option>
              <option value="0.75">Maturity / Late Season (0.75x)</option>
            </select>
          </div>
          <div class="form-group">
            <label>${isTe ? 'మోటార్ నీటి ప్రవాహం (Liters / Hour)' : 'Pump Discharge (Liters/Hour)'}</label>
            <input type="number" id="ir-lph" class="form-control" value="18000" min="500" step="500">
          </div>
        </div>
        <button type="button" class="btn-calc-large" id="btn-run-ir">⚡ ${isTe ? 'నీటి అవసరం లెక్కించు' : 'Calculate Water & Pump Hours'}</button>
        <div id="ir-output" style="margin-top:1rem;"></div>
      </div>
    `;

    function run() {
      const acres = parseFloat(document.getElementById('ir-acres').value) || 0;
      const etcBase = parseFloat(document.getElementById('ir-crop').value) || 5;
      const eff = parseFloat(document.getElementById('ir-method').value) || 0.9;
      const stage = parseFloat(document.getElementById('ir-stage').value) || 1;
      const lph = Math.max(100, parseFloat(document.getElementById('ir-lph').value) || 18000);
      if (acres <= 0) return;

      const areaSqm = acres * 4046.86;
      const netMmDay = etcBase * stage;
      const grossLitersDay = (areaSqm * netMmDay) / eff;
      const floodLitersDay = (areaSqm * netMmDay) / 0.55;
      const waterSavedPct = Math.max(0, ((floodLitersDay - grossLitersDay) / floodLitersDay) * 100);
      const pumpHrsDay = grossLitersDay / lph;
      const weeklyLiters = grossLitersDay * 7;

      document.getElementById('ir-output').innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${Math.round(grossLitersDay).toLocaleString('en-IN')} L/day</div>
          <div class="res-hero-sub">Pump Run Time: ${pumpHrsDay.toFixed(2)} hrs/day • Water Saved vs Flood: ${waterSavedPct.toFixed(0)}%</div>
        </div>
        <div class="breakdown-table-card">
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'నికర పంట నీటి లోతు' : 'Net Crop Water Depth'}</span><span class="breakdown-row-val">${netMmDay.toFixed(2)} mm/day</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'రోజువారీ మొత్తం నీరు' : 'Daily Gross Water Volume'}</span><span class="breakdown-row-val">${Math.round(grossLitersDay).toLocaleString('en-IN')} ${isTe ? 'లీటర్లు' : 'Liters'}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'వారపు నీటి పరిమాణం' : 'Weekly Irrigation Volume'}</span><span class="breakdown-row-val">${(weeklyLiters / 1000).toFixed(1)} kL</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'రోజువారీ బోరు/మోటార్ సమయం' : 'Daily Bore/Motor Run Time'}</span><span class="breakdown-row-val">${pumpHrsDay.toFixed(2)} ${isTe ? 'గంటలు' : 'hours'}</span></div>
        </div>
        <div class="tool-action-trio">
          <button type="button" class="btn-action-save" id="ir-save">💾 ${isTe ? 'సేవ్' : 'Save Record'}</button>
          <button type="button" class="btn-action-copy" id="ir-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button type="button" class="btn-action-whatsapp" id="ir-wa">💬 WhatsApp</button>
        </div>
      `;
      const summary = `🚿 AgroCalc Irrigation Report:\nArea: ${acres} Ac | Water: ${Math.round(grossLitersDay).toLocaleString('en-IN')} L/day\nPump Time: ${pumpHrsDay.toFixed(2)} hrs/day\nSaved vs Flood: ${waterSavedPct.toFixed(0)}%`;
      document.getElementById('ir-save').onclick = () => global.AgroLegacy?.saveHistory(`Irrigation: ${acres} Ac`, `${Math.round(grossLitersDay).toLocaleString('en-IN')} L/day`);
      document.getElementById('ir-copy').onclick = () => global.AgroLegacy?.copyText(summary);
      document.getElementById('ir-wa').onclick = () => global.AgroLegacy?.shareWhatsApp(summary);
    }

    document.getElementById('btn-run-ir').onclick = run;
    container.querySelectorAll('input, select').forEach((el) => el.addEventListener('input', run));
    run();
  }

  function renderCropProfitTool(container, isTe) {
    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${isTe ? '💹 పంట లాభం & బ్రేక్-ఈవెన్ లెక్క' : '💹 Crop Profit & Break-Even Estimator'}</h3>
          <p>${isTe ? 'పెట్టుబడి, కూలీ, ఎరువులు, దిగుబడి & మార్కెట్ ధర ఆధారంగా నికర లాభం మరియు బ్రేక్-ఈవెన్.' : 'Compare total cultivation input costs vs expected mandi yield revenue, break-even price, and ROI %.'}</p>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label>${isTe ? 'విస్తీర్ణం (Acres)' : 'Farm Area (Acres)'}</label><input type="number" id="cp-ac" class="form-control" value="3" min="0.1" step="0.5"></div>
          <div class="form-group"><label>${isTe ? 'విత్తనాలు & దుక్కి (₹)' : 'Seed & Land Prep Cost (₹)'}</label><input type="number" id="cp-seed" class="form-control" value="18000" min="0"></div>
          <div class="form-group"><label>${isTe ? 'ఎరువులు & మందులు (₹)' : 'Fertilizer & Pesticide (₹)'}</label><input type="number" id="cp-fert" class="form-control" value="24000" min="0"></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label>${isTe ? 'కూలీ & కోత/రవాణా (₹)' : 'Labour, Harvest & Transport (₹)'}</label><input type="number" id="cp-lab" class="form-control" value="36000" min="0"></div>
          <div class="form-group"><label>${isTe ? 'మొత్తం దిగుబడి (Quintals)' : 'Expected Total Yield (Quintals)'}</label><input type="number" id="cp-yield" class="form-control" value="75" min="0.1" step="0.5"></div>
          <div class="form-group"><label>${isTe ? 'మండి ధర (₹ / Quintal)' : 'Expected Price (₹ / Quintal)'}</label><input type="number" id="cp-price" class="form-control" value="2320" min="0"></div>
        </div>
        <button type="button" class="btn-calc-large" id="btn-run-cp">⚡ ${isTe ? 'పంట లాభం లెక్కించు' : 'Calculate Net Crop Profit'}</button>
        <div id="cp-output" style="margin-top:1rem;"></div>
      </div>
    `;

    function run() {
      const ac = Math.max(0.1, parseFloat(document.getElementById('cp-ac').value) || 1);
      const seed = parseFloat(document.getElementById('cp-seed').value) || 0;
      const fert = parseFloat(document.getElementById('cp-fert').value) || 0;
      const lab = parseFloat(document.getElementById('cp-lab').value) || 0;
      const yld = Math.max(0.1, parseFloat(document.getElementById('cp-yield').value) || 1);
      const price = parseFloat(document.getElementById('cp-price').value) || 0;

      const totalCost = seed + fert + lab;
      const grossRev = yld * price;
      const netProfit = grossRev - totalCost;
      const roi = totalCost > 0 ? (netProfit / totalCost) * 100 : 0;
      const breakEvenPrice = totalCost / yld;
      const breakEvenYield = price > 0 ? totalCost / price : 0;

      document.getElementById('cp-output').innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${netProfit >= 0 ? '₹' : '-₹'}${Math.abs(Math.round(netProfit)).toLocaleString('en-IN')}</div>
          <div class="res-hero-sub">${netProfit >= 0 ? 'Net Profit' : 'Net Loss'} • ROI: ${roi.toFixed(1)}% • ₹${Math.round(netProfit / ac).toLocaleString('en-IN')} / Acre</div>
        </div>
        <div class="breakdown-table-card">
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'మొత్తం పంట ఆదాయం' : 'Gross Crop Revenue'}</span><span class="breakdown-row-val">₹${Math.round(grossRev).toLocaleString('en-IN')}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'మొత్తం సాగు పెట్టుబడి' : 'Total Input Cost'}</span><span class="breakdown-row-val">₹${Math.round(totalCost).toLocaleString('en-IN')}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'బ్రేక్-ఈవెన్ మండి ధర' : 'Break-Even Mandi Price'}</span><span class="breakdown-row-val">₹${Math.round(breakEvenPrice).toLocaleString('en-IN')} / Qtl</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'బ్రేక్-ఈవెన్ దిగుబడి' : 'Break-Even Yield'}</span><span class="breakdown-row-val">${breakEvenYield.toFixed(2)} ${isTe ? 'క్వింటాళ్లు' : 'Quintals'}</span></div>
        </div>
        <div class="tool-action-trio">
          <button type="button" class="btn-action-save" id="cp-save">💾 ${isTe ? 'సేవ్' : 'Save Record'}</button>
          <button type="button" class="btn-action-copy" id="cp-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button type="button" class="btn-action-whatsapp" id="cp-wa">💬 WhatsApp</button>
        </div>
      `;
      const summary = `💹 AgroCalc Crop Profit:\nArea: ${ac} Ac | Cost: ₹${Math.round(totalCost).toLocaleString('en-IN')}\nRevenue: ₹${Math.round(grossRev).toLocaleString('en-IN')}\nNet Profit: ₹${Math.round(netProfit).toLocaleString('en-IN')} (${roi.toFixed(1)}% ROI)`;
      document.getElementById('cp-save').onclick = () => global.AgroLegacy?.saveHistory(`Crop Profit: ${ac} Ac`, `Net ₹${Math.round(netProfit).toLocaleString('en-IN')}`);
      document.getElementById('cp-copy').onclick = () => global.AgroLegacy?.copyText(summary);
      document.getElementById('cp-wa').onclick = () => global.AgroLegacy?.shareWhatsApp(summary);
    }

    document.getElementById('btn-run-cp').onclick = run;
    container.querySelectorAll('input').forEach((el) => el.addEventListener('input', run));
    run();
  }

  function renderPlantPopulationTool(container, isTe) {
    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${isTe ? '🌿 మొక్కల సంఖ్య & వరుస దూరం కాలిక్యులేటర్' : '🌿 Plant Population & Spacing Calculator'}</h3>
          <p>${isTe ? 'వరుసల మధ్య & మొక్కల మధ్య దూరం ఆధారంగా ఎకరాకు పట్టే మొత్తం మొక్కలు.' : 'Calculate exact plants per acre and total seedlings needed from row-to-row and plant-to-plant spacing.'}</p>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label>${isTe ? 'ఎకరాలు (Acres)' : 'Land Acres'}</label><input type="number" id="pp-ac" class="form-control" value="1" min="0.1" step="0.25"></div>
          <div class="form-group"><label>${isTe ? 'వరుసల మధ్య దూరం (cm)' : 'Row-to-Row Spacing (cm)'}</label><input type="number" id="pp-row" class="form-control" value="90" min="5"></div>
          <div class="form-group"><label>${isTe ? 'మొక్కల మధ్య దూరం (cm)' : 'Plant-to-Plant Spacing (cm)'}</label><input type="number" id="pp-plant" class="form-control" value="45" min="5"></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label>${isTe ? 'అదనపు గ్యాప్ ఫిల్లింగ్ (%)' : 'Extra Gap-Filling Buffer (%)'}</label><input type="number" id="pp-gap" class="form-control" value="10" min="0" max="50"></div>
          <div class="form-group"><label>${isTe ? 'సాధారణ పంట ప్రీసెట్స్' : 'Quick Crop Spacing Presets'}</label>
            <select id="pp-preset" class="select-control">
              <option value="">-- Custom Spacing --</option>
              <option value="20,15">Paddy (20 × 15 cm)</option>
              <option value="90,45" selected>Cotton (90 × 45 cm)</option>
              <option value="60,45">Chilli / Mirchi (60 × 45 cm)</option>
              <option value="60,20">Maize (60 × 20 cm)</option>
              <option value="300,300">Mango / Orchard (300 × 300 cm)</option>
            </select>
          </div>
        </div>
        <button type="button" class="btn-calc-large" id="btn-run-pp">⚡ ${isTe ? 'మొక్కల సంఖ్య లెక్కించు' : 'Calculate Plant Population'}</button>
        <div id="pp-output" style="margin-top:1rem;"></div>
      </div>
    `;

    document.getElementById('pp-preset').addEventListener('change', (e) => {
      if (!e.target.value) return;
      const [r, p] = e.target.value.split(',');
      document.getElementById('pp-row').value = r;
      document.getElementById('pp-plant').value = p;
      run();
    });

    function run() {
      const ac = Math.max(0.05, parseFloat(document.getElementById('pp-ac').value) || 1);
      const rCm = Math.max(1, parseFloat(document.getElementById('pp-row').value) || 90);
      const pCm = Math.max(1, parseFloat(document.getElementById('pp-plant').value) || 45);
      const gap = Math.max(0, parseFloat(document.getElementById('pp-gap').value) || 0);

      const perAcre = 4046.86 / ((rCm / 100) * (pCm / 100));
      const totalExact = perAcre * ac;
      const totalWithGap = totalExact * (1 + gap / 100);

      document.getElementById('pp-output').innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">${Math.round(totalWithGap).toLocaleString('en-IN')} Plants</div>
          <div class="res-hero-sub">${Math.round(perAcre).toLocaleString('en-IN')} plants/acre • Includes +${gap}% gap buffer</div>
        </div>
        <div class="breakdown-table-card">
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'ఎకరాకు మొక్కలు (ఖచ్చితం)' : 'Plants per Acre (Exact)'}</span><span class="breakdown-row-val">${Math.round(perAcre).toLocaleString('en-IN')}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? `మొత్తం మొక్కలు (${ac} ఎకరాలు)` : `Total Plants (${ac} Acres)`}</span><span class="breakdown-row-val">${Math.round(totalExact).toLocaleString('en-IN')}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? `+${gap}% గ్యాప్ బఫర్‌తో మొత్తం` : `Total Seedlings w/ ${gap}% Buffer`}</span><span class="breakdown-row-val">${Math.round(totalWithGap).toLocaleString('en-IN')}</span></div>
        </div>
        <div class="tool-action-trio">
          <button type="button" class="btn-action-save" id="pp-save">💾 ${isTe ? 'సేవ్' : 'Save Record'}</button>
          <button type="button" class="btn-action-copy" id="pp-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button type="button" class="btn-action-whatsapp" id="pp-wa">💬 WhatsApp</button>
        </div>
      `;
      const summary = `🌿 AgroCalc Plant Population:\nArea: ${ac} Ac | Spacing: ${rCm}×${pCm} cm\nPlants/Acre: ${Math.round(perAcre).toLocaleString('en-IN')}\nTotal w/ ${gap}% buffer: ${Math.round(totalWithGap).toLocaleString('en-IN')}`;
      document.getElementById('pp-save').onclick = () => global.AgroLegacy?.saveHistory(`Population: ${rCm}x${pCm}cm`, `${Math.round(totalWithGap).toLocaleString('en-IN')} plants`);
      document.getElementById('pp-copy').onclick = () => global.AgroLegacy?.copyText(summary);
      document.getElementById('pp-wa').onclick = () => global.AgroLegacy?.shareWhatsApp(summary);
    }

    document.getElementById('btn-run-pp').onclick = run;
    container.querySelectorAll('input').forEach((el) => el.addEventListener('input', run));
    run();
  }

  function renderMachineryLabourTool(container, isTe) {
    container.innerHTML = `
      <div class="tool-detail-card">
        <div class="tool-detail-header">
          <h3>${isTe ? '👷 యంత్రాలు & వ్యవసాయ కూలీ ఖర్చు కాలిక్యులేటర్' : '👷 Machinery & Farm Labour Expense Calculator'}</h3>
          <p>${isTe ? 'ట్రాక్టర్/హార్వెస్టర్ అద్దె మరియు పురుష/మహిళా కూలీల వేతనాల పూర్తి లెక్క.' : 'Combine tractor/harvester machinery hours with daily men/women farm labour wages and per-acre cost.'}</p>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label>${isTe ? 'భూమి విస్తీర్ణం (Acres)' : 'Land Area (Acres)'}</label><input type="number" id="ml-ac" class="form-control" value="2" min="0.1" step="0.5"></div>
          <div class="form-group"><label>${isTe ? 'ట్రాక్టర్ / రోటావేటర్ గంటలు' : 'Tractor / Rotavator Hours'}</label><input type="number" id="ml-tr-hrs" class="form-control" value="6" min="0" step="0.5"></div>
          <div class="form-group"><label>${isTe ? 'గంట అద్దె (₹/Hour)' : 'Tractor Rate (₹ / Hour)'}</label><input type="number" id="ml-tr-rate" class="form-control" value="1200" min="0"></div>
        </div>
        <div class="form-grid-3">
          <div class="form-group"><label>${isTe ? 'హార్వెస్టర్ / డ్రోన్ ఖర్చు (₹)' : 'Harvester / Sprayer Total (₹)'}</label><input type="number" id="ml-harv" class="form-control" value="5500" min="0"></div>
          <div class="form-group"><label>${isTe ? 'పురుష కూలీలు (మంది × రోజులు)' : 'Male Worker-Days'}</label><input type="number" id="ml-m-days" class="form-control" value="4" min="0"></div>
          <div class="form-group"><label>${isTe ? 'పురుష కూలీ రేటు (₹/రోజు)' : 'Male Wage (₹ / Day)'}</label><input type="number" id="ml-m-wage" class="form-control" value="700" min="0"></div>
        </div>
        <div class="form-grid-2">
          <div class="form-group"><label>${isTe ? 'మహిళా కూలీలు (మంది × రోజులు)' : 'Female Worker-Days'}</label><input type="number" id="ml-f-days" class="form-control" value="10" min="0"></div>
          <div class="form-group"><label>${isTe ? 'మహిళా కూలీ రేటు (₹/రోజు)' : 'Female Wage (₹ / Day)'}</label><input type="number" id="ml-f-wage" class="form-control" value="450" min="0"></div>
        </div>
        <button type="button" class="btn-calc-large" id="btn-run-ml">⚡ ${isTe ? 'ఖర్చు లెక్కించు' : 'Calculate Machinery & Labour'}</button>
        <div id="ml-output" style="margin-top:1rem;"></div>
      </div>
    `;

    function run() {
      const ac = Math.max(0.1, parseFloat(document.getElementById('ml-ac').value) || 1);
      const machCost = (parseFloat(document.getElementById('ml-tr-hrs').value) || 0) * (parseFloat(document.getElementById('ml-tr-rate').value) || 0) + (parseFloat(document.getElementById('ml-harv').value) || 0);
      const labCost = (parseFloat(document.getElementById('ml-m-days').value) || 0) * (parseFloat(document.getElementById('ml-m-wage').value) || 0) +
                      (parseFloat(document.getElementById('ml-f-days').value) || 0) * (parseFloat(document.getElementById('ml-f-wage').value) || 0);
      const total = machCost + labCost;

      document.getElementById('ml-output').innerHTML = `
        <div class="res-hero-box">
          <div class="res-hero-main">₹${Math.round(total).toLocaleString('en-IN')}</div>
          <div class="res-hero-sub">Machinery: ₹${Math.round(machCost).toLocaleString('en-IN')} • Labour: ₹${Math.round(labCost).toLocaleString('en-IN')} • ₹${Math.round(total / ac).toLocaleString('en-IN')}/Acre</div>
        </div>
        <div class="breakdown-table-card">
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'యంత్రాలు & అద్దె మొత్తం' : 'Machinery & Rental Total'}</span><span class="breakdown-row-val">₹${Math.round(machCost).toLocaleString('en-IN')}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'మొత్తం కూలీల వేతనాలు' : 'Farm Labour Wages Total'}</span><span class="breakdown-row-val">₹${Math.round(labCost).toLocaleString('en-IN')}</span></div>
          <div class="breakdown-table-row"><span class="breakdown-row-label">${isTe ? 'ఎకరాకు సగటు ఖర్చు' : 'Per Acre Expense'}</span><span class="breakdown-row-val">₹${Math.round(total / ac).toLocaleString('en-IN')} / ${isTe ? 'ఎకరం' : 'Acre'}</span></div>
        </div>
        <div class="tool-action-trio">
          <button type="button" class="btn-action-save" id="ml-save">💾 ${isTe ? 'సేవ్' : 'Save Record'}</button>
          <button type="button" class="btn-action-copy" id="ml-copy">📋 ${isTe ? 'కాపీ' : 'Copy'}</button>
          <button type="button" class="btn-action-whatsapp" id="ml-wa">💬 WhatsApp</button>
        </div>
      `;
      const summary = `👷 AgroCalc Machinery & Labour:\nArea: ${ac} Ac\nMachinery: ₹${Math.round(machCost).toLocaleString('en-IN')}\nLabour: ₹${Math.round(labCost).toLocaleString('en-IN')}\nTotal: ₹${Math.round(total).toLocaleString('en-IN')}`;
      document.getElementById('ml-save').onclick = () => global.AgroLegacy?.saveHistory(`Machinery & Labour (${ac} Ac)`, `₹${Math.round(total).toLocaleString('en-IN')}`);
      document.getElementById('ml-copy').onclick = () => global.AgroLegacy?.copyText(summary);
      document.getElementById('ml-wa').onclick = () => global.AgroLegacy?.shareWhatsApp(summary);
    }

    document.getElementById('btn-run-ml').onclick = run;
    container.querySelectorAll('input').forEach((el) => el.addEventListener('input', run));
    run();
  }

  function wrapRenderToolContent() {
    if (typeof global.renderToolContent !== 'function' || global.renderToolContent.__agriWrapped) return;
    const orig = global.renderToolContent;
    const wrapped = function (toolId, container, catBadge) {
      const isTe = global.STATE?.lang === 'te';
      if (toolId === 'tool-seed-rate') {
        catBadge.textContent = isTe ? 'విత్తన మోతాదు' : 'Seed Rate';
        renderSeedRateTool(container, isTe);
        return;
      }
      if (toolId === 'tool-irrigation') {
        catBadge.textContent = isTe ? 'నీటి పారుదల' : 'Irrigation';
        renderIrrigationTool(container, isTe);
        return;
      }
      if (toolId === 'tool-crop-profit') {
        catBadge.textContent = isTe ? 'పంట లాభం' : 'Crop Profit';
        renderCropProfitTool(container, isTe);
        return;
      }
      if (toolId === 'tool-plant-population') {
        catBadge.textContent = isTe ? 'మొక్కల సంఖ్య' : 'Plant Spacing';
        renderPlantPopulationTool(container, isTe);
        return;
      }
      if (toolId === 'tool-machinery-labour') {
        catBadge.textContent = isTe ? 'యంత్రాలు & కూలీ' : 'Machinery & Labour';
        renderMachineryLabourTool(container, isTe);
        return;
      }
      return orig(toolId, container, catBadge);
    };
    wrapped.__agriWrapped = true;
    global.renderToolContent = wrapped;
  }

  global.AgroAgriTools = {
    __fullLoaded: true,
    NEW_AGRI_CARDS,
    initAgriTools: function () {
      wrapRenderToolContent();
      injectAgriCards();
      const langBtn = document.getElementById('lang-toggle-btn');
      if (langBtn) langBtn.addEventListener('click', () => setTimeout(injectAgriCards, 30));
    }
  };
  if (typeof document !== 'undefined' && document.readyState !== 'loading') {
    global.AgroAgriTools.initAgriTools();
  }
})(window);
