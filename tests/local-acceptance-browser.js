'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { randomBytes } = require('node:crypto');
const catalog = require('../scripts/calculator-catalog.json');
const { startLocal } = require('../scripts/local-server');
const { chromium } = require(temporaryPackage('playwright'));
const axe = require(temporaryPackage('axe-core')).source;
const shots = process.env.AGRO_ACCEPTANCE_SHOTS;
const version = 'agrocalc-v98';
const id = 'agrocalc-compact-local';

function temporaryPackage(name) {
  return process.env.PATH.split(path.delimiter).map(directory => path.resolve(directory, '..', name))
    .find(directory => fs.existsSync(path.join(directory, 'package.json'))) || name;
}

function calculatorFixtures() {
  const report = fs.readFileSync(path.resolve(__dirname, '../CALCULATION_VALIDATION.md'), 'utf8');
  const fixtures = {};
  for (const section of report.split(/^### /m)) {
    const key = section.split(/\r?\n/)[0];
    if (!catalog[key]) continue;
    for (const match of section.matchAll(/^- \x60(\{.*\})\x60 → expected (.*), observed .*$/gm)) {
      if (!/[0-9౦-౯]/.test(match[2])) continue;
      const data = JSON.parse(match[1]);
      if (!data.language || data.language === 'en') {
        fixtures[key] = data;
        break;
      }
    }
  }
  return fixtures;
}

async function checkVisibleResults(page, origin, language = 'en') {
  const fixtures = calculatorFixtures();
  fixtures['tool-water'] = { inputs: { 'vl-tank-shape': 'rect', 'tank-l': 2, 'tank-w': 2, 'tank-h': 3 }, output: '#vl-tank-out .res-hero-main' };
  fixtures['tool-currency'] = { inputs: { 'cr-v': 2, 'cr-custom': 60 }, output: 'cr-res' };
  const failures = [];
  const root = page.locator('#tool-view-content');
  for (const key of Object.keys(catalog)) {
    await page.goto(origin + '/#/' + key.slice(5));
    await page.waitForFunction(tool => window.STATE?.currentTool === tool, key);
    await root.waitFor({ state: 'visible' });
    const result = await page.evaluate(({ key, fixture }) => {
      const content = document.getElementById('tool-view-content');
      if (key === 'tool-calc') {
        for (const key of ['[data-val="7"]', '[data-action="multiply"]', '[data-val="8"]', '[data-action="equals"]']) content.querySelector(key).click();
        return document.getElementById('calc-result').innerText === '56' ? '56' : '';
      }
      for (const [field, value] of Object.entries(fixture?.inputs || fixture || {})) {
        const element = document.getElementById(field) || document.getElementById('ex-' + field);
        if (!element) continue;
        element.value = value;
        element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
      }
      const button = content.querySelector('.btn-calc-large, .btn-calc-primary');
      if (fixture?.run) {
        for (const step of [].concat(fixture.run)) document.getElementById(step)?.click();
      } else button?.click();
      const selected = '.output-hero-val, .res-hero-val, .res-hero-main, .res-main-value, .breakdown-val, .calc-result-value, .result-value, #pc-result-box, #wrd-result-area .res-hero-sub, [id$="-output"]';
      const specified = fixture?.output ? document.getElementById(fixture.output) || content.querySelector(fixture.output.startsWith('#') ? fixture.output : '#missing-fixture-result') : null;
      if (key === 'tool-water') return specified?.innerText.includes('340') ? specified.innerText : '';
      if (key === 'tool-words') return content.querySelector('#wrd-result-area .res-hero-sub')?.innerText.match(/[0-9౦-౯]/)?.[0] || '';
      return [specified, ...content.querySelectorAll(selected)].filter(Boolean).find(element =>
        element.getClientRects().length && getComputedStyle(element).visibility === 'visible' &&
        /[0-9౦-౯]/.test(element.innerText) && !/NaN|Infinity|undefined/.test(element.innerText))?.innerText.trim();
    }, { key, fixture: fixtures[key] });
    if (!result) {
      failures.push(key);
      console.log('No visible result for ' + key + ': ' + (await root.innerText()).slice(-360).replace(/\s+/g, ' '));
    }
  }
  console.log('Visible calculator results [' + language + ']: ' + (107 - failures.length) + '/107' + (failures.length ? ' | ' + failures.join(', ') : ''));
  return failures;
}

async function captureScreens(page, origin, password) {
  if (!shots) return;
  fs.mkdirSync(shots, { recursive: true });
  const take = async (name, route, ready, action) => {
    await page.goto(origin + route);
    if (ready) await page.locator(ready).first().waitFor();
    if (action) await action();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 86, animations: 'disabled', fullPage: name === 'my-farm' });
  };
  const homepageMetrics = () => page.evaluate(() => {
    const input = document.querySelector('#signature-home-search input');
    const style = getComputedStyle(input);
    const context = document.createElement('canvas').getContext('2d');
    context.font = [style.fontStyle, style.fontWeight, style.fontSize, style.fontFamily].join(' ');
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      placeholderWidth: Math.ceil(context.measureText(input.placeholder).width),
      available: Math.floor(input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)),
      hero: Math.round(document.querySelector('.signature-hero').getBoundingClientRect().height)
    };
  });
  const setTheme = async theme => {
    await page.locator('#btn-settings-open').click();
    await page.locator('[data-theme-choice="' + theme + '"]').click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
  };
  for (const [name, width, height] of [['desktop',1440,900],['mobile',390,844],['tablet',768,1024]]) {
    await page.setViewportSize({ width, height });
    await take(name + '-homepage', '/', '#workspace-title', async () => {
      const dimensions = await homepageMetrics();
      assert.equal(dimensions.overflow, false, name + ' homepage overflow');
      assert.ok(dimensions.placeholderWidth <= dimensions.available, name + ' search placeholder clips');
      assert.equal(await page.locator('.signature-header-name').innerText(), 'AgroCalc');
      assert.match(await page.locator('.signature-count').innerText(), /107/);
      assert.equal(await page.locator('#quick-tiles-section [data-open-tool]').count(), 6);
      console.log(name + ' homepage: ' + dimensions.hero + ' px hero; search placeholder ' + dimensions.placeholderWidth + '/' + dimensions.available + ' px');
      if (name === 'desktop') assert.ok(dimensions.hero <= 410, 'Desktop hero should leave room for calculator shortcuts');
      if (name === 'mobile') assert.ok(dimensions.hero <= 470, 'Mobile hero should leave room for calculator shortcuts');
    });
  }
  await page.setViewportSize({ width: 1440, height: 1100 });
  await take('calculator-directory', '/calculators/', '.directory-grid a');
  await take('scientific-calculator', '/#/calc', '#calc-result', async () => {
    const keypad = page.locator('#tool-view-content');
    assert.equal(await keypad.locator('.calc-mode-segmented').count(), 1);
    await keypad.locator('[data-calc-mode="sci"]').click();
    await page.keyboard.type('7*8');
    await page.keyboard.press('Enter');
    assert.equal(await keypad.locator('#calc-result').innerText(), '56');
    assert.equal(await keypad.locator('#calc-expression').innerText(), '7 × 8');
    assert.equal(await page.locator('.app-sidebar [data-open="tool-calc"]').getAttribute('aria-current'), 'page');
    assert.deepEqual(await keypad.locator('[data-gst-rate] option').evaluateAll(options => options.map(option => option.value)), ['0', '3', '5', '12', '18', '28']);
    assert.ok(await keypad.locator('.signature-conversions').isVisible());
    assert.match(await keypad.locator('[data-calc-recent]').innerText(), /56/);
    await keypad.locator('[data-memory="add"]').click();
    assert.match(await keypad.locator('[data-memory-status]').innerText(), /56/);
    await keypad.locator('[data-action="clear"]').click();
    await keypad.locator('[data-memory="recall"]').click();
    await keypad.locator('[data-action="equals"]').click();
    assert.equal(await keypad.locator('#calc-result').innerText(), '56');
  });
  await take('village-vaddi', '/#/vaddi', '#v-output .res-hero-main');
  await take('land-partition', '/#/land-partition', '#lp-acres', async () => {
    await page.locator('.tool-breadcrumb-bar').waitFor();
    await page.evaluate(() => {
      for (const [id, value] of Object.entries({ 'lp-acres': '1', 'lp-guntas': '10', 'lp-shares': '4' })) {
        document.getElementById(id).value = value;
      }
      document.getElementById('btn-run-lp').click();
    });
    assert.equal(await page.locator('#lp-share-hero').innerText(), '1,512.50 sq yd');
    assert.equal(await page.locator('#lp-share-gajam').innerText(), '1,512.50 sq yd (13,612.50 sq ft)');
    for (const [button, readAs] of [['[data-export-excel]', 'utf8'], ['[data-export-pdf]', 'latin1']]) {
      const download = page.waitForEvent('download');
      await page.locator(button).click();
      assert.match(fs.readFileSync(await (await download).path(), readAs), /1,512\.50 sq yd/);
    }
    const share = await page.evaluate(() => {
      let url;
      const open = window.open;
      window.open = value => { url = value; };
      try { document.getElementById('lp-share').click(); } finally { window.open = open; }
      return new URL(url).searchParams.get('text');
    });
    assert.match(share, /1,512\.50 sq yd \(13,612\.50 sq ft\)/);
    console.log('Land Partition precision matches screen, PDF, Excel and WhatsApp share payload');
  });
  await take('emi-results', '/#/loan', '#ln-emi');
  await take('paddy-results', '/#/paddy', '#pd-net');
  await take('my-farm', '/?view=farm-manager', '.farm-workspace', async () => {
    assert.equal(await page.locator('.kpi-grid-4 .kpi-tile').count(), 5);
    assert.equal(await page.locator('[data-fm-tab="overview"]').getAttribute('aria-pressed'), 'true');
    assert.match(await page.locator('.kpi-tile').last().innerText(), /0 \(0\.0 ac\)/);
    await page.locator('#tx-title').fill('Example produce sale');
    await page.locator('#tx-amount').fill('1250.50');
    await page.locator('#tx-kind').selectOption('income');
    await page.locator('#btn-tx-add').click();
    await page.getByText('Example produce sale').waitFor();
    await page.locator('#fm-ledger-search').fill('nothing-matching');
    assert.equal(await page.locator('[data-ledger-entry]:visible').count(), 0);
    await page.locator('#fm-ledger-search').fill('');
    assert.equal(await page.locator('[data-ledger-entry]:visible').count(), 1);
  });
  await take('debt-tracker', '/?view=farm-manager', '[data-fm-tab="debts"]', async () => {
    await page.locator('[data-fm-tab="debts"]').click();
    await page.locator('.farm-debt-form').first().waitFor();
    await page.locator('#farm-debt-form [name="title"]').fill('Example farm loan');
    await page.locator('#farm-debt-form [name="principal"]').fill('10000');
    await page.locator('#farm-debt-form button').click();
    await page.getByText('Example farm loan').waitFor();
  });
  await take('settings', '/', '#btn-settings-open', () => page.locator('#btn-settings-open').click());
  await take('staff-dashboard', '/?view=admin', '#adm-pass', async () => {
    await page.locator('#adm-pass').fill(password);
    await page.locator('#btn-adm-login').click();
    await page.locator('#btn-adm-logout').waitFor();
    await page.locator('[data-adm-tab="health"]').click();
    await page.getByText('Signed in', { exact: true }).waitFor();
    await page.locator('#btn-local-weather-setting').click();
    await page.getByRole('button', { name: 'Allow local weather requests' }).waitFor();
  });
  await take('conversion-center', '/#/converter', '#uc-res', async () => {
    await page.locator('#uc-c').selectOption('energy');
    await page.locator('#uc-f').selectOption('kWh');
    await page.locator('#uc-t').selectOption('kJ');
    await page.locator('#uc-v').fill('2');
    assert.equal(await page.locator('#uc-res').innerText(), '7200 kJ');
  });
  await take('telugu-homepage', '/', '#workspace-title', async () => {
    await page.locator('#lang-toggle-btn').click();
    await page.waitForFunction(() => document.documentElement.lang === 'te');
    assert.ok((await page.locator('.calculator-first-home').boundingBox()).height <= 160);
    await page.setViewportSize({ width: 390, height: 844 });
    assert.ok((await page.locator('.calculator-first-home').boundingBox()).height <= 185);
    assert.equal(await page.locator('.studio-field-photo').count(), 0);
    const dimensions = await homepageMetrics();
    assert.equal(dimensions.overflow, false);
    assert.ok(dimensions.placeholderWidth <= dimensions.available, 'Telugu search placeholder clips');
  });
  await page.locator('#lang-toggle-btn').click();
  for (const theme of ['dark', 'amoled', 'sunlight']) {
    await take(theme + '-mode', '/', '#workspace-title', async () => {
      await setTheme(theme);
      const mobile = await homepageMetrics();
      assert.equal(mobile.overflow, false, theme + ' mobile overflow');
      assert.ok(mobile.placeholderWidth <= mobile.available, theme + ' mobile search placeholder clips');
      await page.setViewportSize({ width: 1440, height: 1100 });
      assert.equal((await homepageMetrics()).overflow, false, theme + ' desktop overflow');
    });
    await page.setViewportSize({ width: 390, height: 844 });
  }
  await setTheme('light');
  await page.setViewportSize({ width: 1440, height: 1100 });
  await take('weather-unavailable', '/?view=weather', '#wx-village-input', async () => {
    await page.locator('#wx-village-input').fill('Suryapet');
    const response = page.waitForResponse(item => item.url().includes('/api/weather'));
    await page.locator('#btn-wx-search').click();
    assert.equal((await response).status(), 503);
    await page.waitForFunction(() => /unavailable|not configured/i.test(document.getElementById('wx-results-area').textContent));
  });
  await take('mandi', '/?view=mandi', '#btn-md-fetch', async () => {
    await page.locator('#btn-md-fetch').click();
    await page.getByText('Kharif MSP reference table').waitFor();
  });
  await take('crop-guidance', '/?view=crop-disease', '#platform-view-content h2');
  await take('scheme-information', '/?view=schemes', '#platform-view-content h2');
  await take('farmers-news', '/?view=news', '#view-farmers-news h2');
  await take('bullion-rates', '/gold-silver-rates.html', 'main');
  await take('search-results', '/', '#tool-search', async () => {
    await page.locator('#tool-search').fill('Paddy');
    await page.locator('#search-autocomplete').waitFor();
  });
}

