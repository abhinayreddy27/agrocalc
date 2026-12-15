const fs = require('fs');
const path = require('path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const required = [
  'netlify.toml',
  'package.json',
  '.env.example',
  'public/index.html',
  'public/gold-silver-rates.html',
  'public/css/tokens.css',
  'public/css/studio.css',
  'public/style.css',
  'public/app.js',
  'public/sw.js',
  'public/manifest.json',
  'public/robots.txt',
  'public/sitemap.xml',
  'public/js/rates.config.js',
  'public/js/icons.js',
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
execFileSync(process.execPath, [path.join(__dirname, 'generate-public-pages.js'), '--check'], { stdio: 'inherit' });
console.log('✓ Static calculator pages and sitemap match the catalog.');
