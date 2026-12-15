const fs = require('node:fs');
const path = require('node:path');
const catalog = require('./calculator-catalog.json');
const modeGroups = require('../public/js/calculator-modes.js');
const { CATEGORIES, getToolCategory } = require('../public/js/calc-shell.js');

const output = path.resolve(__dirname, '..', 'public');
const origin = 'https://agrocalcc.pages.dev';
const check = process.argv.includes('--check');
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

const navigation = '<nav aria-label="Site"><a href="/"><img src="/icons/logo.png" width="36" height="36" alt="">AgroCalc</a><a href="/calculators/">Calculators</a><a href="/gold-silver-rates">Gold and silver</a></nav>';
const policies = '<nav aria-label="Site information"><a href="/about/">About</a><a href="/privacy/">Privacy</a><a href="/terms/">Terms</a><a href="/contact/">Contact</a></nav>';
const urls = ['/', '/gold-silver-rates'];

function save(relative, content) {
  const file = path.join(output, relative);
  if (check) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== content) {
      throw new Error(`${relative} needs regeneration. Run node scripts/generate-public-pages.js.`);
    }
    return;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

function page(route, title, description, content) {
  urls.push(route);
  const canonical = escape(origin + route);
  save(route.slice(1) + 'index.html', `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${escape(title)} | AgroCalc</title>
  <meta name="description" content="${escape(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="website">
  <meta property="og:title" content="${escape(title)} | AgroCalc">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${origin}/screenshots/screenshot-wide.png">
  <link rel="icon" href="/icons/favicon.png">
  <link rel="stylesheet" href="/css/workspace.css?v=58">
  <link rel="stylesheet" href="/css/studio.css?v=3">
${route === '/calculators/' ? '  <link rel="stylesheet" href="/css/directory.css?v=1"><script defer src="/js/directory.js?v=1"></script>\n' : ''}</head>
<body class="agro-workspace studio-public">
  <a class="workspace-action agro-skip-link" href="#main">Skip to content</a>
  <div class="public-page">
    <header>${navigation.replace(`href="${route}"`, `href="${route}" aria-current="page"`)}</header>
    <main id="main" tabindex="-1">${content}</main>
    <footer>${policies.replace(`href="${route}"`, `href="${route}" aria-current="page"`)}</footer>
  </div>
</body>
</html>
`);
}

const information = {
  about: {
    title: 'About AgroCalc',
    description: 'Free English and Telugu calculators for farming, finance and everyday use.',
    content: `<p>AgroCalc brings together farming, land, finance and household calculators with support for English and Telugu. You can use basic calculators without an account or payment.</p>
    <p>Farm records and calculation history are stored on your device during ordinary local use. The app also provides market and weather views when their data sources are available.</p>
    <p><a href="/calculators/">Browse the calculator directory</a></p>`
  },
  privacy: {
    title: 'Privacy policy',
    description: 'How AgroCalc handles local records, external data requests and information you choose to share.',
    content: `<h2>Data on your device</h2><p>AgroCalc uses browser storage for history, favorites, preferences, farm records and cached data. Other people using the same browser profile may be able to see these records. Export files are stored wherever you save them.</p>
    <h2>Online features</h2><p>Requests for exchange rates, weather and market information may contact external data providers. When the weather service is configured, AgroCalc sends the place you enter, or coordinates you choose to share through the GPS button, to WeatherAPI.com. Voice recognition, where supported, uses your browser’s speech service. Optional crop image analysis can send the image and details you provide for processing. Submitting feedback or opting into a supported farm sync sends the information you supply to the service handling that feature.</p>
    <h2>Your choices</h2><p>You can use calculators without location or microphone permission. Use the available history and record controls or clear site data in your browser to remove local records. Clearing site data also removes locally saved preferences and cached offline files. If you shared or exported a record, manage those copies where you saved or sent them.</p>
    <h2>Advertising</h2><p>Advertising is currently disabled. This policy will be updated before any advertising service is enabled.</p><p><a href="/contact/">Contact AgroCalc about privacy</a></p>`
  },
  terms: {
    title: 'Terms of use',
    description: 'Understand the assumptions and limitations of AgroCalc estimates.',
    content: `<p>AgroCalc provides calculators and reference information for planning and education. Check entered values, units, dates and assumptions before relying on a result.</p>
    <h2>Financial estimates</h2><p>Check fees, effective rates, eligibility and repayment schedules with the lender or relevant authority before making a financial decision. Market prices and exchange rates may be delayed.</p>
    <h2>Agricultural estimates</h2><p>Use local soil tests, product labels and current advice from an agricultural extension officer when choosing products, quantities or treatments. Use published procurement rules when estimating sale proceeds or subsidies.</p>
    <h2>Records and availability</h2><p>Keep a copy of records you need to retain. Browser storage can be cleared, and data feeds may be interrupted or superseded.</p>`
  },
  contact: {
    title: 'Contact AgroCalc',
    description: 'Report a calculator issue or request an improvement.',
    content: `<p>For an incorrect calculation, include the calculator name, units, expected result and output shown. Share only the information needed to reproduce the issue. Use fictional figures in place of private records.</p>
    <p><a class="workspace-action" href="/?view=feedback">Open the feedback form</a></p>
    <p><a href="https://github.com/abhinayreddy27/agrocalc/issues">Open the public GitHub issue tracker</a></p>`
  }
};
for (const [slug, { title, description, content }] of Object.entries(information)) {
  page(`/${slug}/`, title, description, `<article><h1>${title}</h1>${content}</article>`);
}

