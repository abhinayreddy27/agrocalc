/**
 * AgroCalc 2.0 Platform Orchestrator & Extensible Indian Language Registry
 */
(function (global) {
  'use strict';

  let activePlatformSection = null;

  // Extensible language pack registry (EN + TE active; ready for additional Indian languages)
  global.AgroLangRegistry = {
    supported: [
      { code: 'en', label: 'English', native: 'English' },
      { code: 'te', label: 'Telugu', native: 'తెలుగు' }
    ],
    registerPack: function (code, meta, dictionary) {
      if (!global.I18N) return;
      global.I18N[code] = Object.assign({}, global.I18N.en, dictionary);
      if (!this.supported.some((x) => x.code === code)) {
        this.supported.push({ code, label: meta.label || code, native: meta.native || code });
      }
    }
  };

  function hideAllMainViews() {
    ['view-dashboard', 'view-all-tools', 'view-tool-detail', 'view-farmers-news', 'view-platform'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove('view-active');
        el.classList.add('view-hidden');
      }
    });
  }

  function clearActiveSection() {
    activePlatformSection = null;
  }

  function openPlatformSection(sectionId) {
    activePlatformSection = sectionId;
    if (global.STATE) global.STATE.currentTool = null;
    if (typeof document !== 'undefined' && document.body) document.body.classList.remove('in-calculator-view');

    hideAllMainViews();
    const catView = document.getElementById('category-tools-view');
    if (catView) catView.style.display = 'none';
    const dash = document.getElementById('view-dashboard');
    if (dash) dash.classList.remove('is-directory-mode');
    const acBox = document.getElementById('search-autocomplete');
    if (acBox) acBox.style.display = 'none';

    const pView = document.getElementById('view-platform');
    const pContent = document.getElementById('platform-view-content');
    const badge = document.getElementById('platform-view-badge');
    if (pView) {
      pView.classList.remove('view-hidden');
      pView.classList.add('view-active');
    }
    if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });

    const titleMap = {
      weather: 'Village Weather — AgroCalc',
      'live-agri': 'Village Weather — AgroCalc',
      mandi: 'Mandi Prices — AgroCalc',
      'farm-manager': 'My Farm Manager — AgroCalc',
      'crop-disease': 'Crop Disease Guide — AgroCalc',
      schemes: 'Scheme Eligibility — AgroCalc',
      admin: 'Admin Panel — AgroCalc',
      feedback: 'Feedback — AgroCalc'
    };
    if (typeof document !== 'undefined' && titleMap[sectionId]) {
      document.title = titleMap[sectionId];
    }
    try {
      if (global.history?.replaceState && global.location?.pathname) {
        const nextUrl = `${global.location.pathname}?view=${encodeURIComponent(sectionId)}`;
        global.history.replaceState({ view: sectionId }, '', nextUrl);
      }
    } catch {}

    document.querySelectorAll('#region-nav .region-pill').forEach((p) => {
      p.classList.toggle('active', p.getAttribute('data-platform') === sectionId);
    });
    document.querySelectorAll('.app-sidebar [data-side-nav], .app-sidebar .sidebar-link').forEach((s) => {
      s.classList.toggle('active', s.getAttribute('data-side-nav') === sectionId);
    });
    document.querySelectorAll('.bottom-nav .nav-item').forEach((n) => {
      n.classList.toggle('active', n.getAttribute('data-nav') === sectionId);
    });

    const isTe = global.STATE?.lang === 'te';
    const pageMeta = {
      weather: ['Village Weather', 'గ్రామ వాతావరణం'],
      'live-agri': ['Village Weather', 'గ్రామ వాతావరణం'],
      mandi: ['Mandi Prices', 'మండి ధరలు'],
      'farm-manager': ['My Farm Manager', 'నా ఫామ్ మేనేజర్'],
      'crop-disease': ['Crop Disease Guide', 'పంట రోగాల గైడ్'],
      schemes: ['Government Schemes', 'ప్రభుత్వ పథకాలు'],
      admin: ['Admin Panel', 'అడ్మిన్ ప్యానెల్'],
      feedback: ['Report / Suggest', 'ఫీడ్‌బ్యాక్']
    };
    const mTitle = pageMeta[sectionId];
    if (mTitle && global.AgroShell?.syncTopPageTitle) {
      global.AgroShell.syncTopPageTitle(mTitle[0], mTitle[1], 'AgroCalc Farmer & Utility Platform', 'రైతు మరియు ఆర్థిక కాలిక్యులేటర్ ప్లాట్‌ఫామ్');
    }
    const missingModule =
      ((sectionId === 'weather' || sectionId === 'live-agri' || sectionId === 'mandi') && !global.AgroLiveAgri) ||
      (sectionId === 'farm-manager' && !global.AgroFarmManager) ||
      ((sectionId === 'crop-disease' || sectionId === 'schemes') && !global.AgroDiseaseSchemes) ||
      ((sectionId === 'admin' || sectionId === 'feedback') && !global.AgroAdmin);
    if (missingModule && global.AgroLazy?.ensureForSection) {
      pContent.innerHTML = `<div class="tool-detail-card"><p class="text-muted">${isTe ? '⏳ లోడ్ అవుతోంది...' : '⏳ Loading module...'}</p></div>`;
      global.AgroLazy.ensureForSection(sectionId).then(() => renderPlatformSection(sectionId)).catch((err) => {
        pContent.innerHTML = `<div class="tool-detail-card"><p style="color:var(--danger);font-weight:700;">Failed to load section: ${err?.message || 'Network error'}</p></div>`;
      });
      return;
    }
    if (sectionId === 'weather' || sectionId === 'live-agri') {
      if (badge) badge.textContent = isTe ? '🌦️ గ్రామ వాతావరణం' : '🌦️ Village Weather';
      if (global.AgroLiveAgri?.renderWeatherView) global.AgroLiveAgri.renderWeatherView(pContent);
      else global.AgroLiveAgri?.renderLiveAgriView?.(pContent);
    } else if (sectionId === 'mandi') {
      if (badge) badge.textContent = isTe ? '🌾 మండి ధరలు' : '🌾 Mandi Prices';
      if (global.AgroLiveAgri?.renderMandiView) global.AgroLiveAgri.renderMandiView(pContent);
      else global.AgroLiveAgri?.renderLiveAgriView?.(pContent);
    } else if (sectionId === 'farm-manager') {
      if (badge) badge.textContent = isTe ? '🚜 నా ఫామ్ మేనేజర్' : '🚜 My Farm Manager';
      global.AgroFarmManager?.renderFarmManagerView(pContent);
    } else if (sectionId === 'crop-disease') {
      if (badge) badge.textContent = isTe ? '🍃 పంట రోగాల గైడ్' : '🍃 Crop Disease Guide';
      global.AgroDiseaseSchemes?.renderCropDiseaseView(pContent);
    } else if (sectionId === 'schemes') {
      if (badge) badge.textContent = isTe ? '🏛️ ప్రభుత్వ పథకాల అర్హత' : '🏛️ Scheme Eligibility';
      global.AgroDiseaseSchemes?.renderSchemeCheckerView(pContent);
    } else if (sectionId === 'admin') {
      if (badge) badge.textContent = isTe ? '🔐 అడ్మిన్ ప్యానెల్' : '🔐 Admin Panel';
      global.AgroAdmin?.renderAdminView(pContent);
    } else if (sectionId === 'feedback') {
      if (badge) badge.textContent = isTe ? '💬 రైతు ఫీడ్‌బ్యాక్' : '💬 Report / Suggest';
      global.AgroAdmin?.renderPublicFeedbackView?.(pContent);
    }
  }

  function closeMobileSheets() {
    const backdrop = document.getElementById('mobile-sheet-backdrop');
    const moreSheet = document.getElementById('mobile-more-sheet');
    const mkSheet = document.getElementById('mobile-markets-sheet');
    if (backdrop) backdrop.style.display = 'none';
    if (moreSheet) moreSheet.style.display = 'none';
    if (mkSheet) mkSheet.style.display = 'none';
  }

  function openMobileSheet(sheetId) {
    closeMobileSheets();
    const backdrop = document.getElementById('mobile-sheet-backdrop');
    const sheet = document.getElementById(sheetId);
    if (backdrop) backdrop.style.display = 'block';
    if (sheet) sheet.style.display = 'block';
  }

  function wirePlatformNavigation() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-platform]');
      if (btn) {
        e.preventDefault();
        closeMobileSheets();
        openPlatformSection(btn.getAttribute('data-platform'));
      }
      const openNews = e.target.closest('[data-open-news]');
      if (openNews) {
        closeMobileSheets();
      }
    });

    document.getElementById('mobile-sheet-backdrop')?.addEventListener('click', closeMobileSheets);
    document.getElementById('btn-close-more-sheet')?.addEventListener('click', closeMobileSheets);
    document.getElementById('btn-close-markets-sheet')?.addEventListener('click', closeMobileSheets);

    // Ensure bottom-nav 5-item bar works seamlessly (Home, Tools, Markets, My Farm, More)
    document.querySelectorAll('.bottom-nav .nav-item').forEach((item) => {
      const nav = item.getAttribute('data-nav');
      if (nav === 'live-agri' || nav === 'farm-manager') {
        item.addEventListener('click', () => {
          closeMobileSheets();
          openPlatformSection(nav);
        });
      } else if (nav === 'markets') {
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          openMobileSheet('mobile-markets-sheet');
        });
      } else if (nav === 'more') {
        item.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopImmediatePropagation();
          openMobileSheet('mobile-more-sheet');
        });
      } else {
        item.addEventListener('click', () => {
          closeMobileSheets();
          const pView = document.getElementById('view-platform');
          if (pView) {
            pView.classList.remove('view-active');
            pView.classList.add('view-hidden');
          }
          activePlatformSection = null;
        });
      }
    });

    // Wire Mobile More Sheet personal actions
    document.getElementById('sheet-btn-history')?.addEventListener('click', () => {
      closeMobileSheets();
      document.getElementById('history-toggle-btn')?.click();
    });
    document.getElementById('sheet-btn-settings')?.addEventListener('click', () => {
      closeMobileSheets();
      document.getElementById('btn-settings-open')?.click();
    });
    document.getElementById('sheet-btn-favorites')?.addEventListener('click', () => {
      closeMobileSheets();
      global.AgroShell?.openFavoritesView?.() || document.getElementById('btn-customize-quick-tiles')?.click();
    });
    document.getElementById('sheet-btn-backup')?.addEventListener('click', () => {
      closeMobileSheets();
      document.getElementById('btn-open-backup-restore')?.click();
    });
    document.getElementById('sheet-btn-compare')?.addEventListener('click', () => {
      closeMobileSheets();
      document.getElementById('btn-open-scenario-compare')?.click();
    });

    // Ensure region tabs & back buttons hide #view-platform
    document.querySelectorAll('#region-nav .region-pill:not([data-platform])').forEach((p) => {
      p.addEventListener('click', () => {
        const pView = document.getElementById('view-platform');
        if (pView) {
          pView.classList.remove('view-active');
          pView.classList.add('view-hidden');
        }
        activePlatformSection = null;
      });
    });

    const backPlat = document.getElementById('btn-back-platform-home');
    if (backPlat) {
      backPlat.addEventListener('click', () => {
        activePlatformSection = null;
        document.getElementById('brand-home-btn')?.click();
      });
    }

    // Hide platform view when opening any calculator or news
    const origOpenTool = global.openTool;
    if (typeof origOpenTool === 'function') {
      global.openTool = function (toolId) {
        activePlatformSection = null;
        const pView = document.getElementById('view-platform');
        if (pView) {
          pView.classList.remove('view-active');
          pView.classList.add('view-hidden');
        }
        return origOpenTool(toolId);
      };
    }

    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) {
      langBtn.addEventListener('click', () => {
        setTimeout(() => {
          if (activePlatformSection) openPlatformSection(activePlatformSection);
        }, 35);
      });
    }
  }

  function applyPlatformTranslations() {
    const isTe = global.STATE?.lang === 'te';
    const setTxt = (sel, text) => {
      const el = document.querySelector(sel);
      if (el) el.textContent = text;
    };

    setTxt('#pill-weather .r-label', isTe ? 'గ్రామ వాతావరణం' : 'Village Weather');
    setTxt('#pill-mandi .r-label', isTe ? 'మండి ధరలు' : 'Mandi Prices');
    setTxt('#pill-farm-manager .r-label', isTe ? 'నా ఫామ్' : 'My Farm');
    setTxt('#pill-crop-disease .r-label', isTe ? 'పంట రోగాలు' : 'Crop Disease');
    setTxt('#pill-scheme-checker .r-label', isTe ? 'పథకాల అర్హత' : 'Scheme Check');
    setTxt('#pill-admin .r-label', isTe ? 'అడ్మిన్' : 'Admin');

    setTxt('[data-split="all"]', isTe ? '🌟 అన్ని మాడ్యూల్స్' : '🌟 All Modules');
    setTxt('[data-split="farmer"]', isTe ? '🌾 రైతు సూపర్ టూల్స్' : '🌾 Farmer Super Tools');
    setTxt('[data-split="universal"]', isTe ? '🧮 యూనివర్సల్ కాలిక్యులేటర్లు' : '🧮 Universal Calculators');

    setTxt('.hero-action-btn[data-platform="weather"]', isTe ? '🌦️ గ్రామ వాతావరణం' : '🌦️ Village Weather');
    setTxt('.hero-action-btn[data-platform="mandi"]', isTe ? '🌾 మండి ధరలు' : '🌾 Mandi Prices');
    setTxt('.hero-action-btn[data-platform="farm-manager"]', isTe ? '🚜 నా ఫామ్ మేనేజర్' : '🚜 My Farm Manager');
    setTxt('.hero-action-btn[data-platform="crop-disease"]', isTe ? '🍃 పంట రోగాల గైడ్' : '🍃 Crop Disease Guide');
    setTxt('.hero-action-btn[data-platform="schemes"]', isTe ? '🏛️ పథకాల అర్హత' : '🏛️ Scheme Eligibility');

    setTxt('#txt-recent-title', isTe ? 'ఇటీవల ఉపయోగించినవి' : 'Recently Used');
    setTxt('#txt-recent-desc', isTe ? 'మీరు ఇటీవల తెరిచిన కాలిక్యులేటర్లు' : 'Quickly resume calculators you opened recently');
    setTxt('#lbl-nav-home', isTe ? 'హోమ్' : 'Home');
    setTxt('#lbl-nav-tools', isTe ? 'టూల్స్' : 'Tools');
    setTxt('#lbl-nav-rates', isTe ? 'మార్కెట్లు' : 'Markets');
    setTxt('#lbl-nav-farm', isTe ? 'నా ఫామ్' : 'My Farm');
    setTxt('#lbl-nav-more', isTe ? 'మరిన్ని' : 'More');
    setTxt('#sw-update-text', isTe ? 'కొత్త AgroCalc అప్‌డేట్ సిద్ధంగా ఉంది' : 'New AgroCalc update ready');
    setTxt('#btn-sw-reload', isTe ? 'ఇప్పుడే నవీకరించండి' : 'Update Now');
    setTxt('#txt-back-platform', isTe ? 'హోమ్‌కి తిరిగి వెళ్ళండి' : 'Back to All Tools');
    setTxt('#btn-footer-feedback', isTe ? 'తప్పు నివేదించు / కొత్త టూల్ సూచించు' : 'Report Wrong Value / Suggest Calculator');
    setTxt('#footer-privacy-note', isTe
      ? 'ఆఫ్‌లైన్ సపోర్ట్. మీ చరిత్ర & పొలం రికార్డులు ఈ పరికరంలోనే ఉంటాయి. లైవ్ ధరలు/వాతావరణానికి ఇంటర్నెట్ అవసరం.'
      : 'Works offline. Your history & farm records stay on this device. Live weather/mandi/bullion require internet.');
    const searchEl = document.getElementById('tool-search');
    if (searchEl) {
      searchEl.placeholder = isTe
        ? '101+ కాలిక్యులేటర్లలో వెతకండి (వడ్డీ, ధరణి, EMI...)'
        : 'Search calculators (Vaddi, EMI, Gold...)';
    }
    setTxt('#offline-status-banner span', isTe
      ? '📴 మీరు ఆఫ్‌లైన్‌లో ఉన్నారు — అన్ని కాలిక్యులేటర్లు & సేవ్ చేసిన పొలం రికార్డులు ఆఫ్‌లైన్‌లో పనిచేస్తాయి.'
      : '📴 You are offline — All calculators & saved farm records work offline. Live weather/mandi sync resumes when online.');
  }

  function initPwaInstallAndUpdate() {
    let deferredPrompt = null;
    const installBtn = document.getElementById('btn-pwa-install');
    const dismissBtn = document.getElementById('btn-pwa-dismiss');
    const iosBtn = document.getElementById('btn-ios-install-help');
    const wasDismissed = localStorage.getItem('agrocalc_install_dismissed') === '1';

    global.addEventListener?.('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn && !wasDismissed) {
        installBtn.style.display = 'inline-flex';
        if (dismissBtn) dismissBtn.style.display = 'inline-flex';
      }
    });

    if (dismissBtn) {
      dismissBtn.addEventListener('click', () => {
        localStorage.setItem('agrocalc_install_dismissed', '1');
        if (installBtn) installBtn.style.display = 'none';
        dismissBtn.style.display = 'none';
      });
    }

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch {}
        deferredPrompt = null;
        localStorage.setItem('agrocalc_install_dismissed', '1');
        installBtn.style.display = 'none';
        if (dismissBtn) dismissBtn.style.display = 'none';
      });
    }

    // Footer Privacy / About / Contact info modal
    document.querySelectorAll('[data-info-modal]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.getAttribute('data-info-modal');
        const isTe = global.STATE?.lang === 'te';
        const copy = {
          privacy: isTe
            ? 'గోప్యత (Privacy): AgroCalc పూర్తిగా మీ పరికరంలోనే పనిచేస్తుంది. మీ చరిత్ర, ఇష్టమైనవి మరియు పొలం రికార్డులు IndexedDB & localStorage లో మాత్రమే సేవ్ అవుతాయి — ఎలాంటి వ్యక్తిగత ట్రాకింగ్ లేదు.'
            : 'Privacy: AgroCalc runs offline-first on your device. Your calculation history, favorites, and farm logs stay in local IndexedDB/localStorage with zero ad tracking.',
          about: isTe
            ? 'గురించి (About): AgroCalc 3.0 భారతదేశంలోని రైతులు, విద్యార్థులు మరియు కుటుంబాల కోసం రూపొందించబడిన ఉచిత ద్విభాషా (తెలుగు / English) కాలిక్యులేటర్ & అగ్రి-ఫిన్‌టెక్ ప్లాట్‌ఫారమ్.'
            : 'About: AgroCalc 3.0 is a free, bilingual (English/Telugu) offline-capable calculator and agri-fintech platform built for Indian farmers, students, and everyday users.',
          contact: isTe
            ? 'సంప్రదించండి (Contact): తప్పు విలువను నివేదించడానికి లేదా కొత్త కాలిక్యులేటర్‌ను సూచించడానికి ఫుటర్‌లోని "Report Wrong Value / Suggest Calculator" ఉపయోగించండి.'
            : 'Contact: Use "Report Wrong Value / Suggest Calculator" in the footer or Feedback in Settings to report an issue or suggest a new tool.'
        };
        global.AgroLegacy?.showToast ? global.AgroLegacy.showToast(copy[kind] || copy.about) : alert(copy[kind] || copy.about);
      });
    });

    const ua = (global.navigator?.userAgent || '').toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isStandalone = Boolean(global.navigator?.standalone || global.matchMedia?.('(display-mode: standalone)')?.matches);
    if (iosBtn && isIos && !isStandalone) {
      iosBtn.style.display = 'inline-flex';
      iosBtn.addEventListener('click', () => {
        const isTe = global.STATE?.lang === 'te';
        const msg = isTe
          ? '📲 iPhone/iPad లో ఇన్‌స్టాల్ చేయడానికి Safari లో "Share [⬆]" నొక్కి "Add to Home Screen" ఎంచుకోండి.'
          : '📲 On iPhone/iPad Safari: tap the Share button [⬆], scroll down, and tap "Add to Home Screen".';
        global.AgroLegacy?.showToast ? global.AgroLegacy.showToast(msg) : alert(msg);
      });
    }

    if (global.navigator?.serviceWorker && typeof global.navigator.serviceWorker.getRegistration === 'function') {
      let dismissedUpdateVersion = null;
      let refreshing = false;
      const hadControllerAtBoot = Boolean(global.navigator.serviceWorker.controller);
      global.navigator.serviceWorker.addEventListener?.('controllerchange', () => {
        if (hadControllerAtBoot && !refreshing) {
          refreshing = true;
          global.location?.reload?.();
        }
      });

      const showUpdateBanner = (worker) => {
        if (!worker || !global.navigator.serviceWorker.controller) return;
        const workerId = worker.scriptURL || 'waiting';
        if (dismissedUpdateVersion === workerId) return;
        const banner = document.getElementById('sw-update-banner');
        const btn = document.getElementById('btn-sw-reload');
        const dismissBtnSw = document.getElementById('btn-sw-dismiss');
        if (!banner || !btn) return;
        banner.style.display = 'inline-flex';
        btn.onclick = () => {
          banner.style.display = 'none';
          worker.postMessage({ type: 'SKIP_WAITING' });
        };
        if (dismissBtnSw) {
          dismissBtnSw.onclick = () => {
            dismissedUpdateVersion = workerId;
            banner.style.display = 'none';
          };
        }
      };
      global.navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        if (reg.waiting && global.navigator.serviceWorker.controller) showUpdateBanner(reg.waiting);
        reg.addEventListener('updatefound', () => {
          const nw = reg.installing;
          if (!nw) return;
          nw.addEventListener('statechange', () => {
            if (nw.state === 'installed' && global.navigator.serviceWorker.controller) {
              showUpdateBanner(nw);
            }
          });
        });
      }).catch(() => {});
    }
  }

  function bootAgroCalc2() {
    if (bootAgroCalc2.__done) return;
    bootAgroCalc2.__done = true;
    global.AgroAgriTools?.initAgriTools();
    global.AgroCore?.initCoreUX();
    wirePlatformNavigation();
    applyPlatformTranslations();
    initPwaInstallAndUpdate();

    const langBtn = document.getElementById('lang-toggle-btn');
    if (langBtn) {
      langBtn.addEventListener('click', () => setTimeout(applyPlatformTranslations, 25));
    }

    // Handle ?view=, #admin, or #/<tool-slug> shareable deep links after platform modules mount
    try {
      const view = new URLSearchParams(window.location.search || '').get('view');
      const rawHash = (window.location.hash || '').trim();
      const hashLower = rawHash.toLowerCase();
      if (hashLower === '#admin' || hashLower === '#/admin') {
        openPlatformSection('admin');
      } else if (hashLower.startsWith('#/') && hashLower.length > 2) {
        const slug = hashLower.slice(2);
        const toolId = slug.startsWith('tool-') ? slug : `tool-${slug}`;
        if (document.querySelector(`.tool-card[data-open="${toolId}"]`)) {
          global.openTool?.(toolId);
        }
      } else if (view && ['weather', 'mandi', 'live-agri', 'farm-manager', 'crop-disease', 'schemes', 'admin', 'feedback'].includes(view)) {
        openPlatformSection(view);
      }
    } catch {}
    global.addEventListener?.('hashchange', () => {
      if ((global.location?.hash || '').toLowerCase() === '#admin') openPlatformSection('admin');
    });
  }

  global.openPlatformSection = openPlatformSection;
  global.AgroPlatform = { openPlatformSection, clearActiveSection };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAgroCalc2);
  } else {
    bootAgroCalc2();
  }
})(window);
