/**
 * AgroCalc 4.0 — Advanced Features Module
 * 1. Accessibility Mode (Large Text, High Contrast, Large Keys, Simple Farmer View, Reduced Motion)
 * 2. Versioned Backup & Restore with Optional WebCrypto AES-GCM Encryption & Restore Preview
 * 3. Multi-Scenario Comparison Engine (Loans, Vaddi, Crop Profit, Gold Jewellery, Fertilizer, Mandi Net Return)
 * 4. Opt-in Alerts & Reminders (never asks permission on initial load)
 */
(function (global) {
  'use strict';

  const A11Y_KEY = 'agrocalc_a11y_v1';
  const BACKUP_META_KEY = 'agrocalc_last_backup_meta_v1';
  const ALERTS_PREF_KEY = 'agrocalc_alerts_optin_v1';

  const USER_DATA_KEYS = [
    'agrocalc_farm_manager_v1',
    'omni_history',
    'agrocalc_quick_tiles_v1',
    'agrocalc_recent_tools',
    'agrocalc_local_stats',
    'agrocalc_user_role_v1',
    'agrocalc_weather_location_v1',
    'omni_lang',
    'agrocalc_theme_mode',
    'agrocalc_a11y_v1'
  ];

  function esc(v) {
    if (typeof global.escapeHtml === 'function') return global.escapeHtml(v);
    return String(v ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function isTe() {
    return global.STATE?.lang === 'te';
  }

  // ---------------------------------------------------------------------------
  // 1. ACCESSIBILITY MODE
  // ---------------------------------------------------------------------------
  function loadA11y() {
    try {
      return JSON.parse(global.localStorage?.getItem(A11Y_KEY) || '{}') || {};
    } catch {
      return {};
    }
  }

  function applyA11yState(state) {
    const body = document.body;
    if (!body) return;
    const map = [
      ['largeText', 'a11y-large-text', 'a11y-large-text'],
      ['highContrast', 'a11y-high-contrast', 'a11y-high-contrast'],
      ['largeKeys', 'a11y-large-keys', 'a11y-large-keys'],
      ['simpleMode', 'a11y-simple-mode', 'a11y-simple-mode'],
      ['reducedMotion', 'a11y-reduced-motion', 'a11y-reduced-motion']
    ];
    map.forEach(([prop, cls, btnId]) => {
      const on = Boolean(state[prop]);
      body.classList.toggle(cls, on);
      const btn = document.getElementById(btnId);
      if (btn) {
        btn.classList.toggle('active', on);
        btn.setAttribute('aria-pressed', String(on));
      }
    });
  }

  function initAccessibilityMode() {
    let state = loadA11y();
    applyA11yState(state);
    const bindings = [
      ['a11y-large-text', 'largeText'],
      ['a11y-high-contrast', 'highContrast'],
      ['a11y-large-keys', 'largeKeys'],
      ['a11y-simple-mode', 'simpleMode'],
      ['a11y-reduced-motion', 'reducedMotion']
    ];
    bindings.forEach(([btnId, prop]) => {
      const btn = document.getElementById(btnId);
      if (!btn) return;
      btn.addEventListener('click', () => {
        state = { ...loadA11y(), [prop]: !loadA11y()[prop] };
        try { global.localStorage?.setItem(A11Y_KEY, JSON.stringify(state)); } catch {}
        applyA11yState(state);
      });
    });
  }

  // ---------------------------------------------------------------------------
  // 2. VERSIONED BACKUP & RESTORE (WITH OPTIONAL AES-GCM ENCRYPTION)
  // ---------------------------------------------------------------------------
  function getStorageStats() {
    let totalBytes = 0;
    const counts = { farmFarms: 0, farmTx: 0, farmDebts: 0, history: 0, favorites: 0 };
    try {
      for (let i = 0; i < (global.localStorage?.length || 0); i++) {
        const k = global.localStorage.key(i);
        const v = global.localStorage.getItem(k) || '';
        totalBytes += k.length + v.length;
      }
      const farm = JSON.parse(global.localStorage?.getItem('agrocalc_farm_manager_v1') || 'null');
      if (farm) {
        counts.farmFarms = (farm.farms || []).length;
        counts.farmTx = (farm.transactions || []).length;
        counts.farmDebts = (farm.debts || []).length;
      }
      const hist = JSON.parse(global.localStorage?.getItem('omni_history') || '[]');
      if (Array.isArray(hist)) counts.history = hist.length;
      const fav = JSON.parse(global.localStorage?.getItem('agrocalc_quick_tiles_v1') || '[]');
      if (Array.isArray(fav)) counts.favorites = fav.length;
    } catch {}
    let lastBackup = null;
    try { lastBackup = JSON.parse(global.localStorage?.getItem(BACKUP_META_KEY) || 'null'); } catch {}
    return {
      kb: (totalBytes / 1024).toFixed(1),
      counts,
      lastBackedUpAt: lastBackup?.at || null
    };
  }

  function buildBackupBundle() {
    const records = {};
    USER_DATA_KEYS.forEach((k) => {
      const val = global.localStorage?.getItem(k);
      if (val !== null && val !== undefined) records[k] = val;
    });
    return {
      format: 'agrocalc-backup',
      version: '4.0.0',
      exportedAt: new Date().toISOString(),
      encrypted: false,
      records
    };
  }

  function toB64(bytes) {
    let bin = '';
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  }

  function fromB64(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  async function deriveAesKey(passphrase, salt) {
    const enc = new TextEncoder();
    const baseKey = await global.crypto.subtle.importKey('raw', enc.encode(passphrase), 'PBKDF2', false, ['deriveKey']);
    return global.crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  async function encryptBackupBundle(bundle, passphrase) {
    if (!passphrase || !global.crypto?.subtle) return bundle;
    const salt = global.crypto.getRandomValues(new Uint8Array(16));
    const iv = global.crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveAesKey(passphrase, salt);
    const plaintext = new TextEncoder().encode(JSON.stringify(bundle.records));
    const cipherBuf = await global.crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, plaintext);
    return {
      format: 'agrocalc-backup',
      version: '4.0.0',
      exportedAt: bundle.exportedAt,
      encrypted: true,
      cipher: { alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', salt: toB64(salt), iv: toB64(iv), data: toB64(cipherBuf) }
    };
  }

  async function decryptBackupBundle(parsed, passphrase) {
    if (!parsed || parsed.format !== 'agrocalc-backup') {
      throw new Error('Unrecognized backup format.');
    }
    if (!parsed.encrypted) {
      if (!parsed.records || typeof parsed.records !== 'object') throw new Error('Corrupted unencrypted backup.');
      return parsed.records;
    }
    if (!passphrase) throw new Error('Passphrase required for encrypted backup.');
    if (!global.crypto?.subtle) throw new Error('WebCrypto unavailable in this browser.');
    const salt = fromB64(parsed.cipher.salt);
    const iv = fromB64(parsed.cipher.iv);
    const data = fromB64(parsed.cipher.data);
    const key = await deriveAesKey(passphrase, salt);
    const plainBuf = await global.crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data);
    return JSON.parse(new TextDecoder().decode(plainBuf));
  }

  function mergeRecordsSafely(incomingRecords, mode) {
    if (mode === 'replace') {
      Object.entries(incomingRecords).forEach(([k, v]) => {
        if (USER_DATA_KEYS.includes(k) && typeof v === 'string') global.localStorage?.setItem(k, v);
      });
      return { restoredKeys: Object.keys(incomingRecords).length };
    }

    // Default 'merge': deduplicate array items & Farm IDs by unique id, never overwrite non-empty existing entries blindly
    let updatedCount = 0;
    Object.entries(incomingRecords).forEach(([k, rawVal]) => {
      if (!USER_DATA_KEYS.includes(k) || typeof rawVal !== 'string') return;
      if (k === 'agrocalc_farm_manager_v1') {
        try {
          const cur = JSON.parse(global.localStorage?.getItem(k) || 'null');
          const inc = JSON.parse(rawVal);
          if (!cur) { global.localStorage.setItem(k, rawVal); updatedCount++; return; }
          const mergeById = (arrA, arrB) => {
            const seen = new Set((arrA || []).map((x) => x.id).filter(Boolean));
            return [...(arrA || []), ...(arrB || []).filter((x) => !x.id || !seen.has(x.id))];
          };
          const merged = {
            ...cur,
            profiles: mergeById(cur.profiles, inc.profiles),
            farms: mergeById(cur.farms, inc.farms),
            transactions: mergeById(cur.transactions, inc.transactions),
            logs: mergeById(cur.logs, inc.logs),
            tasks: mergeById(cur.tasks, inc.tasks),
            debts: mergeById(cur.debts, inc.debts),
            passbooks: mergeById(cur.passbooks, inc.passbooks)
          };
          global.localStorage.setItem(k, JSON.stringify(merged));
          updatedCount++;
          return;
        } catch {}
      }
      if (k === 'omni_history') {
        try {
          const cur = JSON.parse(global.localStorage?.getItem(k) || '[]');
          const inc = JSON.parse(rawVal);
          const seen = new Set((cur || []).map((h) => `${h.expr}|${h.res}|${h.time}`));
          const merged = [...(cur || []), ...(inc || []).filter((h) => !seen.has(`${h.expr}|${h.res}|${h.time}`))].slice(0, 80);
          global.localStorage.setItem(k, JSON.stringify(merged));
          updatedCount++;
          return;
        } catch {}
      }
      if (!global.localStorage?.getItem(k)) {
        global.localStorage?.setItem(k, rawVal);
        updatedCount++;
      }
    });
    return { restoredKeys: updatedCount };
  }

  function openBackupModal() {
    const modal = document.getElementById('backup-restore-modal');
    const body = document.getElementById('backup-restore-body');
    if (!modal || !body) return;
    const te = isTe();
    const stats = getStorageStats();
    const lastBkTxt = stats.lastBackedUpAt
      ? new Date(stats.lastBackedUpAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'
      : (te ? 'ఇంకా బ్యాకప్ తీసుకోలేదు' : 'Never backed up yet');

    body.innerHTML = `
      <div class="kpi-grid-4" style="margin-bottom:12px;">
        <div class="kpi-tile"><div class="kpi-tile-lbl">${te ? 'స్టోరేజ్' : 'Storage Used'}</div><div class="kpi-tile-val">${stats.kb} KB</div></div>
        <div class="kpi-tile"><div class="kpi-tile-lbl">${te ? 'పొలం రికార్డులు' : 'Farm Entries'}</div><div class="kpi-tile-val">${stats.counts.farmFarms + stats.counts.farmTx + stats.counts.farmDebts}</div></div>
        <div class="kpi-tile"><div class="kpi-tile-lbl">${te ? 'లెక్కల చరిత్ర' : 'History'}</div><div class="kpi-tile-val">${stats.counts.history}</div></div>
        <div class="kpi-tile"><div class="kpi-tile-lbl">${te ? 'చివరి బ్యాకప్' : 'Last Backup'}</div><div class="kpi-tile-val" style="font-size:0.82rem;">${esc(lastBkTxt)}</div></div>
      </div>

      <div class="platform-card" style="margin-bottom:12px;">
        <h4 style="margin-bottom:6px;">📤 ${te ? 'అన్ని రికార్డులను ఎగుమతి చేయండి' : 'Export All User Records'}</h4>
        <div class="form-group">
          <label for="bk-export-pass">${te ? 'ఐచ్ఛిక పాస్‌వర్డ్ (ఎన్‌క్రిప్ట్ కోసం):' : 'Optional Encryption Passphrase (AES-GCM):'}</label>
          <input type="password" id="bk-export-pass" class="form-control" placeholder="${te ? 'ఖాళీగా ఉంచితే సాధారణ JSON' : 'Leave empty for plain JSON, or set passphrase'}">
        </div>
        <button type="button" class="btn-modal-primary" id="btn-bk-download">⬇ ${te ? 'బ్యాకప్ ఫైల్ డౌన్‌లోడ్ (.agrocalc.json)' : 'Download Backup File'}</button>
      </div>

      <div class="platform-card">
        <h4 style="margin-bottom:6px;">📥 ${te ? 'బ్యాకప్ నుండి పునరుద్ధరించండి' : 'Import & Restore Backup'}</h4>
        <div class="form-group">
          <label for="bk-import-file">${te ? 'బ్యాకప్ ఫైల్ ఎంచుకోండి:' : 'Select .json / .agrocalc.json Backup File:'}</label>
          <input type="file" id="bk-import-file" class="form-control" accept=".json,application/json">
        </div>
        <div class="form-group">
          <label for="bk-import-pass">${te ? 'పాస్‌వర్డ్ (ఎన్‌క్రిప్ట్ ఫైల్ అయితే):' : 'Decryption Passphrase (if encrypted):'}</label>
          <input type="password" id="bk-import-pass" class="form-control" placeholder="${te ? 'పాస్‌వర్డ్ ఉంటే నమోదు చేయండి' : 'Enter passphrase if backup was encrypted'}">
        </div>
        <div class="form-group">
          <label for="bk-import-mode">${te ? 'పునరుద్ధరణ విధానం:' : 'Conflict Handling:'}</label>
          <select id="bk-import-mode" class="select-control">
            <option value="merge" selected>${te ? 'విలీనం (డూప్లికేట్‌లను దాటవేసి కొత్తవి కలపండి)' : 'Smart Merge (Skip duplicates, preserve existing)'}</option>
            <option value="replace">${te ? 'భర్తీ (ప్రస్తుత డేటాను భర్తీ చేయండి)' : 'Full Replace (Overwrite matching keys)'}</option>
          </select>
        </div>
        <div id="bk-preview-box" style="margin:8px 0;"></div>
        <button type="button" class="btn-export-pill" id="btn-bk-preview">🔍 ${te ? 'ప్రివ్యూ చూడు' : 'Preview Backup'}</button>
        <button type="button" class="btn-modal-primary" id="btn-bk-apply" style="display:none; margin-left:8px;">✅ ${te ? 'ఇప్పుడే రీస్టోర్ చేయి' : 'Confirm Restore'}</button>
      </div>
    `;

    let pendingParsed = null;

    document.getElementById('btn-bk-download').onclick = async () => {
      try {
        const pass = document.getElementById('bk-export-pass')?.value?.trim() || '';
        const base = buildBackupBundle();
        const out = pass ? await encryptBackupBundle(base, pass) : base;
        const jsonStr = JSON.stringify(out, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const dlName = `agrocalc_backup_${new Date().toISOString().slice(0, 10)}.agrocalc.json`;
        if (global.AgroExports?.triggerDownload) {
          global.AgroExports.triggerDownload(blob, dlName);
        } else {
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = dlName;
          document.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        global.localStorage?.setItem(BACKUP_META_KEY, JSON.stringify({ at: new Date().toISOString(), encrypted: Boolean(pass) }));
        global.AgroLegacy?.showToast?.(te ? '✓ బ్యాకప్ డౌన్‌లోడ్ పూర్తయింది!' : '✓ Backup exported successfully!');
        openBackupModal();
      } catch (err) {
        global.AgroLegacy?.showToast?.(`⚠️ Backup failed: ${err.message}`);
      }
    };

    const inspectBackup = async () => {
      const fileInput = document.getElementById('bk-import-file');
      const prevBox = document.getElementById('bk-preview-box');
      const applyBtn = document.getElementById('btn-bk-apply');
      const file = fileInput?.files?.[0];
      if (!file) {
        prevBox.innerHTML = `<div class="badge-warn">${te ? 'మొదట ఫైల్ ఎంచుకోండి.' : 'Please choose a backup file first.'}</div>`;
        return;
      }
      try {
        const parsed = JSON.parse(await file.text());
        const pass = document.getElementById('bk-import-pass')?.value?.trim() || '';
        const recs = await decryptBackupBundle(parsed, pass);
        const farmParsed = recs.agrocalc_farm_manager_v1 ? JSON.parse(recs.agrocalc_farm_manager_v1) : null;
        const histParsed = recs.omni_history ? JSON.parse(recs.omni_history) : [];
        pendingParsed = recs;
        prevBox.innerHTML = `
          <div class="badge-success">
            <strong>✓ ${te ? 'బ్యాకప్ ధృవీకరించబడింది' : 'Valid AgroCalc Backup'} (${esc(parsed.version || 'v4')})</strong><br>
            ${te ? 'తేదీ:' : 'Exported:'} ${esc(parsed.exportedAt || 'Unknown')} •
            ${te ? 'ఫామ్స్:' : 'Farms:'} ${farmParsed?.farms?.length || 0} •
            ${te ? 'లావాదేవీలు:' : 'Transactions:'} ${farmParsed?.transactions?.length || 0} •
            ${te ? 'చరిత్ర:' : 'History:'} ${Array.isArray(histParsed) ? histParsed.length : 0}
          </div>
        `;
        applyBtn.style.display = 'inline-flex';
      } catch (err) {
        pendingParsed = null;
        applyBtn.style.display = 'none';
        prevBox.innerHTML = `<div class="weather-advisory-box" style="background:var(--danger-bg); color:var(--danger-fg); border-color:var(--danger-border);">⚠️ ${esc(err.message || 'Invalid backup file or wrong passphrase.')}</div>`;
      }
    };

    document.getElementById('btn-bk-preview').onclick = inspectBackup;
    document.getElementById('btn-bk-apply').onclick = () => {
      if (!pendingParsed) return;
      const mode = document.getElementById('bk-import-mode')?.value || 'merge';
      const res = mergeRecordsSafely(pendingParsed, mode);
      global.AgroLegacy?.showToast?.(`✓ Restored ${res.restoredKeys} sections (${mode}). Reloading...`);
      setTimeout(() => global.location?.reload?.(), 500);
    };

    modal.style.display = 'flex';
  }

  // ---------------------------------------------------------------------------
  // 3. MULTI-SCENARIO COMPARISON MODAL (6 COMPARISON MODES)
  // ---------------------------------------------------------------------------
  function openScenarioComparison(initialMode = 'loan') {
    const modal = document.getElementById('scenario-compare-modal');
    const body = document.getElementById('scenario-compare-body');
    if (!modal || !body) return;
    const te = isTe();

    const modes = [
      { id: 'loan', en: '🏦 Loan EMI', te: '🏦 రుణ EMI' },
      { id: 'vaddi', en: '💰 Interest Rate', te: '💰 వడ్డీ రేటు' },
      { id: 'crop', en: '🌾 Crop Profit', te: '🌾 పంట లాభం' },
      { id: 'gold', en: '🪙 Gold Quote', te: '🪙 బంగారం' },
      { id: 'fert', en: '🧪 Fertilizer', te: '🧪 ఎరువులు' },
      { id: 'mandi', en: '⚖️ Market Sale', te: '⚖️ మండి అమ్మకం' }
    ];

    let activeMode = initialMode;

    const renderMode = () => {
      const tabsHtml = `
        <div class="role-filter-row" role="tablist">
          ${modes.map((m) => `<button type="button" class="role-pill-chip ${activeMode === m.id ? 'active' : ''}" data-sc-mode="${m.id}">${te ? m.te : m.en}</button>`).join('')}
        </div>
      `;

      let panelHtml = '';
      if (activeMode === 'loan') {
        panelHtml = `
          <div class="form-grid-2">
            <div class="kpi-tile">
              <strong>Option A (Bank Loan)</strong>
              <label>Principal (₹)</label><input type="number" id="sc-la-p" class="form-control" value="300000">
              <label>Rate (% p.a.)</label><input type="number" id="sc-la-r" class="form-control" value="9.5" step="0.1">
              <label>Tenure (Months)</label><input type="number" id="sc-la-m" class="form-control" value="36">
            </div>
            <div class="kpi-tile">
              <strong>Option B (Alternative Offer)</strong>
              <label>Principal (₹)</label><input type="number" id="sc-lb-p" class="form-control" value="300000">
              <label>Rate (% p.a.)</label><input type="number" id="sc-lb-r" class="form-control" value="14" step="0.1">
              <label>Tenure (Months)</label><input type="number" id="sc-lb-m" class="form-control" value="36">
            </div>
          </div>
          <div id="sc-out" style="margin-top:10px;"></div>
        `;
      } else if (activeMode === 'vaddi') {
        panelHtml = `
          <div class="form-grid-2">
            <div class="kpi-tile">
              <strong>Option A (₹2 Vaddi / Village)</strong>
              <label>Principal (₹)</label><input type="number" id="sc-va-p" class="form-control" value="100000">
              <label>Rate (₹ per ₹100/mo)</label><input type="number" id="sc-va-r" class="form-control" value="2" step="0.25">
              <label>Months</label><input type="number" id="sc-va-m" class="form-control" value="12">
            </div>
            <div class="kpi-tile">
              <strong>Option B (Bank / SHG @ ₹1)</strong>
              <label>Principal (₹)</label><input type="number" id="sc-vb-p" class="form-control" value="100000">
              <label>Rate (₹ per ₹100/mo)</label><input type="number" id="sc-vb-r" class="form-control" value="1" step="0.25">
              <label>Months</label><input type="number" id="sc-vb-m" class="form-control" value="12">
            </div>
          </div>
          <div id="sc-out" style="margin-top:10px;"></div>
        `;
      } else if (activeMode === 'crop') {
        panelHtml = `
          <div class="form-grid-2">
            <div class="kpi-tile">
              <strong>Crop A (e.g. Paddy)</strong>
              <label>Expected Yield (Qtl)</label><input type="number" id="sc-ca-y" class="form-control" value="30">
              <label>Price (₹/Qtl)</label><input type="number" id="sc-ca-p" class="form-control" value="2820">
              <label>Total Input Cost (₹)</label><input type="number" id="sc-ca-c" class="form-control" value="35000">
            </div>
            <div class="kpi-tile">
              <strong>Crop B (e.g. Cotton / Maize)</strong>
              <label>Expected Yield (Qtl)</label><input type="number" id="sc-cb-y" class="form-control" value="12">
              <label>Price (₹/Qtl)</label><input type="number" id="sc-cb-p" class="form-control" value="7521">
              <label>Total Input Cost (₹)</label><input type="number" id="sc-cb-c" class="form-control" value="42000">
            </div>
          </div>
          <div id="sc-out" style="margin-top:10px;"></div>
        `;
      } else if (activeMode === 'gold') {
        panelHtml = `
          <div class="form-grid-2">
            <div class="kpi-tile">
              <strong>Jeweller A</strong>
              <label>22K Rate (₹/10g)</label><input type="number" id="sc-ga-r" class="form-control" value="146000">
              <label>Weight (g)</label><input type="number" id="sc-ga-w" class="form-control" value="10">
              <label>Making / Wastage (%)</label><input type="number" id="sc-ga-m" class="form-control" value="10" step="0.5">
            </div>
            <div class="kpi-tile">
              <strong>Jeweller B</strong>
              <label>22K Rate (₹/10g)</label><input type="number" id="sc-gb-r" class="form-control" value="146000">
              <label>Weight (g)</label><input type="number" id="sc-gb-w" class="form-control" value="10">
              <label>Making / Wastage (%)</label><input type="number" id="sc-gb-m" class="form-control" value="14" step="0.5">
            </div>
          </div>
          <div id="sc-out" style="margin-top:10px;"></div>
        `;
      } else if (activeMode === 'fert') {
        panelHtml = `
          <div class="form-grid-2">
            <div class="kpi-tile">
              <strong>Combo A (DAP + Urea + MOP)</strong>
              <label>Bags Count</label><input type="number" id="sc-fa-n" class="form-control" value="5">
              <label>Avg Price / Bag (₹)</label><input type="number" id="sc-fa-p" class="form-control" value="850">
            </div>
            <div class="kpi-tile">
              <strong>Combo B (Complex 20-20 + Urea)</strong>
              <label>Bags Count</label><input type="number" id="sc-fb-n" class="form-control" value="5">
              <label>Avg Price / Bag (₹)</label><input type="number" id="sc-fb-p" class="form-control" value="980">
            </div>
          </div>
          <div id="sc-out" style="margin-top:10px;"></div>
        `;
      } else {
        panelHtml = `
          <div class="form-grid-2">
            <div class="kpi-tile">
              <strong>Market Yard A</strong>
              <label>Qty (Qtl)</label><input type="number" id="sc-ma-q" class="form-control" value="30">
              <label>Price (₹/Qtl)</label><input type="number" id="sc-ma-p" class="form-control" value="2400">
              <label>Transport + Commission (₹)</label><input type="number" id="sc-ma-c" class="form-control" value="1500">
            </div>
            <div class="kpi-tile">
              <strong>Market Yard B</strong>
              <label>Qty (Qtl)</label><input type="number" id="sc-mb-q" class="form-control" value="30">
              <label>Price (₹/Qtl)</label><input type="number" id="sc-mb-p" class="form-control" value="2520">
              <label>Transport + Commission (₹)</label><input type="number" id="sc-mb-c" class="form-control" value="2800">
            </div>
          </div>
          <div id="sc-out" style="margin-top:10px;"></div>
        `;
      }

      body.innerHTML = tabsHtml + panelHtml;
      global.AgroCore?.ensureAccessibleForms?.(modal);
      body.querySelectorAll('[data-sc-mode]').forEach((b) => {
        b.onclick = () => { activeMode = b.getAttribute('data-sc-mode'); renderMode(); };
      });

      const compute = () => {
        const out = document.getElementById('sc-out');
        if (!out) return;
        const val = (id) => Math.max(0, parseFloat(document.getElementById(id)?.value) || 0);
        const fmt = (n) => '₹' + Math.round(n).toLocaleString('en-IN');

        if (activeMode === 'loan') {
          const emiCalc = (p, r, m) => {
            if (!m) return { emi: 0, total: 0, int: 0 };
            const i = r / 1200;
            const emi = i === 0 ? p / m : (p * i * Math.pow(1 + i, m)) / (Math.pow(1 + i, m) - 1);
            return { emi, total: emi * m, int: emi * m - p };
          };
          const a = emiCalc(val('sc-la-p'), val('sc-la-r'), val('sc-la-m'));
          const b = emiCalc(val('sc-lb-p'), val('sc-lb-r'), val('sc-lb-m'));
          const diff = Math.abs(a.total - b.total);
          const winner = a.total <= b.total ? 'Option A' : 'Option B';
          out.innerHTML = `<div class="res-hero-box"><div class="res-hero-main">${winner} Saves ${fmt(diff)}</div><div class="res-hero-sub">Option A EMI: ${fmt(a.emi)}/mo (Total ${fmt(a.total)}) vs Option B EMI: ${fmt(b.emi)}/mo (Total ${fmt(b.total)})</div></div>`;
        } else if (activeMode === 'vaddi') {
          const aInt = val('sc-va-p') * (val('sc-va-r') / 100) * val('sc-va-m');
          const bInt = val('sc-vb-p') * (val('sc-vb-r') / 100) * val('sc-vb-m');
          const diff = Math.abs(aInt - bInt);
          const winner = aInt <= bInt ? 'Option A' : 'Option B';
          out.innerHTML = `<div class="res-hero-box"><div class="res-hero-main">${winner} Saves ${fmt(diff)} in Interest</div><div class="res-hero-sub">Option A Interest: ${fmt(aInt)} vs Option B Interest: ${fmt(bInt)}</div></div>`;
        } else if (activeMode === 'crop') {
          const aNet = val('sc-ca-y') * val('sc-ca-p') - val('sc-ca-c');
          const bNet = val('sc-cb-y') * val('sc-cb-p') - val('sc-cb-c');
          const winner = aNet >= bNet ? 'Crop A' : 'Crop B';
          out.innerHTML = `<div class="res-hero-box"><div class="res-hero-main">${winner} Earns ${fmt(Math.abs(aNet - bNet))} More</div><div class="res-hero-sub">Crop A Net Profit: ${fmt(aNet)} vs Crop B Net Profit: ${fmt(bNet)}</div></div>`;
        } else if (activeMode === 'gold') {
          const goldBill = (r, w, m) => { const base = (r / 10) * w; return (base + base * (m / 100)) * 1.03; };
          const a = goldBill(val('sc-ga-r'), val('sc-ga-w'), val('sc-ga-m'));
          const b = goldBill(val('sc-gb-r'), val('sc-gb-w'), val('sc-gb-m'));
          const winner = a <= b ? 'Jeweller A' : 'Jeweller B';
          out.innerHTML = `<div class="res-hero-box"><div class="res-hero-main">${winner} Saves ${fmt(Math.abs(a - b))} (Incl. 3% GST)</div><div class="res-hero-sub">Jeweller A: ${fmt(a)} vs Jeweller B: ${fmt(b)}</div></div>`;
        } else if (activeMode === 'fert') {
          const a = val('sc-fa-n') * val('sc-fa-p');
          const b = val('sc-fb-n') * val('sc-fb-p');
          const winner = a <= b ? 'Combo A' : 'Combo B';
          out.innerHTML = `<div class="res-hero-box"><div class="res-hero-main">${winner} Saves ${fmt(Math.abs(a - b))}</div><div class="res-hero-sub">Combo A: ${fmt(a)} vs Combo B: ${fmt(b)}</div></div>`;
        } else {
          const a = val('sc-ma-q') * val('sc-ma-p') - val('sc-ma-c');
          const b = val('sc-mb-q') * val('sc-mb-p') - val('sc-mb-c');
          const winner = a >= b ? 'Market Yard A' : 'Market Yard B';
          out.innerHTML = `<div class="res-hero-box"><div class="res-hero-main">${winner} Nets ${fmt(Math.abs(a - b))} More</div><div class="res-hero-sub">Yard A Net: ${fmt(a)} vs Yard B Net: ${fmt(b)}</div></div>`;
        }
      };

      body.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', compute));
      compute();
    };

    renderMode();
    modal.style.display = 'flex';
  }

  // ---------------------------------------------------------------------------
  // 4. OPT-IN ALERTS & REMINDERS (ONLY ON EXPLICIT USER CLICK)
  // ---------------------------------------------------------------------------
  function wireOptInAlerts() {
    const bell = document.getElementById('notif-bell-btn');
    if (!bell || bell.dataset.v4Wired) return;
    bell.dataset.v4Wired = '1';
    bell.addEventListener('click', async () => {
      const te = isTe();
      const prefs = (() => { try { return JSON.parse(global.localStorage?.getItem(ALERTS_PREF_KEY) || '{}'); } catch { return {}; } })();
      const nextEnabled = !prefs.enabled;
      if (nextEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
        try { await Notification.requestPermission(); } catch {}
      }
      prefs.enabled = nextEnabled;
      prefs.updatedAt = new Date().toISOString();
      try { global.localStorage?.setItem(ALERTS_PREF_KEY, JSON.stringify(prefs)); } catch {}
      global.AgroLegacy?.showToast?.(
        nextEnabled
          ? (te ? '🔔 వాతావరణం, మండి & వడ్డీ రిమైండర్లు ఆన్ చేయబడ్డాయి' : '🔔 Weather, Mandi & Repayment alerts enabled')
          : (te ? '🔕 అలర్ట్‌లు ఆఫ్ చేయబడ్డాయి' : '🔕 Alerts paused')
      );
    });
  }

  function initFeaturesV4() {
    if (initFeaturesV4.__done) return;
    initFeaturesV4.__done = true;
    initAccessibilityMode();
    wireOptInAlerts();

    document.getElementById('btn-open-backup-restore')?.addEventListener('click', () => {
      document.getElementById('btn-settings-close')?.click();
      openBackupModal();
    });
    document.getElementById('btn-backup-modal-close')?.addEventListener('click', () => {
      const m = document.getElementById('backup-restore-modal');
      if (m) m.style.display = 'none';
    });
    document.getElementById('btn-open-scenario-compare')?.addEventListener('click', () => {
      document.getElementById('btn-settings-close')?.click();
      openScenarioComparison('loan');
    });
    document.getElementById('btn-scenario-modal-close')?.addEventListener('click', () => {
      const m = document.getElementById('scenario-compare-modal');
      if (m) m.style.display = 'none';
    });
  }

  global.AgroV4Features = {
    init: initFeaturesV4,
    openBackupModal,
    openScenarioComparison,
    buildBackupBundle,
    encryptBackupBundle,
    decryptBackupBundle
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initFeaturesV4);
    else initFeaturesV4();
  }
})(typeof window !== 'undefined' ? window : globalThis);
