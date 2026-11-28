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
    ['view-dashboard', 'view-tool-detail', 'view-farmers-news', 'view-platform'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.remove('view-active');
        el.classList.add('view-hidden');
      }
    });
  }

  function openPlatformSection(sectionId) {
    activePlatformSection = sectionId;
    if (global.STATE) global.STATE.currentTool = null;

    hideAllMainViews();
    const pView = document.getElementById('view-platform');
    const pContent = document.getElementById('platform-view-content');
    const badge = document.getElementById('platform-view-badge');
    if (pView) {
      pView.classList.remove('view-hidden');
      pView.classList.add('view-active');
    }
    if (typeof global.scrollTo === 'function') global.scrollTo({ top: 0, behavior: 'smooth' });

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

  function wirePlatformNavigation() {
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-platform]');
      if (btn) {
        e.preventDefault();
        openPlatformSection(btn.getAttribute('data-platform'));
      }
    });

    // Ensure bottom-nav items for live-agri & farm-manager open platform views cleanly
    document.querySelectorAll('.bottom-nav .nav-item').forEach((item) => {
      const nav = item.getAttribute('data-nav');
      if (nav === 'live-agri' || nav === 'farm-manager') {
        item.addEventListener('click', () => openPlatformSection(nav));
      } else {
        item.addEventListener('click', () => {
          const pView = document.getElementById('view-platform');
          if (pView) {
            pView.classList.remove('view-active');
            pView.classList.add('view-hidden');
          }
          activePlatformSection = null;
        });
      }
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
    setTxt('#lbl-nav-tools', isTe ? 'లెక్కలు' : 'Calculators');
    setTxt('#lbl-nav-rates', isTe ? 'ధరలు' : 'Rates');
    setTxt('#lbl-nav-farm', isTe ? 'నా ఫామ్' : 'My Farm');
    setTxt('#lbl-nav-more', isTe ? 'మరిన్ని' : 'More');
    setTxt('#txt-back-platform', isTe ? 'హోమ్‌కి తిరిగి వెళ్ళండి' : 'Back to All Tools');
    setTxt('#btn-footer-feedback', isTe ? 'తప్పు నివేదించు / కొత్త టూల్ సూచించు' : 'Report Wrong Value / Suggest Calculator');
    setTxt('#footer-privacy-note', isTe
      ? 'Works offline. మీ చరిత్ర మరియు పొలం రికార్డులు మీ పరికరంలోనే ఉంటాయి.'
      : 'Works offline. No tracking. Your history stays on this device.');
    const searchEl = document.getElementById('tool-search');
    if (searchEl) {
      searchEl.placeholder = isTe
        ? '101+ కాలిక్యులేటర్లలో వెతకండి (వడ్డీ, ధరణి, EMI...)'
        : 'Search 101+ calculators (Vaddi, Dharani, EMI, Gold...)';
    }
    setTxt('#offline-status-banner span', isTe
      ? '📴 మీరు ఆఫ్‌లైన్‌లో ఉన్నారు — అన్ని కాలిక్యులేటర్లు & సేవ్ చేసిన పొలం రికార్డులు ఆఫ్‌లైన్‌లో పనిచేస్తాయి.'
      : '📴 You are offline — All calculators & saved farm records work offline. Live weather/mandi sync resumes when online.');
  }

  function initPwaInstallAndUpdate() {
    let deferredPrompt = null;
    const installBtn = document.getElementById('btn-pwa-install');
    const iosBtn = document.getElementById('btn-ios-install-help');

    global.addEventListener?.('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn) installBtn.style.display = 'inline-flex';
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        try { await deferredPrompt.userChoice; } catch {}
        deferredPrompt = null;
        installBtn.style.display = 'none';
      });
    }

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
      const showUpdateBanner = (worker) => {
        const banner = document.getElementById('sw-update-banner');
        const btn = document.getElementById('btn-sw-reload');
        if (!banner || !btn) return;
        banner.style.display = 'block';
        btn.onclick = () => {
          worker?.postMessage({ type: 'SKIP_WAITING' });
          global.location?.reload?.();
        };
      };
      global.navigator.serviceWorker.getRegistration().then((reg) => {
        if (!reg) return;
        if (reg.waiting) showUpdateBanner(reg.waiting);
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

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootAgroCalc2);
  } else {
    bootAgroCalc2();
  }
})(window);
