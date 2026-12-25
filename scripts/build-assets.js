/**
 * AgroCalc 4.0 Production Asset Builder (esbuild)
 * - Splits public/app.js into lean initial core + lazy on-demand tool & news chunks
 * - Extracts lightweight catalog metadata stub for extra/agri tools so search/counts stay 110+
 * - Minifies CSS & JS bundles into public/dist/ while keeping readable sources intact for Node tests
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const esbuild = require('esbuild');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const DIST_DIR = path.join(PUBLIC_DIR, 'dist');

function readPub(rel) {
  return fs.readFileSync(path.join(PUBLIC_DIR, rel), 'utf8');
}

function writeDist(name, content) {
  fs.mkdirSync(DIST_DIR, { recursive: true });
  const outPath = path.join(DIST_DIR, name);
  fs.writeFileSync(outPath, content, 'utf8');
  return Buffer.byteLength(content, 'utf8');
}

function minifyJs(code, label) {
  const res = esbuild.transformSync(code, {
    minify: true,
    target: 'es2020',
    legalComments: 'none',
    sourcefile: label
  });
  return res.code;
}

function minifyCss(css, label) {
  const res = esbuild.transformSync(css, {
    loader: 'css',
    minify: true,
    legalComments: 'none',
    sourcefile: label
  });
  return res.code;
}

function buildExtraMetaStub() {
  const noop = () => {};
  const sandbox = {
    window: null,
    globalThis: null,
    document: undefined,
    localStorage: { getItem: () => null, setItem: noop },
    console,
    Math,
    Number,
    String,
    Array,
    Object,
    Set,
    Map,
    Date,
    RegExp,
    JSON,
    parseFloat,
    parseInt,
    isNaN,
    isFinite
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.runInNewContext(readPub('js/extra-tools.js'), sandbox);
  vm.runInNewContext(readPub('js/agri-tools.js'), sandbox);

  const extraMeta = (sandbox.AgroExtraTools?.CALCULATORS || []).map((c) => ({
    id: c.id,
    region: c.region,
    category: c.category,
    title: c.title,
    titleTe: c.titleTe,
    desc: c.desc,
    descTe: c.descTe,
    subCategory: c.subCategory,
    keywords: c.keywords || '',
    icon: c.icon || ''
  }));
  const agriMeta = (sandbox.AgroAgriTools?.NEW_AGRI_CARDS || []).map((c) => ({
    id: c.id,
    region: 'telangana',
    category: 'farm',
    title: c.title || c.enName || '',
    titleTe: c.titleTe || c.teName || '',
    desc: c.desc || c.enDesc || '',
    descTe: c.descTe || c.teDesc || '',
    subCategory: c.subCategory || 'Agri',
    keywords: 'farm agriculture crop ' + (c.enName || c.title || ''),
    icon: c.icon || ''
  }));

  return `(function(global){
  var EXTRA_META = ${JSON.stringify(extraMeta)};
  var AGRI_META = ${JSON.stringify(agriMeta)};
  function appendCard(grids, item, isTe) {
    var reg = item.region || 'india';
    var targetGrid = grids[reg] || grids.india || grids.root;
    if (!targetGrid || targetGrid.querySelector('.tool-card[data-open="' + item.id + '"]')) return;
    var el = document.createElement('div');
    el.className = 'tool-card';
    el.setAttribute('data-open', item.id);
    el.setAttribute('data-cat', item.category || 'conv');
    el.setAttribute('data-subcat', item.subCategory || '');
    var kw = Array.isArray(item.keywords) ? item.keywords.join(' ') : (item.keywords || '');
    el.setAttribute('data-keywords', kw);
    var slug = (global.AGRO_SEO_ROUTES && global.AGRO_SEO_ROUTES[item.id]) || item.id.replace(/^tool-/, '');
    var iconSvg = (global.AgroIcons && global.AgroIcons.render) ? global.AgroIcons.render(item.icon || 'calc', { size: 22 }) : '🧮';
    el.innerHTML = '<div class="tool-card-icon tool-svg-badge" data-svg-injected="1">' + iconSvg + '</div>' +
      '<div class="tool-card-info"><h4></h4><p></p></div>' +
      '<a href="/' + slug + '" class="arrow-indicator" data-open="' + item.id + '" aria-label="Open ' + (item.title || '') + '">➔</a>';
    el.querySelector('h4').textContent = isTe ? (item.titleTe || item.title) : item.title;
    el.querySelector('p').textContent = isTe ? (item.descTe || item.desc) : item.desc;
    targetGrid.appendChild(el);
  }
  function injectMeta() {
    if (typeof document === 'undefined') return;
    var grids = {
      telangana: document.querySelector('[data-region-group="telangana"] .tools-grid'),
      india: document.querySelector('[data-region-group="india"] .tools-grid'),
      international: document.querySelector('[data-region-group="international"] .tools-grid'),
      root: document.getElementById('legacy-tools-catalog')
    };
    if (!grids.telangana && !grids.india && !grids.root) return;
    var isTe = (global.STATE && global.STATE.lang) === 'te';
    EXTRA_META.forEach(function(c) { appendCard(grids, c, isTe); });
    AGRI_META.forEach(function(c) { appendCard(grids, c, isTe); });
  }
  if (!global.AgroExtraTools) global.AgroExtraTools = { __fullLoaded: false, CALCULATORS: EXTRA_META, injectExtraCards: injectMeta };
  if (!global.AgroAgriTools) global.AgroAgriTools = { __fullLoaded: false, NEW_AGRI_CARDS: AGRI_META, initAgriTools: injectMeta };
  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectMeta);
    else injectMeta();
  }
})(typeof window !== 'undefined' ? window : globalThis);`;
}

function splitAppJs() {
  const src = readPub('app.js');
  const idx = (marker) => {
    const pos = src.indexOf(marker);
    if (pos < 0) throw new Error(`Split marker missing in public/app.js: ${marker}`);
    return pos;
  };
  const p1 = idx('function renderVaddiTool(');
  const p2 = idx('function mountCalculatorWidget(');
  const p3 = idx('function renderCalcTool(');
  const p4 = idx('function formatCurrency(');
  const p5 = idx('function renderCottonTool(');
  const p6 = idx('function playKeyClickSound(');
  const p7 = idx('function renderFarmersNewsHub(');
  const p8 = idx('function initPushNotifications(');

  const coreSrc =
    src.slice(0, p1) +
    '\n' +
    src.slice(p2, p3) +
    '\n' +
    src.slice(p4, p5) +
    '\n' +
    src.slice(p6, p7) +
    '\n' +
    src.slice(p8);

  const toolsASrc = src.slice(p1, p2);
  const toolsBSrc = src.slice(p3, p4) + '\n' + src.slice(p5, p6);
  const newsSrc = src.slice(p7, p8);

  return { coreSrc, toolsASrc, toolsBSrc, newsSrc };
}

function main() {
  const stats = {};

  // 1. Combined minified CSS
  const cssRaw = readPub('css/tokens.css') + '\n' + readPub('style.css');
  stats['app.min.css'] = writeDist('app.min.css', minifyCss(cssRaw, 'app.css'));

  // 2. Core bundle (critical shared data + helpers + lazy loader + lightweight 110-tool catalog meta)
  const coreBundleRaw = [
    readPub('js/db.js'),
    readPub('js/rates.config.js'),
    readPub('js/seo-routes.js'),
    readPub('js/market-store.js'),
    readPub('js/calculator-registry.js'),
    readPub('js/icons.js'),
    readPub('js/lazy-loader.js'),
    buildExtraMetaStub()
  ].join('\n;\n');
  stats['core-bundle.min.js'] = writeDist('core-bundle.min.js', minifyJs(coreBundleRaw, 'core-bundle.js'));

  // 3. Split & minified app.js
  const { coreSrc, toolsASrc, toolsBSrc, newsSrc } = splitAppJs();
  stats['app-core.min.js'] = writeDist('app-core.min.js', minifyJs(coreSrc, 'app-core.js'));
  stats['app-tools-a.min.js'] = writeDist('app-tools-a.min.js', minifyJs(toolsASrc, 'app-tools-a.js'));
  stats['app-tools-b.min.js'] = writeDist('app-tools-b.min.js', minifyJs(toolsBSrc, 'app-tools-b.js'));
  stats['app-news.min.js'] = writeDist('app-news.min.js', minifyJs(newsSrc, 'app-news.js'));

  // 4. UI Shell bundle (Homepage UX + Bento + Bullion strip + Theme/Backup/Onboarding)
  const uiBundleRaw = [
    readPub('js/core.js'),
    readPub('js/platform.js'),
    readPub('js/calc-shell.js'),
    readPub('js/features-v4.js'),
    readPub('js/bullion.js')
  ].join('\n;\n');
  stats['ui-bundle.min.js'] = writeDist('ui-bundle.min.js', minifyJs(uiBundleRaw, 'ui-bundle.js'));

  // 5. Individual lazy / standalone minified chunks
  const individual = [
    ['js/extra-tools.js', 'extra-tools.min.js'],
    ['js/agri-tools.js', 'agri-tools.min.js'],
    ['js/price-compare.js', 'price-compare.min.js'],
    ['js/live-agri.js', 'live-agri.min.js'],
    ['js/farm-manager.js', 'farm-manager.min.js'],
    ['js/disease-schemes.js', 'disease-schemes.min.js'],
    ['js/exports.js', 'exports.min.js'],
    ['js/admin-panel.js', 'admin-panel.min.js'],
    ['js/telemetry.js', 'telemetry.min.js'],
    ['js/seo-widget.js', 'seo-widget.min.js'],
    ['js/rates.config.js', 'rates.config.min.js'],
    ['js/market-store.js', 'market-store.min.js'],
    ['js/core.js', 'core.min.js'],
    ['js/bullion.js', 'bullion.min.js'],
    ['js/lazy-loader.js', 'lazy-loader.min.js']
  ];
  for (const [srcRel, distName] of individual) {
    stats[distName] = writeDist(distName, minifyJs(readPub(srcRel), srcRel));
  }

  // 6. SEO calculator slim runtime bundle (only if SEO calculator page opens)
  const totalDist = Object.values(stats).reduce((a, b) => a + b, 0);
  console.log('Built public/dist/ production assets:');
  for (const [k, v] of Object.entries(stats)) {
    console.log(`  ${k}: ${(v / 1024).toFixed(1)} KiB`);
  }
  console.log(`  TOTAL dist/: ${(totalDist / 1024).toFixed(1)} KiB`);
  const initialJs = stats['core-bundle.min.js'] + stats['app-core.min.js'] + stats['ui-bundle.min.js'];
  console.log(`  Homepage initial JS payload (raw minified): ${(initialJs / 1024).toFixed(1)} KiB (CSS: ${(stats['app.min.css'] / 1024).toFixed(1)} KiB)`);
}

main();