const addedExamples = require('./calculator-examples.json');
const examples = {
  dharani: '<h2>Worked example</h2><p>Enter 1 acre. The converter shows 40 guntas and 4,840 square yards using the Telangana units. Select the unit of the value you enter.</p>',
  vaddi: '<h2>Worked example</h2><p>₹50,000 at ₹2 per ₹100 each month for 8 months gives ₹8,000 in simple interest. The total is ₹58,000 before repayments or fees.</p>',
  loan: '<h2>How the estimate works</h2><p>For principal P, monthly rate r and n payments, the reducing-balance payment is P × r ÷ (1 − (1 + r)<sup>−n</sup>). At 0% interest and with zero extra prepayment, a ₹120,000 loan over 12 months costs ₹10,000 per month.</p>',
  'car-loan': '<h2>Worked example</h2><p>An on-road price of ₹600,000 less a ₹120,000 down payment leaves ₹480,000 to finance. At 0% interest over five years, divide by 60 months to get ₹8,000 per month.</p>',
  gst: '<h2>Worked example</h2><p>With a rate entered as 18%, adding tax to ₹10,000 gives ₹11,800. To reverse the same example, divide ₹11,800 by 1.18 to recover ₹10,000. Confirm the applicable rate for the supply separately.</p>',
  temp: '<h2>Worked example</h2><p>Multiply Celsius by 9/5 and add 32 to convert to Fahrenheit. Entering 25°C gives 77°F.</p>',
  weight: '<h2>Worked example</h2><p>Multiply kilograms by 1,000 to get grams. Entering 2.5 kg gives 2,500 g.</p>',
  volume: '<h2>Worked example</h2><p>Multiply liters by 1,000 to get milliliters. Entering 1.25 L gives 1,250 mL.</p>',
  'fuel-economy': '<h2>Worked example</h2><p>Mileage in km/L is distance in kilometers divided by fuel consumed in liters. Traveling 360 km on 30 L gives 12 km/L.</p>',
  speed: '<h2>Worked example</h2><p>Multiply meters per second by 3.6 to get kilometers per hour. At 12.5 m/s you cover 45 km in one hour at a steady speed.</p>',
  storage: '<h2>Worked example</h2><p>Decimal storage uses 1,000 MB per GB, so 1,500 MB is 1.5 GB. Binary storage uses 1,024 MiB per GiB, so 1,536 MiB is 1.5 GiB.</p>',
  stats: '<h2>Worked example</h2><p>For −3.5, 0, 2.5 and 5, the sum is 4. Divide by four for a mean of 1. Average the two middle numbers, 0 and 2.5, for a median of 1.25.</p>',
  house: '<h2>Worked example</h2><p>Multiply 1,200.5 square feet by an estimated ₹2,000 per square foot to get ₹24,01,000. Materials and labor rates vary by design and location.</p>',
  'cold-storage': '<h2>Worked example</h2><p>Ten 50 kg bags weigh five quintals. Storage alone at ₹40 per quintal per month costs ₹1,200 over six months. Add handling and any outstanding loan settlement separately.</p>',
  'crop-calendar': '<h2>Worked example</h2><p>Adding a 130-day growing period to 29 February 2024 gives an estimated harvest on 8 July 2024. The actual duration depends on your variety and conditions.</p>',
  'stepup-sip': '<h2>Worked example</h2><p>At 0% assumed return, twelve deposits of ₹1,000 followed by twelve deposits of ₹1,100 total ₹25,200. The second-year contribution is 10% higher.</p>',
  swp: '<h2>Worked example</h2><p>From an initial ₹10,000, withdraw ₹500 each month for twelve months. With no growth, the remaining balance is ₹4,000.</p>',
  restaurant: '<h2>Worked example</h2><p>Adding a 5% tip to ₹999.50 and dividing the total by three gives ₹349.83 per person after rounding to two decimal places.</p>',
  'income-tax': '<h2>Worked example for AY 2026–27</h2><p>A resident salaried individual under 60 with ₹12,85,000 of ordinary salary income and the ₹75,000 new-regime standard deduction has taxable income of ₹12,10,000. Marginal relief caps income tax before cess at ₹10,000. Adding 4% cess gives ₹10,400. <a href="https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/file-itr-2-online">Income Tax Department reference</a></p>',
  'agri-loan': '<h2>Rate reference</h2><p>The Modified Interest Subvention Scheme describes 7% concessional interest and a 3 percentage-point incentive for eligible prompt repayment. Confirm current eligibility, loan limit and effective dates with your bank. <a href="https://www.pib.gov.in/PressReleasePage.aspx?PRID=2246855&amp;lang=2&amp;reg=3">Press Information Bureau scheme summary</a></p>'
};
const publicTitles = {
  'agri-loan': { title: 'Kisan Credit Card crop loan estimator', description: 'Estimate crop loan interest and review the prompt repayment assumptions.' },
  'gold-loan': { title: 'Gold loan estimator', description: 'Estimate a loan amount using gold value and a loan-to-value percentage.' }
};
const directoryEntries = [];
const seenTitles = new Set();
const seenDescriptions = new Set();
const relatedGroups = [...modeGroups, ['bmi', 'calorie'], ['grocery', 'multi-buy', 'price-compare', 'group-split', 'restaurant'], ['livestock', 'cattle-feed', 'dairy'], ['borewell', 'rainwater', 'water', 'water-bill']];
for (const [id, { en, te }] of Object.entries(catalog)) {
  if (!/^tool-[a-z0-9-]+$/.test(id) || !en?.title || !te?.title || !en.description || !te.description) throw new Error(`Invalid catalog entry ${id}`);
  const slug = id.slice(5);
  const route = `/calculators/${slug}/`;
  const { title, description } = publicTitles[slug] || en;
  if (seenTitles.has(title) || seenDescriptions.has(description)) throw new Error(`Duplicate public metadata for ${id}`);
  seenTitles.add(title);
  seenDescriptions.add(description);
  if (!examples[slug] && !addedExamples[slug]) throw new Error(`Missing calculator example for ${id}`);
  const teluguDescription = publicTitles[slug] ? '' : te.description;
  const related = (relatedGroups.find((group) => group.includes(slug)) || [])
    .filter((item) => item !== slug && catalog['tool-' + item]).slice(0, 5);
  directoryEntries.push({ route, title, description, te, category: getToolCategory(id) });
  page(route, title, description || title, `<article>
    <h1>${escape(title)}</h1>
    <p>${escape(description)}</p>
    <section lang="te"><h2>${escape(publicTitles[slug] ? (slug === 'agri-loan' ? 'కిసాన్ క్రెడిట్ కార్డు పంట రుణం' : 'బంగారు రుణం') : te.title)}</h2>${teluguDescription ? `<p>${escape(teluguDescription)}</p>` : ''}</section>
    <p><a class="workspace-action" href="/#/${slug}">Open calculator</a></p>
    ${examples[slug] || (addedExamples[slug] ? `<h2>Worked example</h2><p>${escape(addedExamples[slug])}</p>` : '')}
    ${slug === 'agri-loan' ? '<h2>Worked example</h2><p>Two acres at an illustrative ₹45,000 per acre gives a ₹90,000 loan. At 4% for one year, conditional on the prompt-repayment incentive, simple interest would be ₹3,600.</p>' : ''}
    ${related.length ? `<h2>Related calculators</h2><ul>${related.map((item) => `<li><a href="/calculators/${item}/">${escape(publicTitles[item]?.title || catalog['tool-' + item].en.title)}</a></li>`).join('')}</ul>` : ''}
  </article>`);
}

