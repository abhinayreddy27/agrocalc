/**
 * AgroCalc 2.0 - Module 5 & Crop Health:
 *  - Crop Disease Information & Image-Based Guidance (ICAR / PJTSAU + optional Gemini Vision API)
 *  - Government Scheme Eligibility Checker (Central & Telangana Official Portals)
 */
(function (global) {
  'use strict';

  const DISEASE_DB = [
    {
      id: 'paddy-blast',
      crop: 'Paddy',
      nameEn: 'Paddy Leaf & Neck Blast (Pyricularia oryzae)',
      nameTe: 'వరి అగ్గి తెగులు (Leaf & Neck Blast)',
      symptomsEn: 'Spindle/diamond-shaped grey-white lesions with brown border on leaves; blackening at panicle neck.',
      symptomsTe: 'ఆకులపై కంటి ఆకారంలో బూడిద రంగు మచ్చలు; కంకి మెడ నల్లబడి వంగిపోతుంది.',
      controlEn: 'Avoid excess Urea; spray Tricyclazole 75% WP @ 0.6 g/L or Isoprothiolane 40% EC @ 1.5 ml/L. Verify with local AEO.',
      controlTe: 'అధిక యూరియా తగ్గించండి; ట్రైసైక్లాజోల్ 75% WP @ 0.6 గ్రా/లీ లేదా ఐసోప్రోథయోలేన్ 1.5 మి.లీ/లీ పిచికారీ చేయండి.',
      source: 'ICAR-IIRR / PJTSAU Rice Advisory'
    },
    {
      id: 'paddy-bph',
      crop: 'Paddy',
      nameEn: 'Brown Plant Hopper (BPH / దోమ పోటు)',
      nameTe: 'వరి దోమ పోటు (Brown Plant Hopper)',
      symptomsEn: 'Circular yellowing & drying patches ("hopper burn") near base of tillers.',
      symptomsTe: 'వరి దుబ్బుల అడుగు భాగంలో దోమలు రసం పీల్చడం వల్ల వలయాకారంలో పంట ఎండిపోతుంది.',
      controlEn: 'Drain standing water for 3-4 days; spray Pymetrozine 50% WG @ 0.6 g/L or Dinotefuran 20% SG @ 0.4 g/L at stem base.',
      controlTe: 'పొలంలో నీరు 3-4 రోజులు తీసివేయండి; పైమెట్రోజిన్ 0.6 గ్రా/లీ లేదా డైనోటెఫ్యూరాన్ 0.4 గ్రా/లీ దుబ్బుల వద్ద పిచికారీ చేయండి.',
      source: 'PJTSAU Integrated Pest Management'
    },
    {
      id: 'cotton-pbw',
      crop: 'Cotton',
      nameEn: 'Cotton Pink Bollworm (గులాబీ రంగు పురుగు)',
      nameTe: 'పత్తి గులాబీ రంగు పురుగు (Pink Bollworm)',
      symptomsEn: 'Rosette flowers, exit holes in green bolls, pink larvae damaging lint & seeds.',
      symptomsTe: 'గులాబీ ఆకారంలో పూలు, పచ్చి కాయలపై రంధ్రాలు, లోపల గులాబీ రంగు పురుగు గింజలను తింటుంది.',
      controlEn: 'Install pheromone traps (8/acre); spray Neem oil 1500 ppm @ 5 ml/L or Profenofos / Emamectin Benzoate when ETL > 10%.',
      controlTe: 'ఎకరాకు 8 లింగాకర్షక బుట్టలు అమర్చండి; 10% దాటితే వేప నూనె 5 మి.లీ/లీ లేదా ప్రోఫెనోఫాస్ పిచికారీ చేయండి.',
      source: 'ICAR-CICR Cotton Advisory'
    },
    {
      id: 'chilli-thrips',
      crop: 'Chilli',
      nameEn: 'Chilli Thrips & Leaf Curl (ముడత తెగులు)',
      nameTe: 'మిర్చి పైముడత / తామర పురుగులు (Thrips & Mites)',
      symptomsEn: 'Upward curling of young leaves (thrips) or downward cupping (mites), stunted flowers.',
      symptomsTe: 'లేత ఆకులు పైకి ముడుచుకోవడం (తామర) లేదా కిందికి వంగడం (నల్లి), పూత రాలిపోవడం.',
      controlEn: 'Use blue/yellow sticky traps; spray Fipronil 5% SC @ 2 ml/L or Spinetoram 11.7% SC @ 0.9 ml/L.',
      controlTe: 'నీలం/పసుపు అంటు అట్టలు పెట్టండి; ఫిప్రోనిల్ 2 మి.లీ/లీ లేదా స్పినెటోరామ్ 0.9 మి.లీ/లీ పిచికారీ చేయండి.',
      source: 'PJTSAU Chilli IPM'
    },
    {
      id: 'chilli-anthracnose',
      crop: 'Chilli',
      nameEn: 'Chilli Dieback & Fruit Rot (కొమ్మ ఎండు / కాయ కుళ్లు)',
      nameTe: 'మిర్చి కొమ్మ ఎండు & కాయ కుళ్లు తెగులు',
      symptomsEn: 'Sunken dark circular spots on ripe red fruits with concentric rings; drying of twigs from top.',
      symptomsTe: 'ఎర్ర కాయలపై నల్లటి గుండ్రని మచ్చలు; పై కొమ్మల నుండి కిందికి ఎండిపోవడం.',
      controlEn: 'Remove infected pods; spray Azoxystrobin + Difenoconazole @ 1 ml/L or Copper Oxychloride @ 3 g/L.',
      controlTe: 'తెగులు సోకిన కాయలను తొలగించండి; అజాక్సిస్ట్రోబిన్ + డైఫెనోకొనజోల్ 1 మి.లీ/లీ పిచికారీ చేయండి.',
      source: 'ICAR-IIHR Horticultural Advisory'
    },
    {
      id: 'maize-faw',
      crop: 'Maize',
      nameEn: 'Maize Fall Armyworm (కత్తెర పురుగు)',
      nameTe: 'మొక్కజొన్న కత్తెర పురుగు (Fall Armyworm)',
      symptomsEn: 'Ragged window-pane holes in whorl leaves and moist sawdust-like frass.',
      symptomsTe: 'మొక్క సుడిలో రంధ్రాలు మరియు పురుగు విసర్జన (రంపపు పొట్టు లాగా) కనిపిస్తుంది.',
      controlEn: 'Apply sand + lime (9:1) in whorl at early stage, or spray Emamectin Benzoate 5% SG @ 0.4 g/L directed into whorl.',
      controlTe: 'తొలి దశలో సుడిలో ఇసుక + సున్నం వేయండి లేదా ఇమామెక్టిన్ బెంజోయేట్ 0.4 గ్రా/లీ సుడిలోకి పిచికారీ చేయండి.',
      source: 'ICAR-IIMR Maize IPM'
    }
  ];

  const SCHEMES_OFFICIAL = [
    {
      id: 'pm-kisan',
      name: 'PM-KISAN Samman Nidhi',
      level: 'Central (Govt of India)',
      benefit: '₹6,000 / year (3 installments of ₹2,000 via DBT)',
      portal: 'https://pmkisan.gov.in',
      check: (f) => f.ownsLand && !f.paysIncomeTax,
      reasonOk: 'Eligible as a landholding farmer family not paying income tax (e-KYC & Aadhaar-bank DBT seeding required).',
      reasonNo: 'Requires agricultural land ownership in revenue records and non-income-taxpayer status.'
    },
    {
      id: 'rythu-bharosa',
      name: 'Telangana Rythu Bharosa',
      level: 'State (Telangana)',
      benefit: '₹12,000 / acre / year (₹6,000 Vanakalam + ₹6,000 Yasangi via DBT)',
      portal: 'https://rythubharosa.telangana.gov.in',
      check: (f) => f.state === 'Telangana' && (f.ownsLand || f.isTenantWithCard),
      reasonOk: 'Telangana agricultural landholders with valid Bhu Bharati / revenue pattadar passbooks (and eligible RoFR/verified cultivators) qualify via AEO / Rythu Vedika.',
      reasonNo: 'Specific to Telangana State cultivable agricultural landholders.'
    },
    {
      id: 'pmfby',
      name: 'Pradhan Mantri Fasal Bima Yojana (PMFBY)',
      level: 'Central + State Crop Insurance',
      benefit: 'Crop loss coverage (max farmer premium: 2% Kharif, 1.5% Rabi, 5% Commercial)',
      portal: 'https://pmfby.gov.in',
      check: (f) => f.ownsLand || f.isTenantWithCard,
      reasonOk: 'Both loanee and non-loanee farmers (owners & verified sharecroppers) can enroll before seasonal cut-off.',
      reasonNo: 'Requires active cultivation of notified crops in the seasonal crop survey.'
    },
    {
      id: 'kcc',
      name: 'Kisan Credit Card (KCC) Crop Loan',
      level: 'Central (RBI / NABARD)',
      benefit: 'Short-term crop credit @ effective 4% p.a. (with 3% prompt repayment subvention up to ₹3L)',
      portal: 'https://www.jansamarth.in',
      check: (f) => f.ownsLand || f.isTenantWithCard || f.hasDairyFisheries,
      reasonOk: 'Eligible via commercial, RRB, or cooperative banks (including dairy/fisheries working capital).',
      reasonNo: 'Requires land/cultivation proof or allied dairy/fisheries activity.'
    },
    {
      id: 'tsmip',
      name: 'TSMIP Drip & Sprinkler Micro-Irrigation Subsidy',
      level: 'State (Telangana Horticulture)',
      benefit: 'Up to 100% (SC/ST), 90% (Small/Marginal BC), 80% (Others) subsidy',
      portal: 'https://tsmip.telangana.gov.in',
      check: (f) => f.state === 'Telangana' && f.ownsLand && f.hasWaterSource,
      reasonOk: (f) => `Eligible (${f.category === 'sc_st' ? '100% SC/ST slab' : f.landAcres <= 5 ? '90% Small/Marginal slab' : '80% Standard slab'}) subject to HO field verification.`,
      reasonNo: 'Requires Telangana agricultural land + active borewell/open-well water source.'
    },
    {
      id: 'pm-kusum',
      name: 'PM-KUSUM Solar Agricultural Pump (Component-B)',
      level: 'Central + State (MNRE / TSREDCO)',
      benefit: '60% combined Central + State subsidy for 3HP–7.5HP stand-alone solar pumps',
      portal: 'https://pmkusum.mnre.gov.in',
      check: (f) => f.ownsLand && f.hasWaterSource && !f.hasGridAgriPump,
      reasonOk: 'Eligible for off-grid borewell/well farms without existing grid electric agri connection.',
      reasonNo: 'Component-B targets off-grid farms without grid-connected electric pumps.'
    }
  ];

  let uploadedImageDataUrl = '';
  let uploadedImageMime = 'image/jpeg';

  function renderCropDiseaseView(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';

    container.innerHTML = `
      <div class="platform-hero">
        <h2>🍃 ${isTe ? 'పంట రోగాల సమాచారం & చిత్ర ఆధారిత మార్గదర్శనం' : 'Crop Disease Guide & Image-Based Guidance'}</h2>
        <p>${isTe ? 'పంట ఆకుల ఫోటో అప్‌లోడ్ చేయండి లేదా లక్షణాలను ఎంచుకుని ICAR/PJTSAU సూచనలు చూడండి.' : 'Upload a leaf/crop photo for AI vision suggestions (when AI Vision is enabled) or match symptoms offline using verified ICAR/PJTSAU advisories.'}</p>
      </div>

      <div class="weather-advisory-box" style="margin-bottom:0.85rem; border-color:var(--info-border); background:var(--info-bg); color:var(--info-fg);">
        ℹ️ <strong>${isTe ? 'ముఖ్య గమనిక (Verified vs AI):' : 'Guidance Notice (Verified vs AI):'}</strong>
        ${isTe
          ? 'దిగువ సూచికలోని సమాచారం ధృవీకరించబడిన ICAR / PJTSAU సూచనలు. AI ఫోటో సూచనలు కేవలం ప్రాథమిక మార్గదర్శకం మాత్రమే — నిర్ధారించిన ఫలితం కాదు. పిచికారీ చేసే ముందు స్థానిక AEO లేదా KVK నిపుణులను సంప్రదించండి.'
          : 'Entries in the ICAR / PJTSAU Reference below are verified extension guidelines. Any AI photo/symptom output is an advisory suggestion only — NOT a confirmed lab diagnosis. Always verify with your village AEO or KVK specialist before spraying.'}
      </div>

      <div class="platform-card">
        <h4>📸 ${isTe ? 'ఆకు ఫోటో & లక్షణాల తనిఖీ' : 'Upload Plant / Leaf Photo & Symptom Check'}</h4>
        <div class="form-grid-3" style="margin-top:0.65rem;">
          <div class="form-group">
            <label for="cd-crop">${isTe ? 'పంట' : 'Crop'}</label>
            <select id="cd-crop" class="select-control">
              <option value="Paddy">Paddy (వరి)</option>
              <option value="Cotton">Cotton (పత్తి)</option>
              <option value="Chilli">Chilli / Mirchi (మిర్చి)</option>
              <option value="Maize">Maize (మొక్కజొన్న)</option>
              <option value="Groundnut">Groundnut (వేరుశనగ)</option>
            </select>
          </div>
          <div class="form-group">
            <label for="cd-symptoms">${isTe ? 'కనిపిస్తున్న లక్షణాలు' : 'Observed Symptoms'}</label>
            <input type="text" id="cd-symptoms" class="form-control" placeholder="e.g. diamond brown spots, curled leaves, pink worm">
          </div>
          <div class="form-group">
            <label for="cd-photo">${isTe ? 'ఆకు ఫోటో ఎంచుకోండి (Optional)' : 'Leaf / Crop Photo (Optional)'}</label>
            <input type="file" id="cd-photo" class="form-control" accept="image/*" capture="environment">
          </div>
        </div>
        <div id="cd-preview-wrap" style="margin:0.5rem 0;"></div>
        <button type="button" class="btn-modal-primary" id="btn-cd-analyze">🔍 ${isTe ? 'వ్యాధి విశ్లేషణ & సలహా పొందండి' : 'Analyze Symptoms / Image'}</button>
        <div id="cd-ai-result" style="margin-top:0.85rem;"></div>
      </div>

      <div class="platform-card">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.75rem;">
          <h4 style="margin:0;">📚 ${isTe ? 'ICAR / PJTSAU పంట రోగాల సూచిక (ఆఫ్‌లైన్ లభ్యం)' : 'ICAR / PJTSAU Crop Disease Reference (Works Offline)'}</h4>
          <input type="text" id="cd-filter" class="form-control" style="max-width:260px;" placeholder="Filter crop or disease...">
        </div>
        <div id="cd-list" class="weather-card-grid"></div>
      </div>
    `;

    const paintList = (filterText = '') => {
      const q = filterText.toLowerCase().trim();
      const rows = DISEASE_DB.filter((d) =>
        !q || `${d.crop} ${d.nameEn} ${d.nameTe} ${d.symptomsEn} ${d.symptomsTe}`.toLowerCase().includes(q)
      );
      document.getElementById('cd-list').innerHTML = rows.map((d) => `
        <div class="weather-alert-card rain-fair">
          <div class="weather-card-header">
            <div class="weather-district-name">${global.escapeHtml(isTe ? d.nameTe : d.nameEn)}</div>
            <span class="weather-condition-pill fair">${global.escapeHtml(d.crop)}</span>
          </div>
          <p style="font-size:0.84rem; margin:0 0 0.5rem;"><strong>${isTe ? 'లక్షణాలు:' : 'Symptoms:'}</strong> ${global.escapeHtml(isTe ? d.symptomsTe : d.symptomsEn)}</p>
          <div class="weather-advisory-box" style="margin-bottom:0.4rem;">
            <strong>💊 ${isTe ? 'నివారణ & మందు:' : 'Management:'}</strong> ${global.escapeHtml(isTe ? d.controlTe : d.controlEn)}
          </div>
          <small style="color:var(--text-muted);">Source: ${global.escapeHtml(d.source)}</small>
        </div>
      `).join('');
    };

    paintList('');
    document.getElementById('cd-filter').oninput = (e) => paintList(e.target.value);

    document.getElementById('cd-photo').onchange = (e) => {
      const file = e.target.files?.[0];
      const wrap = document.getElementById('cd-preview-wrap');
      if (!file) {
        uploadedImageDataUrl = '';
        wrap.innerHTML = '';
        return;
      }
      uploadedImageMime = file.type || 'image/jpeg';
      const reader = new FileReader();
      reader.onload = () => {
        uploadedImageDataUrl = String(reader.result || '');
        wrap.innerHTML = `<img src="${uploadedImageDataUrl}" alt="Leaf preview" style="max-height:160px; border-radius:10px; border:1px solid var(--border-color);">`;
      };
      reader.readAsDataURL(file);
    };

    document.getElementById('btn-cd-analyze').onclick = async () => {
      const crop = document.getElementById('cd-crop').value;
      const symptoms = document.getElementById('cd-symptoms').value.trim();
      const box = document.getElementById('cd-ai-result');

      const localMatches = DISEASE_DB.filter((d) =>
        d.crop.toLowerCase() === crop.toLowerCase() &&
        (!symptoms || `${d.nameEn} ${d.symptomsEn} ${d.symptomsTe}`.toLowerCase().includes(symptoms.toLowerCase()))
      );
      const localHtml = localMatches.length
        ? `<div style="margin-top:0.65rem; display:grid; gap:0.5rem;">${localMatches.map((m) => `
            <div class="weather-advisory-box">
              <strong>${global.escapeHtml(isTe ? m.nameTe : m.nameEn)}</strong><br>
              <small>${global.escapeHtml(isTe ? m.controlTe : m.controlEn)}</small>
            </div>`).join('')}</div>`
        : '';

      if (!symptoms && !uploadedImageDataUrl) {
        box.innerHTML = `
          <div class="weather-advisory-box" style="border-color:#d97706; background:#fffbeb; color:#92400e;">
            ⚠️ ${isTe ? 'దయచేసి లక్షణాలను నమోదు చేయండి లేదా ఆకు ఫోటో అప్‌లోడ్ చేయండి.' : 'Please enter observed symptoms or upload a leaf photo. Showing ICAR/PJTSAU matches for ' + global.escapeHtml(crop) + ':'}
          </div>
          ${localHtml}
        `;
        return;
      }

      box.innerHTML = '<p>⏳ Checking guidance...</p>';

      try {
        const res = await fetch('/api/disease-guide', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            crop,
            symptoms,
            imageBase64: uploadedImageDataUrl,
            mimeType: uploadedImageMime,
            lang: isTe ? 'te' : 'en'
          })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          box.innerHTML = `
            <div class="source-badge-strip">
              <span><strong>${isTe ? 'మూలం:' : 'Source:'}</strong> ${global.escapeHtml(data.source)}</span>
              <span class="status-badge status-reference">🤖 ${isTe ? 'AI సూచన (నిర్ధారణ కాదు)' : 'AI Suggestion (Not Confirmed Diagnosis)'}</span>
            </div>
            <div class="weather-advisory-box" style="border-color:var(--warn-border); background:var(--warn-bg); color:var(--warn-fg); margin-bottom:0.5rem;">
              ⚠️ ${isTe ? 'ఇది AI ప్రాథమిక సూచన మాత్రమే. మందు పిచికారీ చేసే ముందు స్థానిక AEO / KVK తో నిర్ధారించుకోండి.' : 'Advisory only — AI suggestions are probabilistic and NOT a confirmed diagnosis. Confirm with your local AEO/KVK before spraying.'}
            </div>
            <div class="weather-advisory-box">${global.escapeHtml(data.advice).replace(/\n/g, '<br>')}</div>
          `;
          return;
        }
        box.innerHTML = `
          <div class="weather-advisory-box" style="border-color:#d97706; background:#fffbeb; color:#92400e;">
            ℹ️ ${global.escapeHtml(data.message || data.error || 'AI Vision unavailable; showing ICAR/PJTSAU matches below.')}
          </div>
          ${localHtml}
        `;
      } catch {
        box.innerHTML = `
          <div class="weather-advisory-box" style="border-color:#d97706; background:#fffbeb; color:#92400e;">
            📴 Offline or serverless endpoint unavailable. Showing ICAR/PJTSAU matches for ${global.escapeHtml(crop)} below.
          </div>
          ${localHtml}
        `;
      }
      paintList(crop);
      if (localMatches.length) {
        global.AgroLegacy?.showToast(`Found ${localMatches.length} ICAR/PJTSAU disease guide(s) for ${crop}.`);
      }
    };
  }

  function renderSchemeCheckerView(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';

    container.innerHTML = `
      <div class="platform-hero">
        <h2>🏛️ ${isTe ? 'ప్రభుత్వ పథకాల అర్హత తనిఖీ (Official Eligibility Checker)' : 'Government Scheme Eligibility Checker (Central & State)'}</h2>
        <p>${isTe ? 'మీ భూమి, రాష్ట్రం & వర్గం ఆధారంగా అర్హమైన కేంద్ర/రాష్ట్ర పథకాలు మరియు అధికారిక పోర్టల్ లింకులు.' : 'Check eligibility across PM-KISAN, Rythu Bharosa, PMFBY Crop Insurance, KCC, TSMIP Drip & PM-KUSUM with official government links.'}</p>
      </div>

      <div class="platform-card">
        <div class="form-grid-3">
          <div class="form-group">
            <label for="sc-state">${isTe ? 'రాష్ట్రం' : 'State'}</label>
            <select id="sc-state" class="select-control">
              <option value="Telangana" selected>Telangana</option>
              <option value="Andhra Pradesh">Andhra Pradesh</option>
              <option value="Other">Other Indian State</option>
            </select>
          </div>
          <div class="form-group">
            <label for="sc-acres">${isTe ? 'భూమి విస్తీర్ణం (Acres)' : 'Landholding (Acres)'}</label>
            <input type="number" id="sc-acres" class="form-control" value="2.5" min="0" step="0.25">
          </div>
          <div class="form-group">
            <label for="sc-cat">${isTe ? 'వర్గం (Category)' : 'Farmer Category'}</label>
            <select id="sc-cat" class="select-control">
              <option value="small">BC / Small & Marginal</option>
              <option value="sc_st">SC / ST Farmer</option>
              <option value="other">Other / General</option>
            </select>
          </div>
        </div>
        <div class="form-grid-2" style="margin-top:0.5rem;">
          <label style="display:flex; gap:0.45rem; align-items:center;"><input type="checkbox" id="sc-land" checked> ${isTe ? 'నా పేరు మీద పట్టాదారు పాస్‌బుక్ / భూమి ఉంది' : 'I own agricultural land (Pattadar Passbook / RoR)'}</label>
          <label style="display:flex; gap:0.45rem; align-items:center;"><input type="checkbox" id="sc-tenant"> ${isTe ? 'కౌలు రైతు / RoFR గుర్తింపు ఉంది' : 'Verified tenant / RoFR cultivator'}</label>
          <label style="display:flex; gap:0.45rem; align-items:center;"><input type="checkbox" id="sc-water" checked> ${isTe ? 'బోరుబావి / బావి నీటి వనరు ఉంది' : 'Active borewell / well water source'}</label>
          <label style="display:flex; gap:0.45rem; align-items:center;"><input type="checkbox" id="sc-grid"> ${isTe ? 'ఇప్పటికే గ్రిడ్ ఎలక్ట్రిక్ అగ్రి మోటార్ ఉంది' : 'Already have grid-connected electric agri pump'}</label>
          <label style="display:flex; gap:0.45rem; align-items:center;"><input type="checkbox" id="sc-tax"> ${isTe ? 'ఆదాయపు పన్ను (Income Tax) చెల్లిస్తున్నాను' : 'Income tax payee in farmer family'}</label>
          <label style="display:flex; gap:0.45rem; align-items:center;"><input type="checkbox" id="sc-dairy"> ${isTe ? 'పాడి / మత్స్య సాగు ఉంది' : 'Allied dairy / fisheries activity'}</label>
        </div>
        <button type="button" class="btn-calc-large" id="btn-sc-check" style="margin-top:0.9rem;">✅ ${isTe ? 'అర్హత పథకాలు చూపించు' : 'Check Eligible Government Schemes'}</button>
        <div id="sc-results" style="margin-top:1rem;"></div>
      </div>
    `;

    const runCheck = () => {
      const form = {
        state: document.getElementById('sc-state').value,
        landAcres: Number(document.getElementById('sc-acres').value || 0),
        category: document.getElementById('sc-cat').value,
        ownsLand: document.getElementById('sc-land').checked,
        isTenantWithCard: document.getElementById('sc-tenant').checked,
        hasWaterSource: document.getElementById('sc-water').checked,
        hasGridAgriPump: document.getElementById('sc-grid').checked,
        paysIncomeTax: document.getElementById('sc-tax').checked,
        hasDairyFisheries: document.getElementById('sc-dairy').checked
      };

      const evaluated = SCHEMES_OFFICIAL.map((s) => ({
        ...s,
        eligible: s.check(form),
        reasonText: s.check(form)
          ? (typeof s.reasonOk === 'function' ? s.reasonOk(form) : s.reasonOk)
          : s.reasonNo
      }));

      const resEl = document.getElementById('sc-results');
      resEl.innerHTML = `
        <div class="weather-card-grid">
          ${evaluated.map((s) => `
            <div class="weather-alert-card ${s.eligible ? 'rain-fair' : 'rain-thunder'}">
              <div class="weather-card-header">
                <div class="weather-district-name">${global.escapeHtml(s.name)}</div>
                <span class="status-pill ${s.eligible ? 'live' : 'unavailable'}">${s.eligible ? (isTe ? '✓ అర్హత ఉంది' : '✓ Likely Eligible') : (isTe ? 'అర్హత లేదు' : 'Not Matched')}</span>
              </div>
              <div style="font-size:0.82rem; color:var(--text-sub); margin-bottom:0.4rem;"><strong>${global.escapeHtml(s.level)}</strong> • ${global.escapeHtml(s.benefit)}</div>
              <p style="font-size:0.84rem; margin:0 0 0.6rem;">${global.escapeHtml(s.reasonText)}</p>
              <a href="${s.portal}" target="_blank" rel="noopener noreferrer" class="scheme-portal-link">🌐 ${isTe ? 'అధికారిక పోర్టల్' : 'Official Portal'} ➔</a>
            </div>
          `).join('')}
        </div>
        <div class="result-export-bar">
          <button type="button" class="btn-export-pill" id="btn-sc-pdf">📄 ${isTe ? 'అర్హత PDF డౌన్‌లోడ్' : 'Download Eligibility PDF'}</button>
        </div>
      `;

      document.getElementById('btn-sc-pdf').onclick = () => {
        const rows = evaluated.map((s) => [s.name, `${s.eligible ? 'Likely Eligible' : 'Not Matched'} - ${s.portal}`]);
        const blob = global.AgroExports.buildPdfBlob('Government Scheme Eligibility Summary', `State: ${form.state} | Land: ${form.landAcres} Acres`, [
          { heading: 'Official Scheme Assessment (Verify on .gov.in portal)', rows }
        ]);
        global.AgroExports.triggerDownload(blob, 'agrocalc_scheme_eligibility.pdf');
      };
    };

    document.getElementById('btn-sc-check').onclick = runCheck;
    runCheck();
  }

  global.AgroDiseaseSchemes = {
    DISEASE_DB,
    SCHEMES_OFFICIAL,
    renderCropDiseaseView,
    renderSchemeCheckerView
  };
})(window);