async function checkWaitingUpdate(browser) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'agrocalc-acceptance-'));
  const assets = path.join(temporary, 'dist');
  fs.cpSync(path.resolve(__dirname, '../dist'), assets, { recursive: true });
  const worker = path.join(assets, 'sw.js');
  const current = fs.readFileSync(worker, 'utf8');
  fs.writeFileSync(worker, current.replace(version, 'agrocalc-v97'));
  const app = await startLocal({ port: 0, filename: ':memory:', assets, env: {} });
  const returning = await browser.newContext();
  try {
    const page = await returning.newPage();
    await page.goto(app.origin);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await page.locator('#sw-update-banner').isVisible(), false);
    await page.evaluate(() => {
      localStorage.setItem('omni_lang', 'te');
      localStorage.setItem('omni_theme', 'amoled');
      localStorage.setItem('agrocalc_theme_mode', 'amoled');
      localStorage.setItem('agrocalc_recent_tools', '["tool-loan"]');
    });
    fs.writeFileSync(worker, current);
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await page.locator('#sw-update-banner').waitFor();
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).waiting?.state), 'installed');
    await page.locator('#btn-sw-dismiss').click();
    assert.equal(await page.locator('#sw-update-banner').isVisible(), false);
    await page.reload();
    await page.locator('#sw-update-banner').waitFor();
    await page.locator('#btn-sw-reload').click();
    await page.waitForFunction(async version => (await caches.keys()).includes(version) && !(await caches.keys()).includes('agrocalc-v97'), version);
    await page.locator('#sw-update-banner').waitFor({ state: 'hidden' });
    assert.equal(await page.evaluate(() => localStorage.getItem('omni_lang')), 'te');
    assert.match(await page.evaluate(() => localStorage.getItem('agrocalc_recent_tools')), /tool-loan/);
    await returning.setOffline(true);
    await page.goto(app.origin + '/#/loan');
    assert.match(await page.locator('#ln-emi').innerText(), /[0-9౦-౯]/);
    console.log('Returning profile: genuine waiting update, dismissal, activation, old cache cleanup, language and history preservation, offline EMI passed');
  } finally {
    await returning.close();
    await app.close();
    fs.rmSync(temporary, { recursive: true, force: true });
  }
}

