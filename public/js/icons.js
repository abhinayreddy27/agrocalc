/**
 * AgroCalc 2.0 - 55+ Custom Duotone Vector App Icon System
 * Crisp 2px stroke geometry + soft 18% opacity duotone fills, 100% offline SVG.
 */
(function (global) {
  'use strict';

  const PATHS = {
    // Core Navigation & App Chrome
    home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" fill="currentColor" fill-opacity="0.16"/><path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="2" fill="currentColor" fill-opacity="0.18"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2" fill="currentColor" fill-opacity="0.18"/>',
    calc: '<rect x="5" y="2" width="14" height="20" rx="2.5" fill="currentColor" fill-opacity="0.12"/><rect x="8" y="5" width="8" height="3" rx="1" fill="currentColor" fill-opacity="0.28"/><path d="M8 12h2M14 12h2M8 15.5h2M14 15.5h2M8 19h2M14 19h2"/>',
    history: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><path d="M12 7v5l3.2 2"/>',
    settings: '<circle cx="12" cy="12" r="3.2" fill="currentColor" fill-opacity="0.22"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    star: '<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.7 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2" fill="currentColor" fill-opacity="0.2"/>',
    search: '<circle cx="11" cy="11" r="7.5" fill="currentColor" fill-opacity="0.12"/><path d="m20.5 20.5-4.2-4.2"/>',
    mic: '<rect x="9" y="2" width="6" height="11" rx="3" fill="currentColor" fill-opacity="0.2"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" y1="19" x2="12" y2="22"/>',
    close: '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
    menu: '<line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><polyline points="21 3 21 9 15 9"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" fill="currentColor" fill-opacity="0.14"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
    sparkles: '<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" fill="currentColor" fill-opacity="0.22"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" fill="currentColor" fill-opacity="0.15"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2" fill="currentColor" fill-opacity="0.16"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
    share: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" fill="currentColor" fill-opacity="0.18"/>',
    'file-text': '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" fill="currentColor" fill-opacity="0.15"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/>',
    table: '<rect x="3" y="3" width="18" height="18" rx="2" fill="currentColor" fill-opacity="0.14"/><line x1="3" y1="9" x2="21" y2="9"/><line x1="3" y1="15" x2="21" y2="15"/><line x1="9" y1="9" x2="9" y2="21"/>',
    sun: '<circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.25"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
    moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="currentColor" fill-opacity="0.2"/>',
    bell: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" fill="currentColor" fill-opacity="0.18"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.2"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    palette: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><circle cx="9" cy="9" r="1.5" fill="currentColor"/><circle cx="15" cy="9.5" r="1.5" fill="currentColor"/><circle cx="9.5" cy="14.5" r="1.5" fill="currentColor"/><circle cx="15" cy="14.5" r="1.5" fill="currentColor"/>',
    sliders: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/>',
    smartphone: '<rect x="6" y="2" width="12" height="20" rx="2.5" fill="currentColor" fill-opacity="0.15"/><line x1="11" y1="18" x2="13" y2="18"/>',
    'panel-left': '<rect x="3" y="3" width="18" height="18" rx="2.5" fill="currentColor" fill-opacity="0.12"/><line x1="9" y1="3" x2="9" y2="21"/>',

    // Agriculture & Telangana Domain
    leaf: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" fill="currentColor" fill-opacity="0.2"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    farm: '<path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" fill="currentColor" fill-opacity="0.2"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>',
    wheat: '<path d="M2 22 16 8"/><path d="M3.47 12.53 5 11l1.53 1.53a3.5 3.5 0 0 1 0 4.94L5 19l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" fill="currentColor" fill-opacity="0.22"/><path d="M7.47 8.53 9 7l1.53 1.53a3.5 3.5 0 0 1 0 4.94L9 15l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" fill="currentColor" fill-opacity="0.22"/><path d="M11.47 4.53 13 3l1.53 1.53a3.5 3.5 0 0 1 0 4.94L13 11l-1.53-1.53a3.5 3.5 0 0 1 0-4.94Z" fill="currentColor" fill-opacity="0.22"/>',
    seedling: '<path d="M7 20h10"/><path d="M10 20c5.5-2.5.8-6.4 3-10" /><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" fill="currentColor" fill-opacity="0.22"/><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" fill="currentColor" fill-opacity="0.22"/>',
    flask: '<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10l2.2 4.5H4.8L7 16z" fill="currentColor" fill-opacity="0.24" stroke="none"/>',
    sprayer: '<rect x="7" y="7" width="10" height="14" rx="2.5" fill="currentColor" fill-opacity="0.18"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/><path d="M7 11H4l-1-3"/><circle cx="3" cy="6" r="1"/>',
    tractor: '<path d="M3 4h9l1 7"/><path d="M4 11V4"/><path d="M8 10V4"/><path d="M18 5c-.6 0-1 .4-1 1v5.6"/><path d="m10 11 11 .9c.6 0 .9.5.8 1.1l-.8 5h-1"/><circle cx="7" cy="15" r="4" fill="currentColor" fill-opacity="0.2"/><circle cx="18" cy="18" r="2" fill="currentColor" fill-opacity="0.2"/>',
    droplet: '<path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" fill="currentColor" fill-opacity="0.2"/>',
    weather: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" fill="currentColor" fill-opacity="0.18"/>',
    warehouse: '<path d="M22 8.35V20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.35A2 2 0 0 1 3.26 6.5l8-3.2a2 2 0 0 1 1.48 0l8 3.2A2 2 0 0 1 22 8.35Z" fill="currentColor" fill-opacity="0.15"/><path d="M6 18h12M6 14h12"/><rect x="6" y="10" width="12" height="12"/>',
    milk: '<path d="M8 2h8"/><path d="M9 2v2.8L6.6 8.3A2 2 0 0 0 6 9.7V20a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V9.7a2 2 0 0 0-.6-1.4L15 4.8V2"/><rect x="6" y="13" width="12" height="9" rx="1" fill="currentColor" fill-opacity="0.2" stroke="none"/>',
    borewell: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.12"/><path d="M12 3v18"/><path d="M7 8l5 4 5-4"/><path d="M7 14l5 4 5-4"/>',
    scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" fill="currentColor" fill-opacity="0.2"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z" fill="currentColor" fill-opacity="0.2"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
    chili: '<path d="M17 4c1 0 2 .6 2 1.8 0 4.5-3.2 9.7-8.2 12.7-2.6 1.5-5.3 1.4-6.8.1 3.3-1.4 5.9-4 7.7-7.7C13 8.2 14.3 4 17 4z" fill="currentColor" fill-opacity="0.22"/><path d="M17 4c-.3-1.2.4-2 1.5-2"/>',
    news: '<path d="M4 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor" fill-opacity="0.14"/><path d="M7 8h9M7 12h9M7 16h5"/>',
    scheme: '<path d="M3 21h18"/><path d="M5 21V9l7-4 7 4v12" fill="currentColor" fill-opacity="0.16"/><path d="M9 21v-6h6v6"/>',

    // Land & Property
    map: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" fill="currentColor" fill-opacity="0.16"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
    land: '<polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" fill="currentColor" fill-opacity="0.16"/><line x1="9" y1="3" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="21"/>',
    partition: '<rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fill-opacity="0.14"/><line x1="12" y1="4" x2="12" y2="20"/><line x1="12" y1="12" x2="21" y2="12"/>',
    compass: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" fill="currentColor" fill-opacity="0.28"/>',
    stamp: '<path d="M5 20h14"/><rect x="4" y="15" width="16" height="3" rx="1" fill="currentColor" fill-opacity="0.22"/><path d="M10 15V9a2.5 2.5 0 1 1 4 0v6"/>',

    // Money, Loans, Savings & Tax
    coins: '<circle cx="8" cy="8" r="5.5" fill="currentColor" fill-opacity="0.2"/><path d="M18.09 10.37A5.5 5.5 0 1 1 10.34 18" fill="currentColor" fill-opacity="0.12"/><path d="M7.5 6v4"/>',
    rupee: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><path d="M8.5 7.5h7M8.5 10.5h7M8.5 13.5l5.5 5M8.5 13.5h2.5a3 3 0 0 0 0-6"/>',
    bank: '<line x1="3" y1="21" x2="21" y2="21"/><polygon points="12 3 20 8 4 8" fill="currentColor" fill-opacity="0.2"/><line x1="6" y1="11" x2="6" y2="18"/><line x1="10" y1="11" x2="10" y2="18"/><line x1="14" y1="11" x2="14" y2="18"/><line x1="18" y1="11" x2="18" y2="18"/>',
    landmark: '<line x1="3" y1="21" x2="21" y2="21"/><polygon points="12 3 20 8 4 8" fill="currentColor" fill-opacity="0.2"/><line x1="6" y1="11" x2="6" y2="18"/><line x1="10" y1="11" x2="10" y2="18"/><line x1="14" y1="11" x2="14" y2="18"/><line x1="18" y1="11" x2="18" y2="18"/>',
    chart: '<path d="M3 3v18h18"/><path d="m7 14 4-4 4 3 5-6" stroke-width="2.2"/><path d="M7 14l4-4 4 3 5-6V21H7z" fill="currentColor" fill-opacity="0.16" stroke="none"/>',
    wallet: '<path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-2" fill="currentColor" fill-opacity="0.14"/><path d="M16 12h6v4h-6a2 2 0 0 1 0-4z" fill="currentColor" fill-opacity="0.22"/>',
    car: '<path d="M5 17H3v-5l2-5h11l3 5v5h-2" fill="currentColor" fill-opacity="0.16"/><circle cx="7" cy="17" r="2"/><circle cx="17" cy="17" r="2"/>',
    piggy: '<path d="M19 5c-1.5 0-2.8 1.4-3 2-3.5-1.5-11-.3-11 5 0 1.8 0 3 2 4.5V20h4v-2h3v2h4v-4c1-.5 1.7-1 2-2h2v-4h-2c0-1-.5-1.5-1-2V5z" fill="currentColor" fill-opacity="0.18"/><circle cx="15" cy="11" r="1"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill="currentColor" fill-opacity="0.18"/>',
    percent: '<circle cx="6.5" cy="6.5" r="2.5" fill="currentColor" fill-opacity="0.22"/><circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" fill-opacity="0.22"/><line x1="19" y1="5" x2="5" y2="19"/>',
    receipt: '<path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" fill="currentColor" fill-opacity="0.14"/><path d="M8 7h8M8 11h8M8 15h5"/>',
    currency: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.15"/><path d="M9 8h6M9 11h6M9 14l4.5 4"/>',
    compare: '<rect x="3" y="4" width="7" height="16" rx="1.5" fill="currentColor" fill-opacity="0.18"/><rect x="14" y="4" width="7" height="16" rx="1.5" fill="currentColor" fill-opacity="0.1"/>',

    // Gold & Silver
    gem: '<path d="M6 3h12l4 6-10 13L2 9Z" fill="currentColor" fill-opacity="0.2"/><path d="M11 3 8 9l4 13 4-13-3-6"/><path d="M2 9h20"/>',
    gold: '<path d="M4 17l2-7h12l2 7H4z" fill="currentColor" fill-opacity="0.24"/><path d="M7 10l1.5-4h7L17 10"/>',

    // Home, Construction & Electrical
    brick: '<rect x="3" y="4" width="18" height="16" rx="2" fill="currentColor" fill-opacity="0.14"/><path d="M3 10h18M3 15h18M9 4v6M15 10v5M9 15v5"/>',
    paint: '<rect x="4" y="3" width="13" height="6" rx="2" fill="currentColor" fill-opacity="0.22"/><path d="M17 6h2a1 1 0 0 1 1 1v3l-8 2v4"/><rect x="10" y="16" width="4" height="5" rx="1" fill="currentColor" fill-opacity="0.2"/>',
    tiles: '<rect x="3" y="3" width="18" height="18" rx="2" fill="currentColor" fill-opacity="0.12"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="currentColor" fill-opacity="0.22"/>',
    solar: '<polygon points="3 18 7 8 17 8 21 18 3 18" fill="currentColor" fill-opacity="0.18"/><line x1="12" y1="8" x2="12" y2="18"/><line x1="5" y1="13" x2="19" y2="13"/><path d="M12 2v2M6 4l1 1.5M18 4l-1 1.5"/>',
    watertank: '<rect x="5" y="6" width="14" height="15" rx="2" fill="currentColor" fill-opacity="0.12"/><path d="M5 13h14v6a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6z" fill="currentColor" fill-opacity="0.22" stroke="none"/><path d="M9 6V3h6v3"/>',
    ac: '<rect x="2" y="5" width="20" height="8" rx="2" fill="currentColor" fill-opacity="0.16"/><path d="M6 17c0 1.5-1 2.5-1 3M12 17c0 1.5 0 2.5 0 3M18 17c0 1.5 1 2.5 1 3"/>',

    // Everyday, Health & Scientific
    convert: '<path d="M17 3l4 4-4 4"/><path d="M3 7h18"/><path d="M7 21l-4-4 4-4"/><path d="M21 17H3"/>',
    speed: '<path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0" fill="currentColor" fill-opacity="0.14"/>',
    fuel: '<rect x="4" y="3" width="10" height="18" rx="2" fill="currentColor" fill-opacity="0.16"/><path d="M14 7h2a2 2 0 0 1 2 2v7a2 2 0 0 0 2 2"/><path d="M7 7h4v4H7z"/>',
    temp: '<path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" fill="currentColor" fill-opacity="0.2"/>',
    cpu: '<rect x="5" y="5" width="14" height="14" rx="2" fill="currentColor" fill-opacity="0.16"/><rect x="9" y="9" width="6" height="6"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>',
    calendar: '<rect x="3" y="4" width="18" height="18" rx="2" fill="currentColor" fill-opacity="0.14"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
    clock: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><polyline points="12 7 12 12 15.5 14"/>',
    health: '<path d="M12 21s-7-4.5-9-9a5.2 5.2 0 0 1 9-5.2A5.2 5.2 0 0 1 21 12c-2 4.5-9 9-9 9z" fill="currentColor" fill-opacity="0.22"/>',
    flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z" fill="currentColor" fill-opacity="0.2"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" fill="currentColor" fill-opacity="0.16"/><circle cx="9" cy="7" r="4" fill="currentColor" fill-opacity="0.2"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
    utensils: '<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>',
    shop: '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" fill="currentColor" fill-opacity="0.16"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>',
    sigma: '<path d="M18 7V4H6l6 8-6 8h12v-3"/>',
    triangle: '<polygon points="12 3 21 19 3 19" fill="currentColor" fill-opacity="0.16"/>',
    binary: '<rect x="14" y="14" width="4" height="6" rx="2" fill="currentColor" fill-opacity="0.2"/><rect x="6" y="4" width="4" height="6" rx="2" fill="currentColor" fill-opacity="0.2"/><path d="M6 20h4"/><path d="M14 10h4"/><path d="M6 14h2v6"/><path d="M14 4h2v6"/>',
    grad: '<polygon points="12 3 2 8 12 13 22 8 12 3" fill="currentColor" fill-opacity="0.2"/><path d="M6 10.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-5.5"/>',
    text: '<polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/>',
    list: '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
    sort: '<path d="m3 16 4 4 4-4"/><path d="M7 20V4"/><path d="m21 8-4-4-4 4"/><path d="M17 4v16"/>',
    info: '<circle cx="12" cy="12" r="9.5" fill="currentColor" fill-opacity="0.14"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>'
  };

  function render(name, opts) {
    const o = opts || {};
    const size = o.size || 20;
    const fill = o.filled ? 'currentColor' : 'none';
    const cls = o.className ? ` class="${o.className}"` : '';
    const inner = PATHS[name] || PATHS.calc;
    return `<svg${cls} width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;
  }

  global.AgroIcons = { PATHS, render };
})(typeof window !== 'undefined' ? window : globalThis);
