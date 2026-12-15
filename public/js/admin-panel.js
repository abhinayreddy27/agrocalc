/**
 * AgroCalc 2.0 - Module 7: Server-Authenticated Admin Panel & User Feedback
 * Protects all admin publishing, content editing, feedback triage & health monitoring with server-side auth.
 */
(function (global) {
  'use strict';

  let sessionState = { authenticated: false, role: null, authConfigured: true };
  let activeAdminTab = 'news';

  function isHiddenAdminRoute() {
    try {
      const view = new URLSearchParams(global.location?.search || '').get('view');
      return view === 'admin' || (global.location?.hash || '').toLowerCase() === '#admin';
    } catch {
      return false;
    }
  }

  function syncAdminVisibility() {
    if (typeof document === 'undefined' || !document) return;
    const pill = document.getElementById('pill-admin');
    if (pill) {
      const visible = Boolean(sessionState.authenticated) || isHiddenAdminRoute();
      pill.style.display = visible ? 'inline-flex' : 'none';
      pill.setAttribute('aria-hidden', visible ? 'false' : 'true');
    }
    const settingsAdminBtn = document.getElementById('btn-settings-admin');
    if (settingsAdminBtn) {
      const visible = Boolean(sessionState.authenticated) || isHiddenAdminRoute();
      settingsAdminBtn.style.display = visible ? 'inline-flex' : 'none';
    }
  }

  async function fetchSession() {
    try {
      const res = await fetch('/api/admin/session', { credentials: 'include', cache: 'no-store', signal: AbortSignal.timeout(6000) });
      const data = await res.json();
      if (res.ok) {
        sessionState = data;
        syncAdminVisibility();
        return data;
      }
    } catch {}
    sessionState = { authenticated: false, role: null, authConfigured: false, offline: true };
    syncAdminVisibility();
    return sessionState;
  }

  async function syncPublishedNews() {
    try {
      const res = await fetch('/api/admin/news', { cache: 'no-cache' });
      if (!res.ok) return [];
      const data = await res.json();
      if (Array.isArray(data.items)) {
        const mapped = data.items.map((row) => ({
          id: row.id,
          isCustom: true,
          category: row.category,
          tag: row.tag,
          date: row.created_at ? new Date(row.created_at).toLocaleDateString('en-IN') : 'Recent',
          title: row.title,
          desc: row.content,
          videoUrl: row.video_url || '',
          link: row.official_url || ''
        }));
        localStorage.setItem('agrocalc_custom_news', JSON.stringify(mapped));
        return mapped;
      }
    } catch {}
    return [];
  }

  async function renderAdminView(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';
    const t = (en, te) => isTe ? te : en;
    container.innerHTML = `<p class="staff-loading" role="status">${t('Checking staff session…', 'సిబ్బంది సెషన్‌ను తనిఖీ చేస్తున్నాం…')}</p>`;
    const loading = container.firstElementChild;
    await fetchSession();
    if (container.firstElementChild !== loading || !container.isConnected) return;

    container.innerHTML = `
      <div class="staff-heading">
        <h2>${t('Staff workspace', 'సిబ్బంది కార్యస్థలం')}</h2>
        <p>${t('Manage published updates, reference data and feedback.', 'ప్రచురించిన సమాచారం, సూచిక డేటా మరియు అభిప్రాయాలను నిర్వహించండి.')}</p>
      </div>

      <div id="admin-auth-box"></div>
      <div id="admin-work-box"></div>

      <p class="staff-public-link"><a href="/?view=feedback">${t('Send public feedback', 'అభిప్రాయం పంపండి')}</a></p>
    `;

    const authBox = document.getElementById('admin-auth-box');
    const workBox = document.getElementById('admin-work-box');

    if (!sessionState.authenticated) {
      authBox.innerHTML = `
        <form class="staff-sign-in" aria-labelledby="staff-sign-in-title">
          <h3 id="staff-sign-in-title">${t('Staff sign-in', 'సిబ్బంది ప్రవేశం')}</h3>
          ${!sessionState.authConfigured ? `<p class="staff-status" role="status">${t('Staff sign-in is unavailable on this deployment.', 'ఈ సైట్‌లో సిబ్బంది ప్రవేశం ప్రస్తుతం అందుబాటులో లేదు.')}</p>` : ''}
          <label for="adm-user">${t('Staff username', 'సిబ్బంది వినియోగదారు పేరు')}</label>
          <input type="text" id="adm-user" class="form-control" autocomplete="username" maxlength="40" value="admin">
          <label for="adm-pass">${t('Password', 'పాస్‌వర్డ్')}</label>
          <input type="password" id="adm-pass" class="form-control" autocomplete="current-password" maxlength="1024" required>
          <button type="submit" class="workspace-action" id="btn-adm-login" ${sessionState.authConfigured ? '' : 'disabled'}>${t('Sign in', 'ప్రవేశించండి')}</button>
          <p id="staff-sign-in-status" role="status"></p>
        </form>
      `;
      authBox.querySelector('form').onsubmit = async (event) => {
        event.preventDefault();
        if (!sessionState.authConfigured) return;
        const button = authBox.querySelector('#btn-adm-login');
        const status = authBox.querySelector('#staff-sign-in-status');
        if (button.disabled) return;
        button.disabled = true;
        status.textContent = t('Signing in…', 'ప్రవేశం జరుగుతోంది…');
        const username = document.getElementById('adm-user').value.trim();
        const password = document.getElementById('adm-pass').value;
        try {
          const res = await fetch('/api/admin/login', {
            method: 'POST',
            credentials: 'include',
            signal: AbortSignal.timeout(6000),
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
          });
          const data = await res.json();
          if (res.ok && data.ok) {
            global.AgroLegacy?.showToast(`✅ Signed in as ${data.role}`);
            renderAdminView(container);
          } else {
            status.textContent = t('Sign-in failed. Check your credentials.', 'ప్రవేశం విఫలమైంది. మీ వివరాలను సరిచూడండి.');
          }
        } catch {
          status.textContent = t('Could not reach the sign-in service.', 'ప్రవేశ సేవను చేరుకోలేకపోయాము.');
        } finally {
          button.disabled = false;
        }
      };
      return;
    }

    authBox.innerHTML = `
      <div class="source-badge-strip">
        <span>🟢 Signed in as <strong>${global.escapeHtml(sessionState.role)}</strong> • Session expires ${sessionState.expiresAt ? new Date(sessionState.expiresAt).toLocaleTimeString('en-IN') : ''}</span>
        <button type="button" class="btn-export-pill" id="btn-adm-logout">🚪 ${t('Sign Out', 'నిష్క్రమించండి')}</button>
      </div>
    `;
    document.getElementById('btn-adm-logout').onclick = async () => {
      await fetch('/api/admin/logout', { method: 'POST', credentials: 'include' }).catch(() => {});
      renderAdminView(container);
    };

    workBox.innerHTML = `
      <div class="platform-tabs staff-tabs" aria-label="${t('Staff tools', 'సిబ్బంది సాధనాలు')}">
        <button type="button" class="platform-tab-btn ${activeAdminTab === 'news' ? 'active' : ''}" data-adm-tab="news">📰 ${t('News & Alerts', 'వార్తలు, హెచ్చరికలు')}</button>
        ${sessionState.local ? '' : `<button type="button" class="platform-tab-btn ${activeAdminTab === 'bullion' ? 'active' : ''}" data-adm-tab="bullion">🪙 IBJA Bullion</button>`}
        <button type="button" class="platform-tab-btn ${activeAdminTab === 'content' ? 'active' : ''}" data-adm-tab="content">🛠️ ${t('Calculators, Crops & Schemes', 'కాలిక్యులేటర్లు, పంటలు, పథకాలు')}</button>
        <button type="button" class="platform-tab-btn ${activeAdminTab === 'health' ? 'active' : ''}" data-adm-tab="health">${t('Overview and activity', 'స్థితి, కార్యకలాపాలు')}</button>
        <button type="button" class="platform-tab-btn ${activeAdminTab === 'feedback' ? 'active' : ''}" data-adm-tab="feedback">💬 ${t('Feedback Triage', 'అభిప్రాయాలు')}</button>
      </div>
      <div id="adm-tab-body"></div>
    `;

    workBox.querySelectorAll('[data-adm-tab]').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.admTab === activeAdminTab));
      b.onclick = () => {
        activeAdminTab = b.getAttribute('data-adm-tab');
        renderAdminView(container);
      };
    });

    const tabBody = document.getElementById('adm-tab-body');

    if (sessionState.local && activeAdminTab === 'bullion') activeAdminTab = 'news';
    if (activeAdminTab === 'news') {
      const existingNews = await syncPublishedNews();
      tabBody.innerHTML = `
        <div class="platform-card">
          <h4>📢 Publish News / Weather / Mandi Alert (Server-Authenticated)</h4>
          <div class="form-grid-2" style="margin-top:0.5rem;">
            <div class="form-group"><label for="an-title">Title *</label><input type="text" id="an-title" class="form-control"></div>
            <div class="form-group"><label for="an-cat">Category</label><select id="an-cat" class="select-control"><option value="tg-news">Telangana News</option><option value="india-news">India News</option><option value="schemes">Govt Scheme</option><option value="weather">Weather Advisory</option><option value="mandi">Mandi Alert</option></select></div>
          </div>
          <div class="form-grid-3">
            <div class="form-group"><label for="an-tag">Tag</label><input type="text" id="an-tag" class="form-control" value="UPDATE"></div>
            <div class="form-group"><label for="an-vid">Video URL (http/https only)</label><input type="url" id="an-vid" class="form-control" placeholder="https://youtube.com/..."></div>
            <div class="form-group"><label for="an-url">Official Portal URL (http/https only)</label><input type="url" id="an-url" class="form-control" placeholder="https://dharani.telangana.gov.in"></div>
          </div>
          <div class="form-group"><label for="an-body">Content *</label><textarea id="an-body" class="form-control" rows="3"></textarea></div>
          ${sessionState.local ? `<p>${t('Local preview only. No notifications are sent.', 'స్థానిక ప్రివ్యూ. నోటిఫికేషన్లు పంపబడవు.')}</p>` : `<div class="form-group" style="display:flex; align-items:center; gap:0.5rem; margin:0.4rem 0 0.8rem;">
            <input type="checkbox" id="an-push" style="width:18px; height:18px;">
            <label for="an-push" style="margin:0; font-weight:600;">🔔 Authorize browser notification alert for this verified bulletin</label>
          </div>`}
          <button type="button" class="btn-modal-primary" id="btn-an-pub">📢 ${t('Publish to Database', 'డేటాబేస్‌లో ప్రచురించండి')}</button>
        </div>

        <div class="platform-card">
          <h4>📋 Published Server Articles (${existingNews.length})</h4>
          <div class="data-table-wrap">
            <table class="agro-table">
              <thead><tr><th>Tag</th><th>Title</th><th>Date</th><th>Action</th></tr></thead>
              <tbody>
                ${existingNews.length ? existingNews.map((item) => `
                  <tr>
                    <td>${global.escapeHtml(item.tag || '')}</td>
                    <td><strong>${global.escapeHtml(item.title || '')}</strong></td>
                    <td>${global.escapeHtml(item.created_at ? new Date(item.created_at).toLocaleDateString('en-IN') : (item.date || ''))}</td>
                    <td>${sessionState.role === 'admin' ? `<button type="button" class="btn-dev-delete" data-del-news="${global.escapeHtml(item.id)}">🗑️ Delete</button>` : 'Editor (Read-only)'}</td>
                  </tr>
                `).join('') : '<tr><td colspan="4">No server-published articles yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
      document.getElementById('btn-an-pub').onclick = async () => {
        const title = document.getElementById('an-title').value.trim();
        const content = document.getElementById('an-body').value.trim();
        const sendPush = Boolean(document.getElementById('an-push')?.checked);
        const res = await fetch('/api/admin/news', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            category: document.getElementById('an-cat').value,
            tag: document.getElementById('an-tag').value.trim(),
            videoUrl: document.getElementById('an-vid').value.trim(),
            officialUrl: document.getElementById('an-url').value.trim(),
            content,
            sendPush
          })
        });
        const data = await res.json();
        global.AgroLegacy?.showToast(res.ok ? '✅ Published to server database!' : ('⚠️ ' + (data.error || 'Failed')));
        if (res.ok) {
          if (data.pushAuthorized && typeof global.sendPushNotification === 'function') {
            global.sendPushNotification('📢 ' + title, content.slice(0, 110));
          }
          await syncPublishedNews();
          renderAdminView(container);
        }
      };
      tabBody.querySelectorAll('[data-del-news]').forEach((btn) => {
        btn.onclick = async () => {
          const id = btn.getAttribute('data-del-news');
          const res = await fetch(`/api/admin/news?id=${encodeURIComponent(id)}`, { method: 'DELETE', credentials: 'include' });
          const data = await res.json().catch(() => ({}));
          global.AgroLegacy?.showToast(res.ok ? '🗑️ Deleted from database' : ('⚠️ ' + (data.error || 'Delete failed')));
          if (res.ok) renderAdminView(container);
        };
      });
    } else if (activeAdminTab === 'bullion') {
      tabBody.innerHTML = '<div class="platform-card"><p>⏳ Loading IBJA API status & audit records...</p></div>';
      const [stRes, auRes] = await Promise.all([
        fetch('/api/admin/bullion/status', { credentials: 'include' }),
        fetch('/api/admin/bullion/audit', { credentials: 'include' })
      ]);
      const st = await stRes.json().catch(() => ({}));
      const au = await auRes.json().catch(() => ({ rates: [], corrections: [] }));

      tabBody.innerHTML = `
        <div class="platform-card">
          <div class="bullion-sec-head">
            <h4>🪙 IBJA API Connection & Manual Sync</h4>
            <button type="button" class="btn-modal-primary" id="btn-adm-ibja-sync">🔄 Trigger Manual IBJA Sync</button>
          </div>
          <div class="kpi-grid-4" style="margin-top:0.75rem;">
            <div class="kpi-tile"><div class="kpi-tile-lbl">IBJA Credentials</div><div class="kpi-tile-val"><span class="status-pill ${st.ibjaConfigured ? 'live' : 'unavailable'}">${st.ibjaConfigured ? 'Configured' : 'Pending'}</span></div></div>
            <div class="kpi-tile"><div class="kpi-tile-lbl">PostgreSQL DB</div><div class="kpi-tile-val"><span class="status-pill ${st.dbConnected ? 'live' : 'unavailable'}">${st.dbConnected ? 'Connected' : 'Not Attached'}</span></div></div>
            <div class="kpi-tile"><div class="kpi-tile-lbl">Verified Rows</div><div class="kpi-tile-val">${st.totalVerifiedCount ?? 0}</div></div>
            <div class="kpi-tile"><div class="kpi-tile-lbl">Last Successful Fetch</div><div class="kpi-tile-val" style="font-size:0.85rem;">${st.lastSuccessfulFetch?.fetched_at ? new Date(st.lastSuccessfulFetch.fetched_at).toLocaleString('en-IN') : 'None yet'}</div></div>
          </div>

          <h5 style="margin:0.85rem 0 0.4rem;">Failed Fetch Requests</h5>
          <div class="data-table-wrap">
            <table class="agro-table">
              <thead><tr><th>Time</th><th>Trigger</th><th>Status</th><th>Message</th></tr></thead>
              <tbody>
                ${(st.failedRequests || []).map((f) => `
                  <tr>
                    <td>${new Date(f.fetched_at).toLocaleString('en-IN')}</td>
                    <td>${global.escapeHtml(f.trigger_type)}</td>
                    <td><span class="status-pill unavailable">${f.status_code ?? 'ERR'}</span></td>
                    <td>${global.escapeHtml(f.message)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="4">No failed requests logged.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>

        <div class="platform-card">
          <h4>🛠️ Auditable Rate Correction (Admin Role Only)</h4>
          <p style="font-size:0.82rem; color:var(--text-muted);">Every manual correction records the old rate, new rate, staff identity, timestamp, and mandatory reason in <code>bullion_audit_log</code>.</p>
          <div class="form-grid-3" style="margin-top:0.5rem;">
            <div class="form-group"><label for="bc-metal">Metal</label><select id="bc-metal" class="select-control"><option value="gold">Gold</option><option value="silver">Silver</option></select></div>
            <div class="form-group"><label for="bc-purity">Purity</label><select id="bc-purity" class="select-control"><option value="999">999</option><option value="995">995</option><option value="916">916</option><option value="750">750</option><option value="585">585</option></select></div>
            <div class="form-group"><label for="bc-session">Session</label><select id="bc-session" class="select-control"><option value="AM">AM</option><option value="PM">PM</option></select></div>
          </div>
          <div class="form-grid-3">
            <div class="form-group"><label for="bc-date">Rate Date</label><input type="date" id="bc-date" class="form-control" value="${st.kolkataDate || new Date().toISOString().slice(0, 10)}"></div>
            <div class="form-group"><label for="bc-rate">Verified Rate (₹)</label><input type="number" id="bc-rate" class="form-control" step="0.01" min="1"></div>
            <div class="form-group"><label for="bc-reason">Audit Reason * (8+ chars)</label><input type="text" id="bc-reason" class="form-control" placeholder="e.g. Official IBJA circular correction"></div>
          </div>
          <button type="button" class="btn-modal-primary" id="btn-adm-ibja-correct">📝 Submit Audited Correction</button>
        </div>

        <div class="platform-card">
          <h4>📜 Historical Rates & Audit Trail</h4>
          <div class="data-table-wrap">
            <table class="agro-table">
              <thead><tr><th>Date</th><th>Session</th><th>Metal / Purity</th><th>Rate</th><th>Source</th><th>Verified</th></tr></thead>
              <tbody>
                ${(au.rates || []).slice(0, 30).map((r) => `
                  <tr>
                    <td>${global.escapeHtml(r.rate_date)}</td>
                    <td>${global.escapeHtml(r.session)}</td>
                    <td>${global.escapeHtml(r.metal)} ${global.escapeHtml(r.purity)}</td>
                    <td>₹${Number(r.rate).toLocaleString('en-IN')} / ${global.escapeHtml(r.unit)}</td>
                    <td>${global.escapeHtml(r.source)}</td>
                    <td><span class="status-pill ${r.verified ? 'live' : 'unavailable'}">${r.verified ? 'Verified' : 'No'}</span></td>
                  </tr>
                `).join('') || '<tr><td colspan="6">No historical rates stored yet.</td></tr>'}
              </tbody>
            </table>
          </div>
          <h5 style="margin:1rem 0 0.4rem;">Correction Audit Log</h5>
          <div class="data-table-wrap">
            <table class="agro-table">
              <thead><tr><th>Time</th><th>Target</th><th>Old → New</th><th>Reason</th><th>By</th></tr></thead>
              <tbody>
                ${(au.corrections || []).map((c) => `
                  <tr>
                    <td>${new Date(c.corrected_at).toLocaleString('en-IN')}</td>
                    <td>${global.escapeHtml(c.rate_date)} ${global.escapeHtml(c.session)} ${global.escapeHtml(c.metal)} ${global.escapeHtml(c.purity)}</td>
                    <td>${c.old_rate ?? '—'} → <strong>${c.new_rate}</strong></td>
                    <td>${global.escapeHtml(c.reason)}</td>
                    <td>${global.escapeHtml(c.corrected_by)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="5">No corrections logged.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;

      document.getElementById('btn-adm-ibja-sync').onclick = async () => {
        const res = await fetch('/api/admin/bullion/sync', { method: 'POST', credentials: 'include' });
        const out = await res.json();
        global.AgroLegacy?.showToast((res.ok ? '✓ ' : '⚠️ ') + (out.message || out.status));
        renderAdminView(container);
      };

      document.getElementById('btn-adm-ibja-correct').onclick = async () => {
        const res = await fetch('/api/admin/bullion/correct', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            metal: document.getElementById('bc-metal').value,
            purity: document.getElementById('bc-purity').value,
            session: document.getElementById('bc-session').value,
            rateDate: document.getElementById('bc-date').value,
            newRate: Number(document.getElementById('bc-rate').value),
            reason: document.getElementById('bc-reason').value.trim()
          })
        });
        const out = await res.json();
        global.AgroLegacy?.showToast(res.ok ? '✅ Audited correction saved!' : ('⚠️ ' + (out.error || 'Correction rejected')));
        if (res.ok) renderAdminView(container);
      };
    } else if (activeAdminTab === 'content') {
      tabBody.innerHTML = `
        <div class="platform-card">
          <h4>🛠️ Manage Calculators, Crops, Schemes & Content Sources</h4>
          <div class="form-grid-2" style="margin-top:0.5rem;">
            <div class="form-group"><label for="ac-type">Item Type</label><select id="ac-type" class="select-control"><option value="calculator">Calculator / Category</option><option value="crop">Crop Info</option><option value="scheme">Govt Scheme</option><option value="source">API / Official Source</option></select></div>
            <div class="form-group"><label for="ac-title">Title / Identifier</label><input type="text" id="ac-title" class="form-control" placeholder="e.g. Paddy MSP 2026-27"></div>
          </div>
          <div class="form-group"><label for="ac-json">JSON Metadata / Notes</label><textarea id="ac-json" class="form-control" rows="3" placeholder='{"source":"agricoop.nic.in","rate":2320}'></textarea></div>
          <button type="button" class="btn-modal-primary" id="btn-ac-save" ${sessionState.local && sessionState.role !== 'admin' ? 'disabled' : ''}>💾 ${t('Save Content Record', 'సమాచార నమోదును భద్రపరచండి')}</button>
          <div id="ac-list" style="margin-top:0.75rem;"></div>
        </div>
      `;
      const loadContent = async () => {
        const res = await fetch('/api/admin/content', { credentials: 'include' });
        const data = await res.json();
        document.getElementById('ac-list').innerHTML = (data.items || []).map((it) => `
          <div class="breakdown-table-row">
            <span><strong>[${global.escapeHtml(it.item_type)}]</strong> ${global.escapeHtml(it.title)}</span>
            <span class="status-pill live">${it.enabled ? 'Enabled' : 'Disabled'}</span>
          </div>
        `).join('') || '<p>No database content overrides yet.</p>';
      };
      loadContent();
      document.getElementById('btn-ac-save').onclick = async () => {
        let payload = {};
        try {
          payload = JSON.parse(document.getElementById('ac-json').value || '{}');
        } catch {
          global.AgroLegacy?.showToast(t('Enter valid JSON metadata.', 'సరైన JSON వివరాలను నమోదు చేయండి.'));
          return;
        }
        const res = await fetch('/api/admin/content', {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            itemType: document.getElementById('ac-type').value,
            title: document.getElementById('ac-title').value.trim(),
            payload
          })
        });
        const data = await res.json();
        global.AgroLegacy?.showToast(res.ok ? '✅ Saved!' : ('⚠️ ' + (data.error || 'Error')));
        if (res.ok) loadContent();
      };
    } else if (activeAdminTab === 'health') {
      tabBody.innerHTML = `<div class="platform-card" role="status"><p>${t('Checking staff services…', 'సిబ్బంది సేవలను తనిఖీ చేస్తున్నాం…')}</p></div>`;
      const res = await fetch('/api/admin/health', { credentials: 'include' }).catch(() => null);
      if (!res?.ok) {
        tabBody.textContent = t('Staff service unavailable. Sign in again if your session expired.', 'సేవ అందుబాటులో లేదు. సెషన్ ముగిస్తే మళ్లీ ప్రవేశించండి.');
        return;
      }
      const data = await res.json();
      const env = data.environment || {};
      tabBody.innerHTML = `
        <div class="platform-card">
          <h4>🩺 API & Environment Health Monitor</h4>
          <div class="studio-staff-status">
            ${Object.entries(env).map(([k, ok]) => `
              <div class="kpi-tile">
                <div class="kpi-tile-lbl">${global.escapeHtml(k)}</div>
                <div class="kpi-tile-val"><span class="status-pill ${ok ? 'live' : 'unavailable'}">${ok ? 'Configured' : 'Pending'}</span></div>
              </div>
            `).join('')}
          </div>
          ${sessionState.local && sessionState.role === 'admin' && data.features ? `
            <div class="studio-conversion-links">
              <button type="button" id="btn-local-weather-setting" class="btn-export-pill">${data.features.weatherEnabled
                ? t('Pause local weather requests', 'స్థానిక వాతావరణ సేవను ఆపండి')
                : t('Allow local weather requests', 'స్థానిక వాతావరణ సేవకు అనుమతించండి')}</button>
            </div>
            <h4>${t('Staff activity', 'సిబ్బంది కార్యకలాపాలు')}</h4>
            <div class="data-table-wrap" tabindex="0" role="region" aria-label="${t('Staff activity', 'సిబ్బంది కార్యకలాపాలు')}">
              <table class="agro-table"><thead><tr><th>${t('Time', 'సమయం')}</th><th>${t('Role', 'పాత్ర')}</th><th>${t('Action', 'చర్య')}</th></tr></thead>
              <tbody>${(data.audit || []).map(row => `<tr><td>${global.escapeHtml(row.recorded_at)}</td><td>${global.escapeHtml(row.actor)}</td><td>${global.escapeHtml(row.action)}</td></tr>`).join('') ||
                `<tr><td colspan="3">${t('No staff activity yet.', 'ఇంకా సిబ్బంది కార్యకలాపాలు లేవు.')}</td></tr>`}</tbody></table>
            </div>` : ''}
          <div class="data-table-wrap">
            <table class="agro-table">
              <thead><tr><th>Endpoint</th><th>Provider</th><th>Status</th><th>Latency</th><th>Message</th></tr></thead>
              <tbody>
                ${(data.recentLogs || []).map((l) => `
                  <tr>
                    <td>${global.escapeHtml(l.endpoint)}</td>
                    <td>${global.escapeHtml(l.provider)}</td>
                    <td><span class="status-pill ${l.ok ? 'live' : 'unavailable'}">${l.status_code}</span></td>
                    <td>${l.latency_ms} ms</td>
                    <td>${global.escapeHtml(l.message)}</td>
                  </tr>
                `).join('') || '<tr><td colspan="5">No API health logs recorded yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
      tabBody.querySelector('#btn-local-weather-setting')?.addEventListener('click', async event => {
        event.target.disabled = true;
        try {
          const response = await fetch('/api/admin/features', { method: 'POST', credentials: 'include',
            headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ feature: 'weather', enabled: !data.features.weatherEnabled }) });
          if (!response.ok) throw new Error();
          await renderAdminView(container);
        } catch {
          event.target.disabled = false;
          global.AgroLegacy?.showToast(t('Unable to save feature settings.', 'సేవ సెట్టింగులు భద్రపరచలేకపోయాము.'));
        }
      });
    } else if (activeAdminTab === 'feedback') {
      tabBody.innerHTML = '<div class="platform-card"><p>⏳ Loading user feedback...</p></div>';
      const res = await fetch('/api/feedback', { credentials: 'include' });
      const data = await res.json();
      tabBody.innerHTML = `
        <div class="platform-card">
          <h4>💬 Farmer Feedback Queue</h4>
          <div class="data-table-wrap">
            <table class="agro-table">
              <thead><tr><th>Name / Village</th><th>Category</th><th>Message</th><th>Status</th></tr></thead>
              <tbody>
                ${(data.items || []).map((f) => `
                  <tr>
                    <td><strong>${global.escapeHtml(f.name)}</strong><br><small>${global.escapeHtml(f.village)}</small></td>
                    <td>${global.escapeHtml(f.category)}</td>
                    <td>${global.escapeHtml(f.message)}</td>
                    <td><span class="status-pill ${f.status === 'resolved' ? 'live' : 'cached'}">${f.status === 'resolved' ? t('Resolved', 'పరిష్కరించారు') : t('New', 'కొత్తది')}</span>
                      ${sessionState.local ? `<button type="button" class="btn-export-pill" data-feedback-id="${global.escapeHtml(f.id)}" data-feedback-next="${f.status === 'resolved' ? 'new' : 'resolved'}">${f.status === 'resolved' ? t('Reopen', 'మళ్లీ తెరవండి') : t('Resolve', 'పరిష్కరించండి')}</button>` : ''}
                    </td>
                  </tr>
                `).join('') || '<tr><td colspan="4">No feedback submissions yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      `;
      tabBody.querySelectorAll('[data-feedback-id]').forEach(button => {
        button.onclick = async () => {
          button.disabled = true;
          try {
            const response = await fetch('/api/feedback', { method: 'PATCH', credentials: 'include',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ id: button.dataset.feedbackId, status: button.dataset.feedbackNext }) });
            if (!response.ok) throw new Error();
            await renderAdminView(container);
          } catch {
            button.disabled = false;
            global.AgroLegacy?.showToast(t('Unable to update feedback.', 'అభిప్రాయ స్థితిని మార్చలేకపోయాము.'));
          }
        };
      });
    }
  }

  function bindFeedbackForm(defaultCategory, prefillMsg) {
    const catEl = document.getElementById('fb-cat');
    const msgEl = document.getElementById('fb-msg');
    if (catEl && defaultCategory) catEl.value = defaultCategory;
    if (msgEl && prefillMsg) msgEl.value = prefillMsg;
    const btn = document.getElementById('btn-fb-send');
    if (!btn) return;
    btn.onclick = async () => {
      const message = document.getElementById('fb-msg').value.trim();
      if (message.length < 5) {
        global.AgroLegacy?.showToast('Please enter at least 5 characters.');
        return;
      }
      try {
        const res = await fetch('/api/feedback', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: document.getElementById('fb-name').value.trim(),
            village: document.getElementById('fb-village').value.trim(),
            category: document.getElementById('fb-cat').value,
            message
          })
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          document.getElementById('fb-msg').value = '';
          global.AgroLegacy?.showToast(data.dbConnected ? '✅ Feedback saved to database!' : '✅ ' + (data.message || 'Feedback submitted!'));
        } else {
          global.AgroLegacy?.showToast('⚠️ ' + (data.error || 'Could not submit feedback.'));
        }
      } catch {
        global.AgroLegacy?.showToast('⚠️ Offline: feedback submission requires internet connection.');
      }
    };
  }

  function renderPublicFeedbackView(container) {
    if (!container) return;
    const isTe = global.STATE?.lang === 'te';
    const toolCtx = global.__agroFeedbackContextTool || '';
    container.innerHTML = `
      <div class="platform-hero">
        <h2>💬 ${isTe ? 'తప్పు నివేదించండి / కొత్త కాలిక్యులేటర్ సూచించండి' : 'Report Wrong Value or Suggest a Calculator'}</h2>
        <p>${isTe ? 'రేట్లు, యూనిట్లు, తెలుగు అనువాదాలు లేదా ఫీచర్ల గురించి మాకు తెలియజేయండి.' : 'Tell us if any statutory rate, regional unit, formula, or translation needs updating.'}</p>
      </div>
      <div class="platform-card">
        <div class="form-grid-3">
          <div class="form-group"><label for="fb-name">${isTe ? 'పేరు' : 'Your Name'}</label><input type="text" id="fb-name" class="form-control" placeholder="Name"></div>
          <div class="form-group"><label for="fb-village">${isTe ? 'గ్రామం / జిల్లా' : 'Village / District'}</label><input type="text" id="fb-village" class="form-control" placeholder="e.g. Suryapet"></div>
          <div class="form-group"><label for="fb-cat">${isTe ? 'వర్గం' : 'Category'}</label><select id="fb-cat" class="select-control"><option value="general">General</option><option value="calculator">Calculator Rate / Formula Issue</option><option value="mandi">Mandi / Weather Data</option><option value="translation">Telugu Translation</option></select></div>
        </div>
        <div class="form-group"><label for="fb-msg">${isTe ? 'వివరాలు *' : 'Details / Suggested Calculator *'}</label><textarea id="fb-msg" class="form-control" rows="3" placeholder="Share exact rate/value reference or new calculator idea..."></textarea></div>
        <button type="button" class="btn-modal-primary" id="btn-fb-send">📨 ${isTe ? 'ఫీడ్‌బ్యాక్ పంపండి' : 'Submit Feedback'}</button>
      </div>
    `;
    bindFeedbackForm(toolCtx ? 'calculator' : 'general', toolCtx ? `Regarding ${toolCtx}: ` : '');
    global.__agroFeedbackContextTool = '';
  }

  global.AgroAdmin = {
    fetchSession,
    syncPublishedNews,
    syncAdminVisibility,
    renderAdminView,
    renderPublicFeedbackView,
    isAuthenticated: () => Boolean(sessionState.authenticated)
  };
  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      syncAdminVisibility();
      fetchSession();
    });
  }
})(window);
