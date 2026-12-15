/**
 * AgroCalc 2.0 - Module 4: My Farm Manager
 * Offline-first IndexedDB / localStorage + optional Netlify Postgres (/api/farm) sync:
 *  - Saved Farmer Profiles (multiple farmers)
 *  - Multiple Farm Records
 *  - Income & Expense Tracker + Visual Chart
 *  - Irrigation & Fertilizer History Logs
 *  - Crop Calendar with Activity Reminders
 *  - PDF & Excel Report Exports
 */
(function (global) {
  'use strict';

  const STORAGE_KEY = 'agrocalc_farm_manager_v1';
  const icon = name => global.AgroIcons?.render(name, { size: 17 }) || '';
  let activeTab = 'overview';
  let farmFilter = '';

  function defaultState() {
    const pid = 'farmer-default';
    return {
      activeProfileId: pid,
      lastSyncedAt: null,
      lastBackedUpAt: null,
      profiles: [
        {
          id: pid,
          name: 'My Farm Profile',
          phone: '',
          village: '',
          mandal: '',
          district: '',
          state: 'Telangana',
          category: 'small',
          landAcres: 0
        }
      ],
      farms: [],
      transactions: [],
      debts: [],
      logs: [],
      tasks: []
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return normalizeFarmBackup(parsed);
    } catch {
      return defaultState();
    }
  }

  function normalizeFarmBackup(data) {
    const base = defaultState();
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Invalid farm backup.');
    const isRecord = (row) => row && typeof row === 'object' && !Array.isArray(row);
    const validId = (id) => typeof id === 'string' && /^[a-z0-9_-]{1,100}$/i.test(id);
    for (const key of ['profiles', 'farms', 'transactions', 'logs', 'tasks']) {
      if (Object.hasOwn(data, key)) {
        if (!Array.isArray(data[key]) || !data[key].every((row) =>
          isRecord(row) && validId(row.id) && (key === 'profiles' || validId(row.profileId)))) {
          throw new Error('Invalid farm records in backup.');
        }
        base[key] = data[key];
      }
    }
    if (!base.profiles.length) throw new Error('A farm backup needs at least one profile.');
    for (const key of ['activeProfileId', 'lastSyncedAt', 'lastBackedUpAt']) {
      if (typeof data[key] === 'string') base[key] = data[key];
    }
    if (Object.hasOwn(data, 'debts')) {
      if (!Array.isArray(data.debts) || !data.debts.every((debt) => isRecord(debt)
        && validId(debt.profileId) && typeof debt.title === 'string'
        && Number.isSafeInteger(debt.principalPaise) && debt.principalPaise > 0
        && Array.isArray(debt.payments) && debt.payments.every((item) => isRecord(item)
          && Number.isSafeInteger(item.paise) && item.paise > 0 && /^\d{4}-\d{2}-\d{2}$/.test(item.date))
        && debt.payments.reduce((sum, item) => sum + item.paise, 0) <= debt.principalPaise)) {
        throw new Error('Invalid debt records in backup.');
      }
      base.debts = data.debts;
    }
    return base;
  }

  function saveStore(state) {
    let saved = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      saved = true;
    } catch {}
    // Mirror into IndexedDB asynchronously when available for resilient offline storage
    if (typeof indexedDB !== 'undefined') {
      try {
        const req = indexedDB.open('AgroCalcFarmDB', 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains('state')) {
            req.result.createObjectStore('state');
          }
        };
        req.onsuccess = () => {
          try {
            const tx = req.result.transaction('state', 'readwrite');
            tx.objectStore('state').put(state, 'farm_store');
          } catch {}
        };
      } catch {}
    }
    return saved;
  }

  function debtOutstandingPaise(debt) {
    return debt.principalPaise - debt.payments.reduce((sum, item) => sum + item.paise, 0);
  }

  function csvCell(value) {
    let text = String(value ?? '').replace(/\r?\n/g, ' ');
    if (/^(?:\s*[=+\-@]|[\t\r])/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  function debtSummaryRows(debts) {
    return debts.map((debt) => {
      const outstanding = debtOutstandingPaise(debt);
      return [debt.title, (debt.principalPaise / 100).toFixed(2), ((debt.principalPaise - outstanding) / 100).toFixed(2), (outstanding / 100).toFixed(2)];
    });
  }

  function renderDebtTracker(body, state, profile, isTe, rerender) {
    const t = (english, telugu) => isTe ? telugu : english;
    const amount = (paise) => new Intl.NumberFormat(isTe ? 'te-IN' : 'en-IN', {
      style: 'currency', currency: 'INR'
    }).format(paise / 100);
    const remaining = debtOutstandingPaise;
    const debts = state.debts.filter((debt) => debt.profileId === profile.id);
    body.innerHTML = `
      <section class="platform-card farm-debt">
        <h3>${t('Farm debt and repayments', 'వ్యవసాయ అప్పులు మరియు చెల్లింపులు')}</h3>
        <p>${t('Track principal separately from interest and fees. Records are saved on this device and included in the farm JSON backup.',
          'వడ్డీ, రుసుములు కాకుండా అసలు మొత్తాన్ని నమోదు చేయండి. రికార్డులు ఈ పరికరంలో మరియు ఫామ్ JSON బ్యాకప్‌లో ఉంటాయి.')}</p>
        <form id="farm-debt-form" class="farm-debt-form">
          <label>${t('Loan or lender', 'రుణం లేదా రుణదాత')} <input name="title" class="form-control" maxlength="80" required></label>
          <label>${t('Principal (₹)', 'అసలు (₹)')} <input name="principal" class="form-control" type="number" min="0.01" max="1000000000" step="0.01" required></label>
          <button class="workspace-action" type="submit">${t('Add loan', 'రుణం జోడించండి')}</button>
        </form>
        <p id="farm-debt-status" role="status"></p>
        ${debts.length ? `<button type="button" class="workspace-action" id="farm-debt-csv">${t('Download debt summary CSV', 'రుణ సారాంశం CSV డౌన్‌లోడ్')}</button>
        <div class="farm-debt-list">${debts.map((debt, index) => `
          <section class="farm-debt-item">
            <h4>${global.escapeHtml(debt.title)}</h4>
            <p>${t('Principal', 'అసలు')} ${amount(debt.principalPaise)} · <strong>${t('Outstanding principal', 'బాకీ అసలు')} ${amount(remaining(debt))}</strong></p>
            ${remaining(debt) > 0 ? `<form class="farm-debt-form" data-debt-index="${index}">
              <label>${t('Principal payment (₹)', 'అసలు చెల్లింపు (₹)')} <input name="payment" class="form-control" type="number" min="0.01" max="${remaining(debt) / 100}" step="0.01" required></label>
              <button class="workspace-action" type="submit">${t('Record payment', 'చెల్లింపు నమోదు చేయండి')}</button>
            </form>` : `<p>${t('Paid in full', 'పూర్తిగా చెల్లించారు')}</p>`}
            ${debt.payments.length ? `<details><summary>${t('Payments', 'చెల్లింపులు')} (${debt.payments.length})</summary>
              <ul>${debt.payments.map((payment) => `<li>${global.escapeHtml(payment.date)} · ${amount(payment.paise)}</li>`).join('')}</ul></details>` : ''}
          </section>`).join('')}</div>` : `<p>${t('No loans recorded.', 'రుణాలు నమోదు కాలేదు.')}</p>`}
      </section>`;

    const status = body.querySelector('#farm-debt-status');
    body.querySelector('#farm-debt-csv')?.addEventListener('click', () => {
      const rows = [['Loan', 'Principal INR', 'Paid principal INR', 'Outstanding principal INR'], ...debtSummaryRows(debts)];
      const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n');
      global.AgroExports.triggerDownload(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }), 'agrocalc-debt-summary.csv');
    });
    const persist = () => {
      if (saveStore(state)) rerender();
      else status.textContent = t('The record could not be saved on this device.', 'ఈ పరికరంలో రికార్డును సేవ్ చేయలేకపోయాము.');
    };
    body.querySelector('#farm-debt-form').addEventListener('submit', (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const title = data.get('title').trim();
      const paise = Math.round(Number(data.get('principal')) * 100);
      if (!title || !event.currentTarget.checkValidity() || !Number.isSafeInteger(paise) || paise < 1) return;
      state.debts.push({ profileId: profile.id, title, principalPaise: paise, payments: [] });
      persist();
    });
    body.querySelectorAll('[data-debt-index]').forEach((form) => form.addEventListener('submit', (event) => {
      event.preventDefault();
      const debt = debts[Number(form.dataset.debtIndex)];
      const paise = Math.round(Number(new FormData(form).get('payment')) * 100);
      if (!form.checkValidity() || !Number.isSafeInteger(paise) || paise < 1 || paise > remaining(debt)) return;
      const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
      debt.payments.push({ paise, date });
      persist();
    }));
  }

  async function syncWithServer(state) {
    const profile = state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
    if (!profile) return { ok: false, error: 'No active profile' };
    try {
      const res = await fetch('/api/farm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          profile,
          farms: state.farms.filter((f) => f.profileId === profile.id),
          transactions: state.transactions.filter((t) => t.profileId === profile.id),
          logs: state.logs.filter((l) => l.profileId === profile.id),
          tasks: state.tasks.filter((t) => t.profileId === profile.id),
          debts: state.debts.filter((debt) => debt.profileId === profile.id)
        })
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        if (data.dbConnected) {
          state.lastSyncedAt = data.syncedAt || new Date().toISOString();
          saveStore(state);
        }
        return data;
      }
      return data;
    } catch {
      return { ok: false, offline: true, error: 'Offline: changes saved locally on this device.' };
    }
  }

  function addDaysIso(baseIso, days) {
    const d = new Date(baseIso + 'T00:00:00');
    if (isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  function generateCropSchedule(farm) {
    const base = farm.sowingDate || new Date().toISOString().slice(0, 10);
    const crop = (farm.crop || 'Crop').trim();
    const templates = [
      { offset: 0, title: `${crop}: Sowing / Transplanting & Basal Fertilizer` },
      { offset: 21, title: `${crop}: 1st Weeding & Top-Dress Urea` },
      { offset: 35, title: `${crop}: Pest Scouting & Preventive Spray Check` },
      { offset: 50, title: `${crop}: 2nd Top-Dress & Moisture Check` },
      { offset: 85, title: `${crop}: Pre-Harvest Drainage & Machinery Booking` },
      { offset: 115, title: `${crop}: Harvesting, Moisture Test & Mandi Sale` }
    ];
    return templates.map((tpl, idx) => ({
      id: `task-${Date.now()}-${idx}`,
      profileId: farm.profileId,
      farmId: farm.id,
      crop,
      taskTitle: tpl.title,
      dueDate: addDaysIso(base, tpl.offset),
      status: 'pending',
      reminderDays: 1
    }));
  }

  function renderIncomeExpenseChart(income, expense, t) {
    const maxVal = Math.max(1000, income, expense);
    const inH = Math.max(3, Math.round((income / maxVal) * 68));
    const exH = Math.max(3, Math.round((expense / maxVal) * 68));
    return `
      <svg viewBox="0 0 360 120" class="chart-bars-svg" role="img" aria-label="${t('Income and expense comparison', 'ఆదాయం, ఖర్చు పోలిక')}">
        <rect x="65" y="${95 - inH}" width="65" height="${inH}" rx="6" fill="#15803d" />
        <text x="97" y="${90 - inH}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">₹${ledgerAmount(income)}</text>
        <text x="97" y="112" text-anchor="middle" font-size="11" fill="currentColor">${t('Income', 'ఆదాయం')}</text>

        <rect x="215" y="${95 - exH}" width="65" height="${exH}" rx="6" fill="#dc2626" />
        <text x="247" y="${90 - exH}" text-anchor="middle" font-size="11" font-weight="700" fill="currentColor">₹${ledgerAmount(expense)}</text>
        <text x="247" y="112" text-anchor="middle" font-size="11" fill="currentColor">${t('Expense', 'ఖర్చు')}</text>
      </svg>
    `;
  }

  function ledgerAmount(value) {
    return Number(value).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function isStarterFarm(farm) {
    return farm.id === 'farm-1' && farm.profileId === 'farmer-default' &&
      farm.farmName === 'Main Paddy Field' && farm.crop === 'Paddy' &&
      farm.areaAcres === 2 && farm.soilType === 'Loamy / Black' && farm.irrigationType === 'Drip';
  }

  function renderFarmManagerView(container) {
    if (!container) return;
    const state = loadStore();
    const isTe = global.STATE?.lang === 'te';
    const profile = state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
    const farms = state.farms.filter((f) => f.profileId === profile.id);
    const registered = farms.filter(farm => !isStarterFarm(farm));
    if (farmFilter && !farms.some(farm => farm.id === farmFilter)) farmFilter = '';
    const txs = state.transactions.filter((t) => t.profileId === profile.id);
    const visibleTransactions = farmFilter ? txs.filter(tx => tx.farmId === farmFilter) : txs;
    const localDatabase = global.location.hostname === '127.0.0.1';
    const t = (en, te) => isTe ? te : en;
    const farmLabel = farm => global.escapeHtml(farm.farmName) +
      (isStarterFarm(farm) ? ' · ' + t('Starter example', 'పాత నమూనా') : '');
    const logs = state.logs.filter((l) => l.profileId === profile.id);
    const tasks = state.tasks.filter((t) => t.profileId === profile.id);

    const totalIncome = txs.filter((t) => t.kind === 'income').reduce((a, b) => a + Number(b.amount || 0), 0);
    const totalExpense = txs.filter((t) => t.kind === 'expense').reduce((a, b) => a + Number(b.amount || 0), 0);
    const netBalance = totalIncome - totalExpense;
    const outstanding = state.debts.filter(debt => debt.profileId === profile.id)
      .reduce((sum, debt) => sum + debtOutstandingPaise(debt), 0) / 100;
    const crops = new Map(farms.map(farm => [farm.id, farm.crop]));
    const cropTotals = new Map();
    for (const transaction of visibleTransactions) {
      const crop = crops.get(transaction.farmId) || t('General ledger', 'సాధారణ ఖాతా');
      const totals = cropTotals.get(crop) || { income: 0, expense: 0 };
      totals[transaction.kind === 'income' ? 'income' : 'expense'] += Number(transaction.amount) || 0;
      cropTotals.set(crop, totals);
    }
    const dueTasks = tasks.filter((t) => t.status === 'pending' && t.dueDate <= addDaysIso(new Date().toISOString().slice(0, 10), 3));

    container.innerHTML = `
      <section class="farm-workspace">
      <div class="platform-hero">
        <h2>${icon('farm')} ${t('My Farm', 'నా పొలం')}</h2>
        <p>${isTe ? 'రైతు ప్రొఫైల్స్, బహుళ పొలాలు, ఆదాయం-ఖర్చులు, సాగు/ఎరువుల రికార్డులు, పంట క్యాలెండర్ మరియు PDF/Excel రిపోర్టులు.' : 'Manage saved farmer profiles, multiple farms, income & expenses, irrigation/fertilizer history, crop calendar reminders, and PDF/Excel reports.'}</p>
      </div>

      <div class="farm-storage platform-card">
        <p><strong>${global.escapeHtml(profile.name)}</strong> · ${t('Saved on this device', 'ఈ పరికరంలో భద్రపరుస్తుంది')}</p>
        <p>${localDatabase ? t('Local database backup requires staff sign-in.', 'స్థానిక బ్యాకప్‌కు సిబ్బంది ప్రవేశం అవసరం.') : t('Cloud sync is unavailable.', 'క్లౌడ్ సమకాలీకరణ అందుబాటులో లేదు.')}
          ${state.lastBackedUpAt ? t('Last file backup: ', 'చివరి ఫైల్ బ్యాకప్: ') + new Date(state.lastBackedUpAt).toLocaleString('en-IN') : t('No file backup yet.', 'ఇంకా ఫైల్ బ్యాకప్ లేదు.')}</p>
        ${localDatabase && state.lastSyncedAt ? '<p>' + t('Last local snapshot: ', 'చివరి స్థానిక బ్యాకప్: ') + new Date(state.lastSyncedAt).toLocaleString('en-IN') + '</p>' : ''}
        <div style="display:flex; gap:0.4rem; flex-wrap:wrap; align-items:center;">
          ${localDatabase ? '<button type="button" class="btn-export-pill" id="btn-fm-sync">' + icon('download') + t('Save local snapshot', 'స్థానిక బ్యాకప్ భద్రపరచండి') + '</button>' : ''}
          ${global.location.hostname === '127.0.0.1' ? `<button type="button" class="btn-export-pill" id="btn-fm-db-out">${isTe ? 'డేటాబేస్ బ్యాకప్' : 'Download database backup'}</button>` : ''}
          <button type="button" class="btn-export-pill" id="btn-fm-json-out">💾 ${isTe ? 'JSON బ్యాకప్' : 'Export JSON'}</button>
          <button type="button" class="btn-export-pill" id="btn-fm-csv-out">📄 ${isTe ? 'CSV ఎక్స్‌పోర్ట్' : 'Export CSV'}</button>
          <button type="button" class="btn-export-pill" id="btn-fm-import">📥 ${isTe ? 'ఇంపోర్ట్ (JSON/CSV)' : 'Import JSON/CSV'}</button>
          <input type="file" id="fm-import-file" accept=".json,.csv,application/json,text/csv" style="display:none;">
          <button type="button" class="btn-export-pill" id="btn-fm-pdf">📄 PDF</button>
          <button type="button" class="btn-export-pill" id="btn-fm-xls">📊 Excel</button>
          <button type="button" class="btn-export-pill" id="btn-fm-clear" style="color:#dc2626; border-color:#fca5a5;">🗑️ ${isTe ? 'క్లియర్' : 'Clear Data'}</button>
        </div>
      </div>

      ${dueTasks.length ? `
        <div class="weather-advisory-box" style="border-color:#d97706; background:#fffbeb; color:#92400e;">
          🔔 <strong>${isTe ? 'రాబోయే పంట పనుల రిమైండర్:' : 'Upcoming Crop Calendar Reminders:'}</strong>
          ${dueTasks.slice(0, 3).map((t) => `<span style="display:inline-block; margin-left:0.5rem;">• ${global.escapeHtml(t.taskTitle)} (${global.escapeHtml(t.dueDate)})</span>`).join('')}
        </div>
      ` : ''}

      <div class="platform-tabs" role="group" aria-label="${t('Farm sections', 'పొలం విభాగాలు')}">
        <button type="button" class="platform-tab-btn ${activeTab === 'overview' ? 'active' : ''}" data-fm-tab="overview">📊 ${isTe ? 'సారాంశం & ఆదాయ-ఖర్చు' : 'Ledger & Summary'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'profiles' ? 'active' : ''}" data-fm-tab="profiles">👤 ${isTe ? 'ప్రొఫైల్స్ & పొలాలు' : 'Profiles & Farms'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'logs' ? 'active' : ''}" data-fm-tab="logs">💧 ${isTe ? 'నీరు & ఎరువుల రికార్డ్' : 'Irrigation & Fertilizer Logs'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'calendar' ? 'active' : ''}" data-fm-tab="calendar">📅 ${isTe ? 'పంట క్యాలెండర్ & రిమైండర్' : 'Crop Calendar'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'debts' ? 'active' : ''}" data-fm-tab="debts" aria-pressed="${activeTab === 'debts'}">${isTe ? 'రుణాలు' : 'Debt tracker'}</button>
      </div>

      <div id="fm-tab-body"></div>
      </section>
    `;

    container.querySelectorAll('[data-fm-tab]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.fmTab === activeTab));
      b.onclick = () => {
        activeTab = b.getAttribute('data-fm-tab');
        renderFarmManagerView(container);
        container.querySelector('[data-fm-tab="' + activeTab + '"]')?.focus();
      };
    });

    document.getElementById('btn-fm-sync')?.addEventListener('click', async () => {
      const res = await syncWithServer(state);
      global.AgroLegacy?.showToast(res.dbConnected ? (isTe ? 'స్థానిక బ్యాకప్ భద్రపడింది.' : 'Local snapshot saved.') : (res.message || res.error || 'Saved offline on device.'));
      renderFarmManagerView(container);
    });

    document.getElementById('btn-fm-db-out')?.addEventListener('click', async () => {
      try {
        const response = await fetch(`/api/farm?profileId=${encodeURIComponent(profile.id)}`, { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || !data.snapshot) throw new Error('Local snapshot unavailable');
        const snapshot = normalizeFarmBackup(data.snapshot);
        const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json;charset=utf-8' });
        global.AgroExports.triggerDownload(blob, 'agrocalc-local-farm-backup.json');
      } catch {
        global.AgroLegacy?.showToast(isTe ? 'ముందుగా ప్రవేశించి డేటాబేస్‌లో భద్రపరచండి.' : 'Sign in and save this profile to the local database first.');
      }
    });

    document.getElementById('btn-fm-json-out').onclick = () => {
      state.lastBackedUpAt = new Date().toISOString();
      saveStore(state);
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json;charset=utf-8' });
      global.AgroExports.triggerDownload(blob, `agrocalc_farm_backup_${new Date().toISOString().slice(0, 10)}.json`);
      renderFarmManagerView(container);
    };

    document.getElementById('btn-fm-csv-out').onclick = () => {
      state.lastBackedUpAt = new Date().toISOString();
      saveStore(state);
      const lines = [['RecordType', 'Date', 'KindOrCrop', 'CategoryOrSeason', 'TitleOrDetails', 'AmountOrAcres'].map(csvCell).join(',')];
      txs.forEach((t) => lines.push(['transaction', t.date, t.kind, t.category, t.title, t.amount].map(csvCell).join(',')));
      farms.forEach((f) => lines.push(['farm', f.sowingDate || '', f.crop, f.season, f.farmName, f.areaAcres].map(csvCell).join(',')));
      logs.forEach((l) => lines.push(['log', l.date, l.logType, '', l.summary, ''].map(csvCell).join(',')));
      tasks.forEach((t) => lines.push(['task', t.dueDate, t.crop, t.status, t.taskTitle, ''].map(csvCell).join(',')));
      const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      global.AgroExports.triggerDownload(blob, `agrocalc_farm_backup_${new Date().toISOString().slice(0, 10)}.csv`);
      renderFarmManagerView(container);
    };

    document.getElementById('btn-fm-import').onclick = () => document.getElementById('fm-import-file')?.click();
    document.getElementById('fm-import-file').onchange = async (ev) => {
      const file = ev.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      try {
        if (file.name.toLowerCase().endsWith('.json')) {
          const parsed = JSON.parse(text);
          if (!parsed || !Array.isArray(parsed.profiles) || !Array.isArray(parsed.farms)) {
            throw new Error('Invalid AgroCalc JSON backup format.');
          }
          const merged = normalizeFarmBackup(parsed);
          if (!saveStore(merged)) throw new Error('Could not save the farm backup.');
          global.AgroLegacy?.showToast('✅ JSON farm backup restored!');
          renderFarmManagerView(container);
          return;
        }
        // CSV import (transactions/farms/logs/tasks from exported AgroCalc CSV)
        const rows = text.split(/\r?\n/).map((r) => r.trim()).filter(Boolean).slice(1);
        let importedCount = 0;
        for (const line of rows) {
          const cols = line.split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((c) => c.replace(/^"|"$/g, '').replace(/""/g, '"'));
          const [rtype, dt, c1, c2, c3, c4] = cols;
          if (rtype === 'transaction' && c3) {
            state.transactions.push({ id: `tx-imp-${Date.now()}-${importedCount}`, profileId: profile.id, date: dt || new Date().toISOString().slice(0, 10), kind: c1 === 'income' ? 'income' : 'expense', category: c2 || 'general', title: c3, amount: Math.max(0, Number(c4) || 0) });
            importedCount++;
          } else if (rtype === 'farm' && c3) {
            state.farms.push({ id: `farm-imp-${Date.now()}-${importedCount}`, profileId: profile.id, sowingDate: dt || new Date().toISOString().slice(0, 10), crop: c1 || 'Paddy', season: c2 || 'Rabi', farmName: c3, areaAcres: Number(c4) || 1, irrigationType: 'Drip' });
            importedCount++;
          } else if (rtype === 'log' && c3) {
            state.logs.push({ id: `log-imp-${Date.now()}-${importedCount}`, profileId: profile.id, date: dt || new Date().toISOString().slice(0, 10), logType: ['irrigation', 'fertilizer', 'crop'].includes(c1) ? c1 : 'crop', summary: c3 });
            importedCount++;
          } else if (rtype === 'task' && c3) {
            state.tasks.push({ id: `task-imp-${Date.now()}-${importedCount}`, profileId: profile.id, dueDate: dt || new Date().toISOString().slice(0, 10), crop: c1 || 'Crop', status: c2 === 'done' ? 'done' : 'pending', taskTitle: c3 });
            importedCount++;
          }
        }
        saveStore(state);
        global.AgroLegacy?.showToast(`✅ Imported ${importedCount} CSV records!`);
        renderFarmManagerView(container);
      } catch (err) {
        global.AgroLegacy?.showToast('⚠️ ' + (err.message || 'Could not import backup file.'));
      }
    };

    document.getElementById('btn-fm-clear').onclick = () => {
      const msg1 = isTe
        ? '⚠️ హెచ్చరిక: ఇది మీ పరికరంలోని అన్ని ఫామ్ రికార్డులు, ఖాతాలు మరియు క్యాలెండర్‌ను శాశ్వతంగా తొలగిస్తుంది! ముందుగా JSON/CSV బ్యాకప్ డౌన్‌లోడ్ చేసుకోండి. కొనసాగాలా?'
        : '⚠️ WARNING: This will permanently erase all farm profiles, transactions, logs & crop calendar on this device! Export JSON/CSV backup first. Continue?';
      if (!global.confirm?.(msg1)) return;
      const msg2 = isTe ? 'నిర్ధారించండి: అన్ని ఫామ్ డేటాను తొలగించమంటారా?' : 'Final Confirmation: Reset My Farm Manager to empty defaults?';
      if (!global.confirm?.(msg2)) return;
      const fresh = defaultState();
      saveStore(fresh);
      global.AgroLegacy?.showToast('🗑️ Farm Manager data cleared.');
      renderFarmManagerView(container);
    };

    document.getElementById('btn-fm-pdf').onclick = () => {
      const blob = global.AgroExports.buildPdfBlob(
        `Farm Manager Report: ${profile.name}`,
        `Village: ${profile.village}, ${profile.district} (${profile.state}) | Total Farms: ${farms.length}`,
        [
          { heading: 'Financial Summary', rows: [['Total Income', `Rs.${totalIncome}`], ['Total Expense', `Rs.${totalExpense}`], ['Net Balance', `Rs.${netBalance}`]] },
          { heading: 'Farms', rows: farms.map((f) => [f.farmName, `${f.crop} | ${f.areaAcres} Ac | ${f.season}`]) },
          { heading: 'Transactions', rows: txs.slice(0, 30).map((t) => [`${t.date} (${t.kind})`, `${t.title}: Rs.${t.amount}`]) },
          { heading: 'Crop Calendar', rows: tasks.slice(0, 25).map((t) => [t.dueDate, `[${t.status}] ${t.taskTitle}`]) },
          { heading: 'Outstanding Loan Principal', rows: debtSummaryRows(state.debts.filter((debt) => debt.profileId === profile.id)).map(([title, principal, paid, outstanding]) => [title, `Rs.${outstanding} outstanding (Rs.${paid} paid of Rs.${principal})`]) }
        ]
      );
      global.AgroExports.triggerDownload(blob, `farm_report_${profile.id}.pdf`);
    };

    document.getElementById('btn-fm-xls').onclick = () => {
      const rows = [
        ...txs.map((t) => ['Transaction', t.date, t.kind, t.category, t.title, Number(t.amount)]),
        ...logs.map((l) => ['Field Log', l.date, l.logType, '-', l.summary, 0]),
        ...tasks.map((t) => ['Calendar', t.dueDate, t.status, t.crop, t.taskTitle, 0])
      ];
      const blob = global.AgroExports.buildExcelBlob('FarmRecords', ['Module', 'Date', 'Type', 'Category', 'Details', 'Amount'], rows);
      global.AgroExports.triggerDownload(blob, `farm_records_${profile.id}.xls`);
    };

    const body = document.getElementById('fm-tab-body');

    if (activeTab === 'debts') {
      renderDebtTracker(body, state, profile, isTe, () => renderFarmManagerView(container));
    } else if (activeTab === 'overview') {
      body.innerHTML = `
        <div class="kpi-grid-4">
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'మొత్తం ఆదాయం' : 'Total Income'}</div><div class="kpi-tile-val">₹${ledgerAmount(totalIncome)}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'మొత్తం ఖర్చులు' : 'Total Expenses'}</div><div class="kpi-tile-val">₹${ledgerAmount(totalExpense)}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'నికర లాభం / బ్యాలెన్స్' : 'Net Farm Balance'}</div><div class="kpi-tile-val">${netBalance >= 0 ? '₹' : '-₹'}${ledgerAmount(Math.abs(netBalance))}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${t('Outstanding principal', 'బాకీ అసలు')}</div><div class="kpi-tile-val">₹${ledgerAmount(outstanding)}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'నమోదైన పొలాలు' : 'Registered Farms'}</div><div class="kpi-tile-val">${registered.length} (${registered.reduce((a, b) => a + Number(b.areaAcres || 0), 0).toFixed(1)} ac)</div></div>
        </div>

        <div class="platform-card">
          <h4>${isTe ? 'ఆదాయం / ఖర్చు నమోదు చేయండి' : 'Add Income or Expense Entry'}</h4>
          <form id="farm-entry-form">
          <div class="form-grid-3" style="margin-top:0.6rem;">
            <div class="form-group">
              <label for="tx-kind">${t('Type', 'రకం')}</label>
              <select id="tx-kind" class="select-control"><option value="expense">Expense (ఖర్చు)</option><option value="income">Income (ఆదాయం)</option></select>
            </div>
            <div class="form-group">
              <label for="tx-cat">${t('Category', 'వర్గం')}</label>
              <select id="tx-cat" class="select-control">
                <option value="seed">Seed / Nursery</option>
                <option value="fertilizer">Fertilizer</option>
                <option value="pesticide">Pesticide</option>
                <option value="labour">Labour & Machinery</option>
                <option value="irrigation">Irrigation / Power</option>
                <option value="mandi_sale">Mandi Crop Sale</option>
                <option value="subsidy">Govt Scheme / Subsidy</option>
              </select>
            </div>
            <div class="form-group">
              <label for="tx-farm">${t('Farm', 'పొలం')}</label>
              <select id="tx-farm" class="select-control">
                <option value="">${t('General ledger', 'సాధారణ ఖాతా')}</option>
                ${registered.map(f => `<option value="${f.id}" ${farmFilter === f.id ? 'selected' : ''}>${farmLabel(f)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-grid-3">
            <div class="form-group"><label for="tx-title">${t('Description', 'వివరాలు')}</label><input type="text" id="tx-title" class="form-control"></div>
            <div class="form-group"><label for="tx-amount">${t('Amount (₹)', 'మొత్తం (₹)')}</label><input type="number" id="tx-amount" class="form-control" min="0" step="0.01" inputmode="decimal" placeholder="2500"></div>
            <div class="form-group"><label for="tx-date">${t('Date', 'తేదీ')}</label><input type="date" id="tx-date" class="form-control" value="${new Date().toISOString().slice(0, 10)}"></div>
          </div>
          <p id="tx-error" role="status" class="worksheet-validation" hidden></p>
          <button type="submit" class="btn-modal-primary" id="btn-tx-add">${isTe ? 'నమోదును భద్రపరచండి' : 'Save entry'}</button>
          </form>
        </div>

        <div class="platform-card">
          <h4>${isTe ? 'ఆదాయ వ్యయ విశ్లేషణ' : 'Income vs Expense Overview'}</h4>
          ${renderIncomeExpenseChart(totalIncome, totalExpense, t)}
          <div class="studio-ledger-tools">
          <label class="farm-filter" for="fm-farm-filter">${t('Filter by farm', 'పొలం వారీగా చూడండి')}
            <select id="fm-farm-filter" class="select-control">
              <option value="">${t('All entries', 'అన్ని నమోదులు')}</option>
              ${farms.map(f => `<option value="${f.id}" ${farmFilter === f.id ? 'selected' : ''}>${farmLabel(f)}</option>`).join('')}
            </select>
          </label>
          <label for="fm-ledger-search">${t('Search transactions', 'లావాదేవీలను వెతకండి')}
            <input class="form-control" type="search" id="fm-ledger-search" placeholder="${t('Description, category or date', 'వివరాలు, వర్గం లేదా తేదీ')}">
          </label>
          </div>
          <p id="fm-ledger-status" role="status"></p>
          <div class="data-table-wrap" tabindex="0" role="region" aria-label="${t('Transactions', 'లావాదేవీలు')}">
            <table class="agro-table">
              <thead><tr><th>${t('Date', 'తేదీ')}</th><th>${t('Type', 'రకం')}</th><th>${t('Category', 'వర్గం')}</th><th>${t('Description', 'వివరాలు')}</th><th>${t('Amount', 'మొత్తం')}</th><th>${t('Actions', 'చర్యలు')}</th></tr></thead>
              <tbody>
                ${visibleTransactions.length ? visibleTransactions.map((tx) => `
                  <tr data-ledger-entry>
                    <td>${global.escapeHtml(tx.date)}</td>
                    <td><span class="status-pill ${tx.kind === 'income' ? 'live' : 'unavailable'}">${tx.kind === 'income' ? t('Income', 'ఆదాయం') : t('Expense', 'ఖర్చు')}</span></td>
                    <td>${global.escapeHtml(tx.category)}</td>
                    <td>${global.escapeHtml(tx.title)}</td>
                    <td><strong>₹${ledgerAmount(tx.amount)}</strong></td>
                    <td><button type="button" class="btn-dev-delete" data-del-tx="${tx.id}" aria-label="${t('Delete entry', 'నమోదును తొలగించండి')}">${icon('trash')}</button></td>
                  </tr>
                `).join('') : `<tr><td colspan="6">${t('No transactions for this selection.', 'ఈ ఎంపికలో లావాదేవీలు లేవు.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
        <div class="platform-card">
          <h4>${t('Crop financial summary', 'పంట వారీ ఆదాయ వ్యయాలు')}</h4>
          ${cropTotals.size ? `<div class="data-table-wrap" tabindex="0" role="region" aria-label="${t('Crop financial summary', 'పంట వారీ ఆదాయ వ్యయాలు')}"><table class="agro-table">
            <thead><tr><th scope="col">${t('Crop', 'పంట')}</th><th scope="col">${t('Income', 'ఆదాయం')}</th><th scope="col">${t('Expenses', 'ఖర్చులు')}</th><th scope="col">${t('Balance', 'మిగులు')}</th></tr></thead>
            <tbody>${[...cropTotals].map(([crop, total]) => `<tr><th scope="row">${global.escapeHtml(crop)}</th><td>₹${ledgerAmount(total.income)}</td><td>₹${ledgerAmount(total.expense)}</td><td>₹${ledgerAmount(total.income - total.expense)}</td></tr>`).join('')}</tbody>
          </table></div>` : `<p>${t('Record income or an expense to see a summary.', 'సారాంశం కోసం ఆదాయం లేదా ఖర్చు నమోదు చేయండి.')}</p>`}
        </div>
      `;

      document.getElementById('fm-farm-filter').onchange = (event) => {
        farmFilter = event.target.value;
        renderFarmManagerView(container);
        document.getElementById('fm-farm-filter').focus();
      };
      document.getElementById('fm-ledger-search').oninput = event => {
        const query = event.target.value.toLowerCase().trim();
        const rows = [...body.querySelectorAll('[data-ledger-entry]')];
        rows.forEach(row => { row.hidden = query && !row.textContent.toLowerCase().includes(query); });
        document.getElementById('fm-ledger-status').textContent = query && !rows.some(row => !row.hidden)
          ? t('No transactions match your search.', 'మీ శోధనకు లావాదేవీలు దొరకలేదు.') : '';
      };
      document.getElementById('farm-entry-form').onsubmit = (event) => {
        event.preventDefault();
        const title = document.getElementById('tx-title').value.trim();
        const amount = Number(document.getElementById('tx-amount').value);
        if (!title || !Number.isFinite(amount) || amount <= 0) {
          const error = document.getElementById('tx-error');
          error.textContent = t('Enter a description and a positive amount.', 'వివరాలు, సున్నా కంటే ఎక్కువ మొత్తాన్ని నమోదు చేయండి.');
          error.hidden = false;
          return;
        }
        state.transactions.unshift({
          id: `tx-${Date.now()}`,
          profileId: profile.id,
          farmId: document.getElementById('tx-farm').value,
          kind: document.getElementById('tx-kind').value,
          category: document.getElementById('tx-cat').value,
          title,
          amount,
          date: document.getElementById('tx-date').value || new Date().toISOString().slice(0, 10)
        });
        saveStore(state);
        renderFarmManagerView(container);
      };

      body.querySelectorAll('[data-del-tx]').forEach((b) => {
        b.onclick = () => {
          if (!global.confirm(t('Delete this transaction from this device?', 'ఈ లావాదేవీని ఈ పరికరం నుంచి తొలగించాలా?'))) return;
          const id = b.getAttribute('data-del-tx');
          state.transactions = state.transactions.filter((x) => x.id !== id);
          saveStore(state);
          renderFarmManagerView(container);
        };
      });
    } else if (activeTab === 'profiles') {
      body.innerHTML = `
        <div class="platform-card">
          <h4>${isTe ? 'సేవ్ చేసిన రైతు ప్రొఫైల్స్' : 'Saved Farmer Profiles'}</h4>
          <div class="form-grid-2" style="margin-top:0.5rem;">
            <div class="form-group">
              <label>Switch Active Profile</label>
              <select id="fm-profile-switch" class="select-control">
                ${state.profiles.map((p) => `<option value="${p.id}" ${p.id === profile.id ? 'selected' : ''}>${global.escapeHtml(p.name)} (${global.escapeHtml(p.village || p.district || 'India')})</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Add New Farmer Profile</label>
              <div style="display:flex; gap:0.4rem;">
                <input type="text" id="fm-new-name" class="form-control" placeholder="Farmer Name">
                <input type="text" id="fm-new-village" class="form-control" placeholder="Village">
                <button type="button" class="btn-modal-primary" id="btn-add-profile">+</button>
              </div>
            </div>
          </div>
          <div class="form-grid-3" style="margin-top:0.5rem;">
            <div class="form-group"><label>District</label><input type="text" id="fp-dist" class="form-control" value="${global.escapeHtml(profile.district || '')}"></div>
            <div class="form-group"><label>State</label><input type="text" id="fp-state" class="form-control" value="${global.escapeHtml(profile.state || 'Telangana')}"></div>
            <div class="form-group"><label>Total Land (Acres)</label><input type="number" id="fp-acres" class="form-control" value="${profile.landAcres || 0}" step="0.25" min="0"></div>
          </div>
          <button type="button" class="btn-export-pill" id="btn-save-profile">💾 Update Active Profile</button>
        </div>

        <div class="platform-card">
          <h4>${isTe ? 'పొలాల రికార్డులు (Multiple Farm Records)' : 'Multiple Farm Records'}</h4>
          <div class="form-grid-3" style="margin-top:0.5rem;">
            <div class="form-group"><label>Farm / Plot Name</label><input type="text" id="nf-name" class="form-control" placeholder="e.g. Borewell North Plot"></div>
            <div class="form-group"><label>Crop</label><input type="text" id="nf-crop" class="form-control" placeholder="Paddy / Cotton / Mirchi"></div>
            <div class="form-group"><label>Area (Acres)</label><input type="number" id="nf-area" class="form-control" value="2" step="0.25" min="0.1"></div>
          </div>
          <div class="form-grid-3">
            <div class="form-group"><label>Season</label><select id="nf-season" class="select-control"><option>Kharif</option><option>Rabi</option><option>Yasangi</option></select></div>
            <div class="form-group"><label>Irrigation</label><select id="nf-irrig" class="select-control"><option>Drip</option><option>Borewell Flood</option><option>Canal</option><option>Rainfed</option></select></div>
            <div class="form-group"><label>Sowing Date</label><input type="date" id="nf-sow" class="form-control" value="${new Date().toISOString().slice(0, 10)}"></div>
          </div>
          <button type="button" class="btn-modal-primary" id="btn-add-farm">+ Add Farm Record & Generate Crop Calendar</button>

          <div class="data-table-wrap" style="margin-top:0.85rem;">
            <table class="agro-table">
              <thead><tr><th>Farm Name</th><th>Crop</th><th>Season</th><th>Area</th><th>Irrigation</th><th>Sowing Date</th></tr></thead>
              <tbody>
                ${farms.length ? farms.map(f => `<tr><td><strong>${farmLabel(f)}</strong></td><td>${global.escapeHtml(f.crop)}</td><td>${global.escapeHtml(f.season)}</td><td>${global.escapeHtml(f.areaAcres)} ac</td><td>${global.escapeHtml(f.irrigationType)}</td><td>${global.escapeHtml(f.sowingDate)}</td></tr>`).join('') : `<tr><td colspan="6">${t('No farm records yet.', 'ఇంకా పొలం రికార్డులు లేవు.')}</td></tr>`}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('fm-profile-switch').onchange = (e) => {
        state.activeProfileId = e.target.value;
        saveStore(state);
        renderFarmManagerView(container);
      };

      document.getElementById('btn-add-profile').onclick = () => {
        const name = document.getElementById('fm-new-name').value.trim();
        const village = document.getElementById('fm-new-village').value.trim();
        if (!name) return;
        const pid = `farmer-${Date.now()}`;
        state.profiles.push({ id: pid, name, village, district: village, state: 'Telangana', category: 'small', landAcres: 0 });
        state.activeProfileId = pid;
        saveStore(state);
        renderFarmManagerView(container);
      };

      document.getElementById('btn-save-profile').onclick = () => {
        profile.district = document.getElementById('fp-dist').value.trim();
        profile.state = document.getElementById('fp-state').value.trim();
        profile.landAcres = Number(document.getElementById('fp-acres').value || 0);
        saveStore(state);
        global.AgroLegacy?.showToast('✅ Profile updated');
      };

      document.getElementById('btn-add-farm').onclick = () => {
        const farmName = document.getElementById('nf-name').value.trim();
        const crop = document.getElementById('nf-crop').value.trim() || 'Paddy';
        if (!farmName) {
          global.AgroLegacy?.showToast('Enter a farm name.');
          return;
        }
        const farm = {
          id: `farm-${Date.now()}`,
          profileId: profile.id,
          farmName,
          crop,
          season: document.getElementById('nf-season').value,
          areaAcres: Number(document.getElementById('nf-area').value || 1),
          irrigationType: document.getElementById('nf-irrig').value,
          sowingDate: document.getElementById('nf-sow').value || new Date().toISOString().slice(0, 10)
        };
        state.farms.push(farm);
        state.tasks.push(...generateCropSchedule(farm));
        saveStore(state);
        global.AgroLegacy?.showToast('🌾 Farm & Crop Calendar added!');
        renderFarmManagerView(container);
      };
    } else if (activeTab === 'logs') {
      body.innerHTML = `
        <div class="platform-card">
          <h4>${isTe ? 'నీటి పారుదల, ఎరువులు & పంట రికార్డు' : 'Log Irrigation, Fertilizer or Crop Operation'}</h4>
          <div class="form-grid-3" style="margin-top:0.5rem;">
            <div class="form-group"><label>Log Type</label><select id="lg-type" class="select-control"><option value="irrigation">💧 Irrigation Record</option><option value="fertilizer">🌱 Fertilizer History</option><option value="crop">🌾 Crop / Spray Observation</option></select></div>
            <div class="form-group"><label>Farm</label><select id="lg-farm" class="select-control">${farms.map((f) => `<option value="${f.id}">${global.escapeHtml(f.farmName)}</option>`).join('')}</select></div>
            <div class="form-group"><label>Date</label><input type="date" id="lg-date" class="form-control" value="${new Date().toISOString().slice(0, 10)}"></div>
          </div>
          <div class="form-group"><label>Details (e.g., 3 hrs drip / 2 bags Urea + 1 DAP)</label><input type="text" id="lg-summary" class="form-control" placeholder="Enter details..."></div>
          <button type="button" class="btn-modal-primary" id="btn-lg-add">+ Save Log</button>

          <div class="data-table-wrap" style="margin-top:0.85rem;">
            <table class="agro-table">
              <thead><tr><th>Date</th><th>Type</th><th>Details</th></tr></thead>
              <tbody>
                ${logs.length ? logs.map((l) => `<tr><td>${global.escapeHtml(l.date)}</td><td>${global.escapeHtml(l.logType)}</td><td>${global.escapeHtml(l.summary)}</td></tr>`).join('') : '<tr><td colspan="3">No field logs yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btn-lg-add').onclick = () => {
        const summary = document.getElementById('lg-summary').value.trim();
        if (!summary) return;
        state.logs.unshift({
          id: `log-${Date.now()}`,
          profileId: profile.id,
          farmId: document.getElementById('lg-farm').value,
          logType: document.getElementById('lg-type').value,
          summary,
          date: document.getElementById('lg-date').value || new Date().toISOString().slice(0, 10)
        });
        saveStore(state);
        renderFarmManagerView(container);
      };
    } else if (activeTab === 'calendar') {
      body.innerHTML = `
        <div class="platform-card">
          <h4>📅 ${isTe ? 'పంట క్యాలెండర్ & యాక్టివిటీ రిమైండర్లు' : 'Crop Calendar & Activity Reminders'}</h4>
          <div class="form-grid-3" style="margin-top:0.5rem;">
            <div class="form-group"><label>Crop</label><input type="text" id="ct-crop" class="form-control" value="${global.escapeHtml(farms[0]?.crop || 'Paddy')}"></div>
            <div class="form-group"><label>Activity / Reminder</label><input type="text" id="ct-title" class="form-control" placeholder="e.g. Apply Potash top-dressing"></div>
            <div class="form-group"><label>Due Date</label><input type="date" id="ct-date" class="form-control" value="${new Date().toISOString().slice(0, 10)}"></div>
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn-modal-primary" id="btn-ct-add">+ Add Reminder</button>
            <button type="button" class="btn-export-pill" id="btn-ct-notify">🔔 Test Notification Alert</button>
          </div>

          <div class="data-table-wrap" style="margin-top:0.85rem;">
            <table class="agro-table">
              <thead><tr><th>Due Date</th><th>Crop</th><th>Task</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${tasks.length ? tasks.map((t) => `
                  <tr>
                    <td>${global.escapeHtml(t.dueDate)}</td>
                    <td>${global.escapeHtml(t.crop)}</td>
                    <td>${global.escapeHtml(t.taskTitle)}</td>
                    <td><span class="status-pill ${t.status === 'done' ? 'live' : 'cached'}">${t.status}</span></td>
                    <td><button type="button" class="btn-export-pill" data-toggle-task="${t.id}">${t.status === 'done' ? 'Reopen' : '✓ Done'}</button></td>
                  </tr>
                `).join('') : '<tr><td colspan="5">Add a farm or task above to populate your crop calendar.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btn-ct-add').onclick = () => {
        const taskTitle = document.getElementById('ct-title').value.trim();
        if (!taskTitle) return;
        state.tasks.push({
          id: `task-${Date.now()}`,
          profileId: profile.id,
          farmId: farms[0]?.id || '',
          crop: document.getElementById('ct-crop').value.trim() || 'Crop',
          taskTitle,
          dueDate: document.getElementById('ct-date').value || new Date().toISOString().slice(0, 10),
          status: 'pending',
          reminderDays: 1
        });
        saveStore(state);
        renderFarmManagerView(container);
      };

      document.getElementById('btn-ct-notify').onclick = () => {
        if (typeof global.requestPushPermission === 'function') global.requestPushPermission();
        else global.AgroLegacy?.showToast('🔔 Reminder checked!');
      };

      body.querySelectorAll('[data-toggle-task]').forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute('data-toggle-task');
          const t = state.tasks.find((x) => x.id === id);
          if (t) t.status = t.status === 'done' ? 'pending' : 'done';
          saveStore(state);
          renderFarmManagerView(container);
        };
      });
    }
  }

  global.AgroFarmManager = {
    renderFarmManagerView,
    loadStore
  };
})(window);