directoryEntries.sort((a, b) => a.title.localeCompare(b.title, 'en'));
page('/calculators/', 'Calculator directory', 'Browse AgroCalc’s farming, land, business, science and household calculators in English and Telugu.', `<article class="directory-hero"><h1>Calculator directory</h1><p>Browse ${directoryEntries.length} calculators for farming, land, money and everyday use.</p>
    <div id="directory-search-panel" hidden><label for="directory-search">Search calculators in English or Telugu</label><input id="directory-search" type="search" autocomplete="off"><p id="directory-status" role="status"></p></div></article>
    <nav class="directory-categories" aria-label="Calculator categories">${CATEGORIES.map(({ id, en }) => `<a data-directory-category-link href="#directory-${id}">${escape(en)}</a>`).join('')}</nav>
    ${CATEGORIES.map(({ id, en }) => `<section class="directory-section" id="directory-${id}" aria-labelledby="directory-heading-${id}"><h2 id="directory-heading-${id}">${escape(en)}</h2>
      <ul class="directory-grid">${directoryEntries.filter(entry => entry.category === id).map(({ route, title, description, te }) => `<li data-directory-card data-directory-te="${escape(te.title + ' ' + te.description)}"><a href="${route}">${escape(title)}</a><p>${escape(description)}</p></li>`).join('\n')}</ul></section>`).join('\n')}`);

const sitemapPaths = urls.toSorted((a, b) => a.localeCompare(b, 'en'));
save('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapPaths.map((route) => `  <url><loc>${origin + route}</loc></url>`).join('\n')}
</urlset>
`);
