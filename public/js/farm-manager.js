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
  let activeTab = 'overview';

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
          village: 'Suryapet',
          mandal: '',
          district: 'Suryapet',
          state: 'Telangana',
          category: 'small',
          landAcres: 2
        }
      ],
      farms: [
        {
          id: 'farm-1',
          profileId: pid,
          farmName: 'Main Paddy Field',
          crop: 'Paddy',
          season: 'Rabi',
          areaAcres: 2,
          soilType: 'Loamy / Black',
          irrigationType: 'Drip',
          sowingDate: new Date().toISOString().slice(0, 10)
        }
      ],
      transactions: [],
      logs: [],
      tasks: [],
      debts: [],
      passbooks: []
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return Object.assign(defaultState(), parsed);
    } catch {
      return defaultState();
    }
  }

  function saveStore(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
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
          tasks: state.tasks.filter((t) => t.profileId === profile.id)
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

  function renderIncomeExpenseChart(income, expense) {
    const maxVal = Math.max(1000, income, expense);
    const inH = Math.round((income / maxVal) * 85);
    const exH = Math.round((expense / maxVal) * 85);
    return `
      <svg viewBox="0 0 360 120" class="chart-bars-svg" style="max-width:380px;" role="img" aria-label="Income vs Expense Chart">
        <rect x="65" y="${95 - inH}" width="65" height="${Math.max(4, inH)}" rx="6" fill="#15803d" />
        <text x="97" y="${90 - inH}" text-anchor="middle" font-size="11" font-weight="700" fill="#15803d">₹${Math.round(income).toLocaleString('en-IN')}</text>
        <text x="97" y="112" text-anchor="middle" font-size="11" fill="#334155">Income</text>

        <rect x="215" y="${95 - exH}" width="65" height="${Math.max(4, exH)}" rx="6" fill="#dc2626" />
        <text x="247" y="${90 - exH}" text-anchor="middle" font-size="11" font-weight="700" fill="#dc2626">₹${Math.round(expense).toLocaleString('en-IN')}</text>
        <text x="247" y="112" text-anchor="middle" font-size="11" fill="#334155">Expense</text>
      </svg>
    `;
  }

  function renderFarmManagerView(container) {
    if (!container) return;
    const state = loadStore();
    const isTe = global.STATE?.lang === 'te';
    const profile = state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
    const farms = state.farms.filter((f) => f.profileId === profile.id);
    const txs = state.transactions.filter((t) => t.profileId === profile.id);
    const logs = state.logs.filter((l) => l.profileId === profile.id);
    const tasks = state.tasks.filter((t) => t.profileId === profile.id);
    const debts = (state.debts || []).filter((d) => d.profileId === profile.id);
    const passbooks = (state.passbooks || []).filter((p) => p.profileId === profile.id);

    const totalIncome = txs.filter((t) => t.kind === 'income').reduce((a, b) => a + Number(b.amount || 0), 0);
    const totalExpense = txs.filter((t) => t.kind === 'expense').reduce((a, b) => a + Number(b.amount || 0), 0);
    const netBalance = totalIncome - totalExpense;
    const dueTasks = tasks.filter((t) => t.status === 'pending' && t.dueDate <= addDaysIso(new Date().toISOString().slice(0, 10), 3));

    container.innerHTML = `
      <div class="platform-hero">
        <h2>🚜 ${isTe ? 'నా ఫామ్ మేనేజర్ (Farmer Profiles, Ledger & Crop Calendar)' : 'My Farm Manager: Profiles, Ledger & Crop Calendar'}</h2>
        <p>${isTe ? 'రైతు ప్రొఫైల్స్, బహుళ పొలాలు, ఆదాయం-ఖర్చులు, సాగు/ఎరువుల రికార్డులు, పంట క్యాలెండర్ మరియు PDF/Excel రిపోర్టులు.' : 'Manage saved farmer profiles, multiple farms, income & expenses, irrigation/fertilizer history, crop calendar reminders, and PDF/Excel reports.'}</p>
      </div>

      <div class="source-badge-strip">
        <span>👤 <strong>${global.escapeHtml(profile.name)}</strong> (${global.escapeHtml(profile.village || profile.district || 'India')}) • ${farms.length} ${isTe ? 'పొలాలు' : 'Farms'} • ${state.lastSyncedAt ? 'Synced ' + new Date(state.lastSyncedAt).toLocaleString('en-IN') : 'Saved Offline on Device'} • ${state.lastBackedUpAt ? (isTe ? 'చివరి బ్యాకప్: ' : 'Last Backed Up: ') + new Date(state.lastBackedUpAt).toLocaleString('en-IN') : (isTe ? 'ఇంకా బ్యాకప్ తీసుకోలేదు' : 'Not backed up yet')}</span>
        <div style="display:flex; gap:0.4rem; flex-wrap:wrap; align-items:center;">
          <button type="button" class="btn-export-pill" id="btn-fm-sync">☁️ ${isTe ? 'క్లౌడ్ సింక్' : 'Sync DB'}</button>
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

      <div class="platform-tabs">
        <button type="button" class="platform-tab-btn ${activeTab === 'overview' ? 'active' : ''}" data-fm-tab="overview">📊 ${isTe ? 'సారాంశం & ఆదాయ-ఖర్చు' : 'Ledger & Summary'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'profiles' ? 'active' : ''}" data-fm-tab="profiles">👤 ${isTe ? 'ప్రొఫైల్స్ & పొలాలు' : 'Profiles & Farms'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'debt' ? 'active' : ''}" data-fm-tab="debt">💳 ${isTe ? 'రుణాలు & వడ్డీ' : 'Debt & Vaddi'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'passbook' ? 'active' : ''}" data-fm-tab="passbook">🪪 ${isTe ? 'భూమి పాస్‌బుక్' : 'Land Passbook'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'logs' ? 'active' : ''}" data-fm-tab="logs">💧 ${isTe ? 'నీరు & ఎరువుల రికార్డ్' : 'Irrigation & Fertilizer Logs'}</button>
        <button type="button" class="platform-tab-btn ${activeTab === 'calendar' ? 'active' : ''}" data-fm-tab="calendar">📅 ${isTe ? 'పంట క్యాలెండర్ & రిమైండర్' : 'Crop Calendar'}</button>
      </div>

      <div id="fm-tab-body" data-clarity-mask="true"></div>
    `;

    container.querySelectorAll('[data-fm-tab]').forEach((b) => {
      b.onclick = () => {
        activeTab = b.getAttribute('data-fm-tab');
        renderFarmManagerView(container);
      };
    });

    document.getElementById('btn-fm-sync').onclick = async () => {
      const res = await syncWithServer(state);
      global.AgroLegacy?.showToast(res.dbConnected ? '☁️ Synced with Netlify Postgres DB!' : (res.message || res.error || 'Saved offline on device.'));
      renderFarmManagerView(container);
    };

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
      const csvCell = (v) => {
        let s = String(v ?? '').replace(/\r?\n/g, ' ');
        if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
        return `"${s.replace(/"/g, '""')}"`;
      };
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
          const merged = Object.assign(defaultState(), parsed);
          saveStore(merged);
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
          { heading: 'Crop Calendar', rows: tasks.slice(0, 25).map((t) => [t.dueDate, `[${t.status}] ${t.taskTitle}`]) }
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

    if (activeTab === 'overview') {
      const totalAcres = Math.max(0, farms.reduce((a, b) => a + Number(b.areaAcres || 0), 0));
      const profitPerAcre = totalAcres > 0 ? netBalance / totalAcres : 0;
      const totalQtlSold = txs.reduce((s, t) => s + Number(t.harvestQtl || 0), 0);
      const breakEvenPrice = totalQtlSold > 0 ? totalExpense / totalQtlSold : 0;

      const byFarm = farms.map((f) => {
        const fTxs = txs.filter((t) => t.farmId === f.id);
        const inc = fTxs.filter((t) => t.kind === 'income').reduce((s, t) => s + Number(t.amount || 0), 0);
        const exp = fTxs.filter((t) => t.kind === 'expense').reduce((s, t) => s + Number(t.amount || 0), 0);
        return { farm: f, inc, exp, net: inc - exp };
      });

      body.innerHTML = `
        <div class="kpi-grid-4">
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'మొత్తం ఆదాయం' : 'Total Revenue'}</div><div class="kpi-tile-val" style="color:var(--primary);">₹${Math.round(totalIncome).toLocaleString('en-IN')}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'మొత్తం ఖర్చులు' : 'Total Expenditure'}</div><div class="kpi-tile-val" style="color:var(--danger-fg);">₹${Math.round(totalExpense).toLocaleString('en-IN')}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'నికర లాభం / ఎకరాకు' : 'Net Profit & /Acre'}</div><div class="kpi-tile-val">${netBalance >= 0 ? '₹' : '-₹'}${Math.abs(Math.round(netBalance)).toLocaleString('en-IN')}</div><div style="font-size:0.74rem; color:var(--muted);">${totalAcres > 0 ? `${profitPerAcre >= 0 ? '₹' : '-₹'}${Math.abs(Math.round(profitPerAcre)).toLocaleString('en-IN')}/Ac (${totalAcres.toFixed(1)} Ac)` : ''}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'బ్రేక్-ఈవెన్ ధర' : 'Break-Even Price'}</div><div class="kpi-tile-val">${breakEvenPrice > 0 ? `₹${Math.round(breakEvenPrice).toLocaleString('en-IN')}/Qtl` : `${farms.length} ${isTe ? 'పొలాలు' : 'Fields'}`}</div><div style="font-size:0.74rem; color:var(--muted);">${totalQtlSold > 0 ? `${totalQtlSold} Qtl logged` : (isTe ? 'పంట అమ్మకం జోడించండి' : 'Log harvest Qtl to compute')}</div></div>
        </div>

        <div class="platform-card">
          <h4>${isTe ? 'ఆదాయం / ఖర్చు & పంట కోత నమోదు' : 'Add Expense, Harvest or Sale Entry'}</h4>
          <div class="form-grid-3" style="margin-top:0.6rem;">
            <div class="form-group">
              <label for="tx-kind">${isTe ? 'రకం' : 'Type'}</label>
              <select id="tx-kind" class="select-control"><option value="expense">Expense (ఖర్చు)</option><option value="income">Income / Sale (ఆదాయం)</option></select>
            </div>
            <div class="form-group">
              <label for="tx-cat">${isTe ? 'విభాగం' : 'Category'}</label>
              <select id="tx-cat" class="select-control">
                <option value="seed">Seed / Nursery (విత్తనాలు)</option>
                <option value="fertilizer">Fertilizer (ఎరువులు)</option>
                <option value="pesticide">Pesticide (పురుగు మందులు)</option>
                <option value="labour">Labour Wages (కూలీలు)</option>
                <option value="machinery">Machinery / Tractor (యంత్రాలు)</option>
                <option value="irrigation">Irrigation / Power (నీరు & కరెంట్)</option>
                <option value="mandi_sale">Harvest & Mandi Sale (అమ్మకం)</option>
                <option value="subsidy">Govt Scheme / Subsidy (సబ్సిడీ)</option>
              </select>
            </div>
            <div class="form-group">
              <label for="tx-farm">${isTe ? 'పొలం & సీజన్' : 'Field & Crop'}</label>
              <select id="tx-farm" class="select-control">
                ${farms.map((f) => `<option value="${f.id}">${global.escapeHtml(f.farmName)} (${global.escapeHtml(f.crop)} • ${global.escapeHtml(f.season || '')})</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="form-grid-4">
            <div class="form-group"><label for="tx-title">${isTe ? 'వివరణ' : 'Description'}</label><input type="text" id="tx-title" class="form-control" placeholder="e.g. 4 bags Urea or Paddy sale"></div>
            <div class="form-group"><label for="tx-amount">${isTe ? 'మొత్తం (₹)' : 'Amount (₹)'}</label><input type="number" id="tx-amount" class="form-control" min="0" placeholder="2500"></div>
            <div class="form-group"><label for="tx-qtl">${isTe ? 'దిగుబడి Qtl (ఐచ్ఛికం)' : 'Harvest Qtl (Optional)'}</label><input type="number" id="tx-qtl" class="form-control" min="0" step="0.1" placeholder="e.g. 25"></div>
            <div class="form-group"><label for="tx-date">${isTe ? 'తేదీ' : 'Date'}</label><input type="date" id="tx-date" class="form-control" value="${new Date().toISOString().slice(0, 10)}"></div>
          </div>
          <button type="button" class="btn-modal-primary" id="btn-tx-add">+ ${isTe ? 'జోడించు' : 'Save Entry'}</button>
        </div>

        <div class="platform-card">
          <h4>${isTe ? 'పంట & సీజన్ వారీ నివేదిక' : 'Crop & Season-wise Performance'}</h4>
          <div class="data-table-wrap" style="margin-top:0.5rem;">
            <table class="agro-table">
              <thead><tr><th>${isTe ? 'పొలం (పంట / సీజన్)' : 'Field (Crop / Season)'}</th><th>${isTe ? 'విస్తీర్ణం' : 'Acres'}</th><th>${isTe ? 'ఆదాయం' : 'Revenue'}</th><th>${isTe ? 'ఖర్చు' : 'Expenses'}</th><th>${isTe ? 'నికర లాభం' : 'Net Profit'}</th></tr></thead>
              <tbody>
                ${byFarm.map((row) => `
                  <tr>
                    <td><strong>${global.escapeHtml(row.farm.farmName)}</strong><br><small>${global.escapeHtml(row.farm.crop)} • ${global.escapeHtml(row.farm.season || 'Kharif/Rabi')}</small></td>
                    <td>${Number(row.farm.areaAcres || 0).toFixed(1)} Ac</td>
                    <td style="color:var(--primary);">₹${Math.round(row.inc).toLocaleString('en-IN')}</td>
                    <td style="color:var(--danger-fg);">₹${Math.round(row.exp).toLocaleString('en-IN')}</td>
                    <td><strong>${row.net >= 0 ? '₹' : '-₹'}${Math.abs(Math.round(row.net)).toLocaleString('en-IN')}</strong></td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="platform-card">
          <h4>${isTe ? 'ఆదాయ వ్యయ విశ్లేషణ' : 'Income vs Expense Overview'}</h4>
          ${renderIncomeExpenseChart(totalIncome, totalExpense)}
          <div class="data-table-wrap" style="margin-top:0.75rem;">
            <table class="agro-table">
              <thead><tr><th>Date</th><th>Type</th><th>Category</th><th>Description</th><th>Qty</th><th>Amount</th><th></th></tr></thead>
              <tbody>
                ${txs.length ? txs.map((t) => `
                  <tr>
                    <td>${global.escapeHtml(t.date)}</td>
                    <td><span class="status-pill ${t.kind === 'income' ? 'live' : 'unavailable'}">${t.kind}</span></td>
                    <td>${global.escapeHtml(t.category)}</td>
                    <td>${global.escapeHtml(t.title)}</td>
                    <td>${Number(t.harvestQtl || 0) > 0 ? `${t.harvestQtl} Qtl` : '—'}</td>
                    <td><strong>₹${Number(t.amount).toLocaleString('en-IN')}</strong></td>
                    <td><button type="button" class="btn-dev-delete" data-del-tx="${t.id}">🗑️</button></td>
                  </tr>
                `).join('') : '<tr><td colspan="7">No transactions recorded yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btn-tx-add').onclick = () => {
        const title = document.getElementById('tx-title').value.trim();
        const amount = Number(document.getElementById('tx-amount').value);
        const harvestQtl = Math.max(0, Number(document.getElementById('tx-qtl')?.value) || 0);
        if (!title || !Number.isFinite(amount) || amount <= 0) {
          global.AgroLegacy?.showToast('Enter description and positive amount.');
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
          harvestQtl,
          date: document.getElementById('tx-date').value || new Date().toISOString().slice(0, 10)
        });
        saveStore(state);
        renderFarmManagerView(container);
      };

      body.querySelectorAll('[data-del-tx]').forEach((b) => {
        b.onclick = () => {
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
                ${farms.map((f) => `<tr><td><strong>${global.escapeHtml(f.farmName)}</strong></td><td>${global.escapeHtml(f.crop)}</td><td>${global.escapeHtml(f.season)}</td><td>${f.areaAcres} Ac</td><td>${global.escapeHtml(f.irrigationType)}</td><td>${global.escapeHtml(f.sowingDate)}</td></tr>`).join('')}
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
    } else if (activeTab === 'debt') {
      const calcDebtMetrics = (d) => {
        const principal = Math.max(0, Number(d.principal) || 0);
        const rate = Math.max(0, Number(d.rate) || 0);
        const paid = Math.max(0, Number(d.repaid) || 0);
        const startMs = Date.parse((d.startDate || new Date().toISOString().slice(0, 10)) + 'T00:00:00');
        const days = Math.max(0, Math.floor((Date.now() - (Number.isFinite(startMs) ? startMs : Date.now())) / 86400000));
        const annualPct = d.rateMode === 'vaddi' ? rate * 12 : rate;
        const interest = d.rateMode === 'vaddi'
          ? (principal * (rate / 100) * (days / 30))
          : (principal * (rate / 100) * (days / 365));
        const totalDue = Math.max(0, principal + interest - paid);
        return { principal, interest, paid, totalDue, days, annualPct };
      };
      const totals = debts.reduce((acc, d) => {
        const m = calcDebtMetrics(d);
        acc.principal += m.principal;
        acc.interest += m.interest;
        acc.paid += m.paid;
        acc.due += m.totalDue;
        return acc;
      }, { principal: 0, interest: 0, paid: 0, due: 0 });

      body.innerHTML = `
        <div class="kpi-grid-4">
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'మొత్తం అసలు' : 'Total Principal'}</div><div class="kpi-tile-val">₹${Math.round(totals.principal).toLocaleString('en-IN')}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'ఇప్పటివరకు వడ్డీ' : 'Accrued Interest'}</div><div class="kpi-tile-val" style="color:#d97706;">₹${Math.round(totals.interest).toLocaleString('en-IN')}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'చెల్లించిన మొత్తం' : 'Total Repaid'}</div><div class="kpi-tile-val" style="color:#15803d;">₹${Math.round(totals.paid).toLocaleString('en-IN')}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'మిగిలిన బకాయి' : 'Net Debt Due'}</div><div class="kpi-tile-val" style="color:#dc2626;">₹${Math.round(totals.due).toLocaleString('en-IN')}</div></div>
        </div>

        <div class="platform-card">
          <h4>💳 ${isTe ? 'కొత్త రుణం / వడ్డీ ఖాతా జోడించు' : 'Add Farm Loan / Vaddi Record'}</h4>
          <div class="form-grid-3" style="margin-top:0.5rem;">
            <div class="form-group"><label>${isTe ? 'రుణదాత / బ్యాంక్ పేరు' : 'Lender / Bank Name'}</label><input type="text" id="db-lender" class="form-control" placeholder="e.g. SBI KCC / Local Sahukar"></div>
            <div class="form-group"><label>${isTe ? 'అసలు (₹)' : 'Principal Amount (₹)'}</label><input type="number" id="db-prin" class="form-control" min="0" placeholder="50000"></div>
            <div class="form-group"><label>${isTe ? 'తీసుకున్న తేదీ' : 'Start Date'}</label><input type="date" id="db-date" class="form-control" value="${new Date().toISOString().slice(0, 10)}"></div>
          </div>
          <div class="form-grid-3">
            <div class="form-group"><label>${isTe ? 'వడ్డీ రకం' : 'Interest Type'}</label><select id="db-mode" class="select-control"><option value="vaddi">Village Vaddi (₹ per ₹100 / month)</option><option value="annual">Bank / KCC (% per year)</option></select></div>
            <div class="form-group"><label>${isTe ? 'వడ్డీ రేటు' : 'Rate (₹/100 or % p.a.)'}</label><input type="number" id="db-rate" class="form-control" step="0.1" min="0" value="2"></div>
            <div class="form-group"><label>${isTe ? 'ఇప్పటికే చెల్లించినది (₹)' : 'Repaid So Far (₹)'}</label><input type="number" id="db-paid" class="form-control" min="0" value="0"></div>
          </div>
          <button type="button" class="btn-modal-primary" id="btn-db-add">+ ${isTe ? 'రుణం సేవ్ చేయి' : 'Save Loan Record'}</button>
        </div>

        <div class="platform-card">
          <h4>📋 ${isTe ? 'రుణాల జాబితా & తిరిగి చెల్లింపులు' : 'Active Loans & Repayment Log'}</h4>
          <div class="data-table-wrap" style="margin-top:0.65rem;">
            <table class="agro-table">
              <thead><tr><th>Lender</th><th>Principal</th><th>Rate (APR)</th><th>Accrued Int.</th><th>Repaid</th><th>Balance Due</th><th>Actions</th></tr></thead>
              <tbody>
                ${debts.length ? debts.map((d) => {
                  const m = calcDebtMetrics(d);
                  return `
                    <tr>
                      <td><strong>${global.escapeHtml(d.lender)}</strong><br><small>${global.escapeHtml(d.startDate)} (${m.days}d)</small></td>
                      <td>₹${Math.round(m.principal).toLocaleString('en-IN')}</td>
                      <td>${d.rate}${d.rateMode === 'vaddi' ? '₹/mo' : '% p.a.'} <span class="status-pill ${m.annualPct >= 24 ? 'unavailable' : 'live'}">${m.annualPct.toFixed(1)}% APR</span></td>
                      <td>₹${Math.round(m.interest).toLocaleString('en-IN')}</td>
                      <td>₹${Math.round(m.paid).toLocaleString('en-IN')}</td>
                      <td><strong>₹${Math.round(m.totalDue).toLocaleString('en-IN')}</strong></td>
                      <td style="display:flex; gap:4px; flex-wrap:wrap;">
                        <button type="button" class="btn-export-pill" data-repay-debt="${d.id}">+ ₹1k Paid</button>
                        <button type="button" class="btn-dev-delete" data-del-debt="${d.id}">🗑️</button>
                      </td>
                    </tr>
                  `;
                }).join('') : '<tr><td colspan="7">No loans tracked yet. Add KCC or village vaddi loans above.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btn-db-add').onclick = () => {
        const lender = document.getElementById('db-lender').value.trim();
        const principal = Number(document.getElementById('db-prin').value);
        if (!lender || !Number.isFinite(principal) || principal <= 0) {
          global.AgroLegacy?.showToast('Enter lender name and positive principal.');
          return;
        }
        state.debts = state.debts || [];
        state.debts.unshift({
          id: `debt-${Date.now()}`,
          profileId: profile.id,
          lender,
          principal,
          startDate: document.getElementById('db-date').value || new Date().toISOString().slice(0, 10),
          rateMode: document.getElementById('db-mode').value,
          rate: Math.max(0, Number(document.getElementById('db-rate').value) || 0),
          repaid: Math.max(0, Number(document.getElementById('db-paid').value) || 0)
        });
        saveStore(state);
        renderFarmManagerView(container);
      };
      body.querySelectorAll('[data-repay-debt]').forEach((b) => {
        b.onclick = () => {
          const item = (state.debts || []).find((x) => x.id === b.getAttribute('data-repay-debt'));
          if (item) item.repaid = (Number(item.repaid) || 0) + 1000;
          saveStore(state);
          renderFarmManagerView(container);
        };
      });
      body.querySelectorAll('[data-del-debt]').forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute('data-del-debt');
          state.debts = (state.debts || []).filter((x) => x.id !== id);
          saveStore(state);
          renderFarmManagerView(container);
        };
      });
    } else if (activeTab === 'passbook') {
      const totalPassbookAcres = passbooks.reduce((s, p) => s + (Number(p.acres) || 0) + ((Number(p.guntas) || 0) / 40), 0);
      body.innerHTML = `
        <div class="kpi-grid-4">
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'సర్వే నంబర్లు' : 'Survey Entries'}</div><div class="kpi-tile-val">${passbooks.length}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'మొత్తం భూమి (Acres)' : 'Total Passbook Land'}</div><div class="kpi-tile-val">${totalPassbookAcres.toFixed(2)} Ac</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'గుంటల్లో మొత్తం' : 'Total Guntas'}</div><div class="kpi-tile-val">${(totalPassbookAcres * 40).toFixed(1)} Gn</div></div>
          <div class="kpi-tile"><div class="kpi-tile-lbl">${isTe ? 'గజాల్లో విస్తీర్ణం' : 'Total Gajalu'}</div><div class="kpi-tile-val">${Math.round(totalPassbookAcres * 4840).toLocaleString('en-IN')}</div></div>
        </div>

        <div class="platform-card">
          <h4>🪪 ${isTe ? 'భూ భారతి / ధరణి పాస్‌బుక్ రికార్డ్ జోడించు' : 'Add Bhu Bharati / Dharani Land Passbook Entry'}</h4>
          <div class="form-grid-3" style="margin-top:0.5rem;">
            <div class="form-group"><label>${isTe ? 'పాస్‌బుక్ / ఖాతా నం.' : 'Passbook / Khata No.'}</label><input type="text" id="pb-num" class="form-control" placeholder="e.g. T09120040123 / Khata 45"></div>
            <div class="form-group"><label>${isTe ? 'సర్వే నంబర్' : 'Survey / Sub-Div No.'}</label><input type="text" id="pb-survey" class="form-control" placeholder="e.g. 142/A/2"></div>
            <div class="form-group"><label>${isTe ? 'గ్రామం / మండలం' : 'Village / Mandal'}</label><input type="text" id="pb-village" class="form-control" value="${global.escapeHtml(profile.village || '')}"></div>
          </div>
          <div class="form-grid-3">
            <div class="form-group"><label>${isTe ? 'ఎకరాలు (Acres)' : 'Acres'}</label><input type="number" id="pb-acres" class="form-control" min="0" step="0.25" value="1"></div>
            <div class="form-group"><label>${isTe ? 'గుంటలు (0-39)' : 'Guntas (0-39)'}</label><input type="number" id="pb-guntas" class="form-control" min="0" max="39" step="1" value="20"></div>
            <div class="form-group"><label>${isTe ? 'భూమి రకం' : 'Land Type'}</label><select id="pb-type" class="select-control"><option value="Wet (తరి)">Wet / Irrigated (తరి)</option><option value="Dry (మెట్ట)">Dry (మెట్ట)</option><option value="Orchard / Garden">Orchard / Garden</option></select></div>
          </div>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <button type="button" class="btn-modal-primary" id="btn-pb-add">+ ${isTe ? 'పాస్‌బుక్ సేవ్ చేయి' : 'Save Land Entry'}</button>
            <button type="button" class="btn-export-pill" id="btn-pb-dharani">🗺️ Convert in Bhu Bharati / Dharani Tool</button>
          </div>
        </div>

        <div class="platform-card">
          <h4>📑 ${isTe ? 'సేవ్ చేసిన భూమి రికార్డులు' : 'Saved Passbook & Survey Records'}</h4>
          <div class="data-table-wrap" style="margin-top:0.65rem;">
            <table class="agro-table">
              <thead><tr><th>Passbook / Khata</th><th>Survey No.</th><th>Village</th><th>Area</th><th>Type</th><th></th></tr></thead>
              <tbody>
                ${passbooks.length ? passbooks.map((p) => `
                  <tr>
                    <td><strong>${global.escapeHtml(p.passbookNo)}</strong></td>
                    <td>${global.escapeHtml(p.surveyNo)}</td>
                    <td>${global.escapeHtml(p.village)}</td>
                    <td>${p.acres} Ac ${p.guntas} Gn</td>
                    <td>${global.escapeHtml(p.landType)}</td>
                    <td><button type="button" class="btn-dev-delete" data-del-pb="${p.id}">🗑️</button></td>
                  </tr>
                `).join('') : '<tr><td colspan="6">No passbook entries saved yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btn-pb-add').onclick = () => {
        const surveyNo = document.getElementById('pb-survey').value.trim();
        const passbookNo = document.getElementById('pb-num').value.trim() || 'Passbook';
        if (!surveyNo) {
          global.AgroLegacy?.showToast('Enter survey number.');
          return;
        }
        state.passbooks = state.passbooks || [];
        state.passbooks.unshift({
          id: `pb-${Date.now()}`,
          profileId: profile.id,
          passbookNo,
          surveyNo,
          village: document.getElementById('pb-village').value.trim(),
          acres: Math.max(0, Number(document.getElementById('pb-acres').value) || 0),
          guntas: Math.min(39, Math.max(0, Number(document.getElementById('pb-guntas').value) || 0)),
          landType: document.getElementById('pb-type').value
        });
        saveStore(state);
        renderFarmManagerView(container);
      };
      document.getElementById('btn-pb-dharani').onclick = () => global.openTool?.('tool-dharani');
      body.querySelectorAll('[data-del-pb]').forEach((b) => {
        b.onclick = () => {
          const id = b.getAttribute('data-del-pb');
          state.passbooks = (state.passbooks || []).filter((x) => x.id !== id);
          saveStore(state);
          renderFarmManagerView(container);
        };
      });
    }
  }

  function quickSaveFromTool(payload) {
    const amount = Number(payload?.amount || 0);
    if (!Number.isFinite(amount) || amount <= 0) return false;
    const state = loadStore();
    const profile = state.profiles.find((p) => p.id === state.activeProfileId) || state.profiles[0];
    const farm = state.farms.find((f) => f.profileId === profile.id) || state.farms[0];
    const toolId = String(payload?.toolId || '');
    const isIncome = ['tool-paddy', 'tool-cotton', 'tool-mirchi', 'tool-kata', 'tool-crop-profit'].includes(toolId);
    const catMap = {
      'tool-seed-rate': 'seed',
      'tool-fertilizer': 'fertilizer',
      'tool-spray': 'pesticide',
      'tool-machinery-labour': 'machinery',
      'tool-irrigation': 'irrigation',
      'tool-paddy': 'mandi_sale',
      'tool-cotton': 'mandi_sale',
      'tool-mirchi': 'mandi_sale'
    };
    state.transactions.unshift({
      id: `tx-${Date.now()}`,
      profileId: profile.id,
      farmId: farm ? farm.id : 'farm-1',
      kind: isIncome ? 'income' : 'expense',
      category: catMap[toolId] || (isIncome ? 'mandi_sale' : 'labour'),
      title: String(payload?.title || toolId || 'Calculator Entry').slice(0, 80),
      amount: Math.round(amount),
      harvestQtl: 0,
      date: new Date().toISOString().slice(0, 10)
    });
    saveStore(state);
    const isTe = global.STATE?.lang === 'te';
    global.AgroLegacy?.showToast?.(
      isTe
        ? `✓ "${String(payload?.title || 'లెక్క')}" My Farm ఖాతాలో సేవ్ చేయబడింది!`
        : `✓ Saved ₹${Math.round(amount).toLocaleString('en-IN')} entry to My Farm (${farm?.farmName || 'Main Field'})!`
    );
    return true;
  }

  global.AgroFarmManager = {
    renderFarmManagerView,
    loadStore,
    quickSaveFromTool
  };
})(window);
