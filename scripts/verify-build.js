const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const required = [
  'netlify.toml',
  'package.json',
  '.env.example',
  'public/index.html',
  'public/gold-silver-rates.html',
  'public/vaddi-calculator.html',
  'public/gunta-to-gajam.html',
  'public/acre-to-gunta.html',
  'public/paddy-calculator.html',
  'public/mirchi-kaata.html',
  'public/meter-vaddi.html',
  'public/fertilizer-calculator.html',
  'public/gold-calculator.html',
  'public/land-partition.html',
  'public/_headers',
  'public/css/tokens.css',
  'public/style.css',
  'public/app.js',
  'public/sw.js',
  'public/manifest.json',
  'public/robots.txt',
  'public/sitemap.xml',
  'public/js/rates.config.js',
  'public/js/calculator-registry.js',
  'public/js/icons.js',
  'public/icons/logo-sm.png',
  'public/js/core.js',
  'public/js/exports.js',
  'public/js/agri-tools.js',
  'public/js/price-compare.js',
  'public/js/live-agri.js',
  'public/js/farm-manager.js',
  'public/js/disease-schemes.js',
  'public/js/admin-panel.js',
  'public/js/bullion.js',
  'public/js/platform.js',
  'public/js/calc-shell.js',
  'public/js/telemetry.js',
  'public/js/seo-widget.js',
  'functions/api/rates.ts',
  'functions/api/weather.ts',
  'functions/api/mandi.ts',
  'functions/api/disease-guide.ts',
  'functions/api/feedback.ts',
  'functions/api/farm.ts',
  'functions/api/admin/[[path]].ts',
  'functions/api/bullion/latest.ts',
  'functions/api/bullion/history.ts',
  'netlify/database/migrations/20261125160000_init_agrocalc.sql',
  'netlify/database/migrations/20261125170000_bullion_rates.sql',
  'netlify/functions/rates.mts',
  'netlify/functions/bullion.mts',
  'netlify/functions/bullion-sync.mts',
  'netlify/functions/bullion-admin.mts',
  'netlify/functions/weather.mts',
  'netlify/functions/mandi.mts',
  'netlify/functions/disease-guide.mts',
  'netlify/functions/farm.mts',
  'netlify/functions/feedback.mts',
  'netlify/functions/admin.mts'
];

const missing = required.filter((rel) => !fs.existsSync(path.join(root, rel)));
if (missing.length) {
  console.error('Missing required files:', missing);
  process.exit(1);
}
console.log(`✓ Verified all ${required.length} AgroCalc 2.0 build & deploy artifacts exist.`);
