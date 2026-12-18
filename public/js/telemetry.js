/**
 * AgroCalc 3.0 — Deferred, Privacy-Safe Analytics & Webmaster Telemetry Loader
 * - Google Analytics 4 (GA4) & Microsoft Clarity activate ONLY when real non-placeholder IDs are configured.
 * - Defers third-party script injection until after window.load / idle so PageSpeed Insights FCP/LCP stay unaffected.
 * - Never sends personal farmer names, debt figures, passbook numbers, or query inputs as custom events.
 */
(function (global) {
  'use strict';

  const DEFAULT_CONFIG = {
    gaMeasurementId: '',
    clarityProjectId: '',
    adsensePublisherId: ''
  };

  function getMetaContent(name) {
    if (typeof document === 'undefined') return '';
    return (document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') || '').trim();
  }

  const config = {
    gaMeasurementId: (global.AGRO_ANALYTICS_CONFIG?.gaMeasurementId || getMetaContent('agro-ga-id') || DEFAULT_CONFIG.gaMeasurementId).trim(),
    clarityProjectId: (global.AGRO_ANALYTICS_CONFIG?.clarityProjectId || getMetaContent('agro-clarity-id') || DEFAULT_CONFIG.clarityProjectId).trim(),
    adsensePublisherId: (global.AGRO_ANALYTICS_CONFIG?.adsensePublisherId || getMetaContent('agro-adsense-id') || DEFAULT_CONFIG.adsensePublisherId).trim()
  };

  let initialized = false;

  function loadGoogleAnalytics(measurementId) {
    if (!/^G-[A-Z0-9]{4,}$/i.test(measurementId)) return false;
    if (typeof document === 'undefined') return false;
    global.dataLayer = global.dataLayer || [];
    global.gtag = global.gtag || function () { global.dataLayer.push(arguments); };
    global.gtag('js', new Date());
    global.gtag('config', measurementId, {
      anonymize_ip: true,
      allow_google_signals: false,
      page_path: global.location?.pathname + global.location?.search
    });
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`;
    document.head.appendChild(s);
    return true;
  }

  function loadClarity(projectId) {
    if (!/^[a-z0-9]{6,}$/i.test(projectId)) return false;
    if (typeof document === 'undefined') return false;
    global.clarity = global.clarity || function () {
      (global.clarity.q = global.clarity.q || []).push(arguments);
    };
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
    document.head.appendChild(s);
    return true;
  }

  function loadAdSense(publisherId) {
    if (!/^ca-pub-\d{10,}$/.test(publisherId)) return false;
    if (typeof document === 'undefined') return false;
    if (global.location?.pathname?.startsWith('/admin')) return false;
    if (document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) return true;
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(publisherId)}`;
    document.head.appendChild(s);
    return true;
  }

  function scheduleIdle(fn) {
    if (typeof global.requestIdleCallback === 'function') {
      global.requestIdleCallback(fn, { timeout: 2500 });
    } else {
      setTimeout(fn, 1200);
    }
  }

  function boot() {
    if (initialized) return;
    initialized = true;
    scheduleIdle(() => {
      if (config.gaMeasurementId) loadGoogleAnalytics(config.gaMeasurementId);
      if (config.clarityProjectId) loadClarity(config.clarityProjectId);
      if (config.adsensePublisherId) loadAdSense(config.adsensePublisherId);
    });
  }

  function trackPageView(labelOrPath) {
    if (typeof global.gtag === 'function' && /^G-[A-Z0-9]{4,}$/i.test(config.gaMeasurementId)) {
      global.gtag('event', 'page_view', {
        page_path: String(labelOrPath || (global.location?.pathname + global.location?.hash)),
        page_title: typeof document !== 'undefined' ? document.title : 'AgroCalc'
      });
    }
  }

  function trackToolOpen(toolId) {
    if (typeof global.gtag === 'function' && /^G-[A-Z0-9]{4,}$/i.test(config.gaMeasurementId)) {
      global.gtag('event', 'select_content', {
        content_type: 'calculator',
        item_id: String(toolId || '').replace(/[^a-z0-9_-]/gi, '')
      });
    }
  }

  if (typeof global !== 'undefined') {
    global.AGRO_ANALYTICS_CONFIG = config;
    global.AgroTelemetry = { boot, trackPageView, trackToolOpen, config };
    if (typeof global.addEventListener === 'function') {
      global.addEventListener('hashchange', () => trackPageView());
      global.addEventListener('popstate', () => trackPageView());
      if (typeof document !== 'undefined') {
        if (document.readyState === 'complete') boot();
        else global.addEventListener('load', boot);
      }
    }
  }
})(typeof window !== 'undefined' ? window : globalThis);
