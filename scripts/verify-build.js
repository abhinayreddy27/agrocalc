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
  'public/loan-emi-calculator.html',
  'public/paddy-yield-calculator.html',
  'public/mandi-prices.html',
  'public/village-weather.html',
  'public/te/vaddi-calculator.html',
  'public/_headers',
  'public/css/tokens.css',
  'public/style.css',
  'public/app.js',
  'public/sw.js',
  'public/manifest.json',
  'public/robots.txt',
  'public/sitemap.xml',
  'public/calculators.html',
  'public/calculators/agriculture.html',
  'public/about.html',
  'public/privacy-policy.html',
  'public/data-sources.html',
  'public/news.html',
  'public/news/rss.xml',
  'public/js/rates.config.js',
  'public/js/market-store.js',
  'public/js/features-v4.js',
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
  'public/js/seo-routes.js',
  'scripts/seo-registry.js',
  'scripts/generate-seo-pages.js',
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
const { runAudit } = require('./seo-audit');
const seoRes = runAudit();
if (!seoRes.ok) {
  console.error('Build SEO Audit failed:', seoRes.errors.slice(0, 15));
  process.exit(1);
}
console.log(`✓ Build SEO Audit passed (${seoRes.stats.totalSitemapUrls} canonical URLs, 0 orphans, 0 broken links).`);