(async () => {
  const password = randomBytes(30).toString('hex');
  const app = await startLocal({ port: Number(process.env.AGRO_ACCEPTANCE_PORT || 4222), filename: ':memory:',
    env: { AGRO_LOCAL_ADMIN_PASSWORD: password } });
  const browser = await chromium.launch({
    args: ['--host-resolver-rules=MAP fonts.googleapis.com ~NOTFOUND, MAP fonts.gstatic.com ~NOTFOUND']
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  let fxCalls = 0;
  await context.route('https://open.er-api.com/v6/latest/USD', async route => {
    fxCalls++;
    const now = Math.floor(Date.now() / 1000);
    await route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, json: { rates: { USD: 1, INR: 84, SGD: 1.4 }, time_last_update_unix: now - 600,
      time_next_update_unix: now + 3600 } });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(7500);
  page.on('dialog', dialog => dialog.dismiss());
  try {
    await page.goto(app.origin);
    assert.equal(await page.locator('meta[name="agrocalc-build"]').getAttribute('content'), id);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await page.locator('#sw-update-banner').isVisible(), false);
    console.log('Clean browser: ' + id + ' at ' + app.origin + ' with ' + version);
    await page.waitForFunction(() => JSON.parse(localStorage.getItem('omni_live_rates') || '{}').forexRates?.INR === 84);
    const fxLabel = await page.locator('#cm-usd-time').innerText();
    assert.match(fxLabel, /Next check \d{2}:\d{2}:\d{2}/);
    await page.waitForFunction((label) => document.getElementById('cm-usd-time').textContent !== label, fxLabel);
    assert.equal(fxCalls, 1, 'The countdown should run without another provider request');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.bottom-nav [data-nav="tools"]').click();
    await page.locator('#directory-title').waitFor();
    assert.equal(await page.locator('.signature-hero').isVisible(), false);
    assert.equal(await page.locator('#category-tools-view .dir-result-count').innerText(), '107 calculators');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0);
    const directoryInput = page.locator('#dir-search-input');
    await page.keyboard.press('/');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'dir-search-input');
    await directoryInput.fill('వడ్డీ vaddi');
    await page.locator('#category-tools-view [data-open="tool-vaddi"]').waitFor();
    await directoryInput.fill('no-such-tool-123');
    await page.getByText('No matching calculators found.').waitFor();
    await page.locator('#btn-reset-dir-filters').click();
    assert.equal(await directoryInput.inputValue(), '');
    await page.locator('#category-tools-view [data-cat-chip="land"]').click();
    assert.equal(await page.evaluate(() => document.activeElement.dataset.catChip), 'land');
    await page.locator('#category-tools-view [data-open="tool-land-partition"]').click();
    await page.waitForURL('**/#/land-partition');
    await page.keyboard.press('Escape');
    await page.locator('#directory-title').waitFor();
    assert.equal(await page.locator('#category-tools-view [data-cat-chip="land"]').getAttribute('aria-pressed'), 'true');
    await page.locator('.bottom-nav [data-nav="home"]').click();
    await page.locator('.signature-hero').waitFor();
    assert.equal(await page.locator('#directory-title').isVisible(), false);
    await page.setViewportSize({ width: 1440, height: 900 });
    console.log('Mobile directory, mixed-language search, filter reset, keyboard focus and back navigation passed');
    await page.goto(app.origin + '/?tool=vaddi');
    await page.locator('#v-start').fill('');
    assert.equal(await page.locator('#v-output .res-hero-main').count(), 0);
    await page.getByText('Enter both the start and settlement dates.').waitFor();
    await page.locator('#v-mode').selectOption('direct');
    assert.equal(await page.locator('#v-add-repay').isDisabled(), true);
    await page.locator('#v-m-direct').fill('-1');
    await page.locator('#v-m-direct').press('Tab');
    assert.match(await page.locator('#v-output').innerText(), /Months and days must be zero or greater/);
    await page.goto(app.origin + '/gold-silver-rates.html');
    await page.getByRole('link', { name: 'Enter a local quote' }).waitFor();
    await page.locator('#jc-rate').fill('50000');
    assert.match(await page.locator('#jc-output').innerText(), /55,105/);
    await page.locator('#lang-toggle-btn').click();
    await page.getByText('మీరు నమోదు చేసిన ధర', { exact: true }).waitFor();
    assert.equal(await page.locator('#jc-rate').inputValue(), '50000');
    await page.locator('#lang-toggle-btn').click();
    await page.goto(app.origin + '/#/currency');
    await page.locator('#cr-v').fill('2');
    await page.locator('#btn-run-cr').click();
    assert.match(await page.locator('#cr-res').innerText(), /120\.00/);
    await page.reload();
    await page.locator('#cr-res').waitFor();
    assert.equal(fxCalls, 1, 'FX cache should avoid refetching the dataset before the provider update');
    await page.getByText('Currency search and shortcuts', { exact: true }).click();
    await page.locator('#cr-search').fill('Japan');
    await page.locator('.currency-more .preset-pill').filter({ hasText: 'USD' }).click();
    assert.equal(await page.locator('#cr-from').inputValue(), 'USD');
    assert.equal(await page.locator('#cr-to').inputValue(), 'INR');
    assert.equal(await page.locator('#cr-search').inputValue(), '');
    await page.locator('#btn-swap-curr').click();
    assert.equal(await page.locator('#cr-from').inputValue(), 'INR');
    assert.equal(await page.locator('#cr-to').inputValue(), 'USD');
    await page.goto(app.origin + '/?view=mandi');
    await page.locator('#btn-md-fetch').click();
    await page.getByText('Kharif MSP reference table').waitFor();
    assert.match(await page.locator('#md-results-area').innerText(), /8,667/);
    assert.match(await page.locator('#md-results-area').innerText(), /2,461/);
    assert.doesNotMatch(await page.locator('#md-results-area').innerText(), /2,820/);
    console.log('Direct FX fixture, reuse before next provider update, unavailable Mandi and dated MSP fallback passed');
    const results = await checkVisibleResults(page, app.origin);
    await page.goto(app.origin + '/#/paddy');
    await page.locator('#pd-bags').fill('-1');
    await page.locator('#pd-output-status').waitFor();
    assert.equal(await page.locator('#pd-output').isVisible(), false);
    assert.equal(await page.locator('#btn-tool-receipt-png').isDisabled(), true);
    await page.locator('#pd-bags').fill('100');
    assert.match(await page.locator('#pd-net').innerText(), /94,513/);
    await page.goto(app.origin + '/#/loan');
    await page.locator('#ln-a').fill('');
    await page.locator('#ln-output-status').waitFor();
    assert.equal(await page.locator('#btn-tool-copy-link').isDisabled(), true);
    await page.goto(app.origin + '/calculators/');
    assert.equal(await page.locator('[data-directory-card]').count(), 107);
    await page.locator('#directory-search').fill('పంట');
    const matches = await page.locator('[data-directory-card]:visible').count();
    assert.ok(matches > 0 && matches < 107);
    await page.addScriptTag({ content: axe });
    const issues = await page.evaluate(async () => (await axe.run()).violations.map(issue => issue.id));
    console.log('Directory Telugu search passed; axe violations: ' + JSON.stringify(issues));
    if (shots) {
      const screenshotContext = await browser.newContext();
      try {
        await screenshotContext.route('https://open.er-api.com/v6/latest/USD', route => route.abort());
        const screenshotPage = await screenshotContext.newPage();
        screenshotPage.setDefaultTimeout(10000);
        await screenshotPage.goto(app.origin);
        assert.equal(await screenshotPage.locator('meta[name="agrocalc-build"]').getAttribute('content'), id);
        await screenshotPage.waitForFunction(() => !!navigator.serviceWorker.controller);
        assert.equal(await screenshotPage.locator('#sw-update-banner').isVisible(), false);
        console.log('Screenshot context: fresh profile on ' + app.origin + ' with ' + id);
        await captureScreens(screenshotPage, app.origin, password);
      } finally {
        await screenshotContext.close();
      }
    }
    const telugu = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await telugu.addInitScript(() => localStorage.setItem('omni_lang', 'te'));
    try {
      const teluguPage = await telugu.newPage();
      teluguPage.on('dialog', dialog => dialog.dismiss());
      await teluguPage.goto(app.origin);
      assert.equal(await teluguPage.locator('html').getAttribute('lang'), 'te');
      results.push(...await checkVisibleResults(teluguPage, app.origin, 'te'));
    } finally {
      await telugu.close();
    }
    await checkWaitingUpdate(browser);
    assert.deepEqual(results, []);
  } finally {
    await browser.close();
    await app.close();
  }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
