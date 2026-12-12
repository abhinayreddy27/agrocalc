'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

function temporaryPackage(name) {
  for (const entry of process.env.PATH.split(path.delimiter)) {
    const candidate = path.join(entry, '..', name, 'package.json');
    if (fs.existsSync(candidate)) return path.dirname(candidate);
  }
  return name;
}

const engines = require(temporaryPackage('playwright'));
const axeSource = require(temporaryPackage('axe-core')).source;
const port = process.env.AGRO_BROWSER_TEST_PORT || '4197';
const origin = 'http://127.0.0.1:' + port;
const server = spawn(process.execPath, [path.join(__dirname, 'browser-preview.js')], { env: { ...process.env, AGRO_BROWSER_TEST_PORT: port }, stdio: ['ignore', 'pipe', 'inherit'] });

async function testEngine(engine) {
  const browser = await engines[engine].launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(origin + '/__verify.html');
    await page.getByRole('button', { name: 'Run checks' }).click();
    await page.locator('#run:enabled').waitFor({ timeout: 45000 });
    const report = await page.locator('#results').textContent();
    console.log(engine + '\n' + report);
    assert.match(report, /^PASSED$/m);
    await page.goto(origin + '/');
    await page.locator('#signature-home-search input').waitFor();
    if (engine === 'webkit') {
      await page.getByRole('link', { name: 'Skip to content' }).focus();
    } else {
      await page.keyboard.press('Tab');
    }
    assert.match(await page.evaluate(() => document.activeElement.textContent.trim()), /Skip to content/i);
    await page.locator('#btn-settings-open').click();
    for (const theme of ['dark', 'amoled', 'sunlight', 'light']) {
      const chip = page.locator('[data-theme-choice="' + theme + '"]');
      await chip.click();
      assert.equal(await chip.getAttribute('aria-pressed'), 'true', theme);
    }
    await page.keyboard.press('Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'btn-settings-open');
    await page.locator('#btn-settings-open').click();
    await page.locator('[data-theme-choice="dark"]').click();
    await page.keyboard.press('Escape');
    await page.reload();
    await page.locator('#btn-settings-open').click();
    assert.equal(await page.locator('[data-theme-choice="dark"]').getAttribute('aria-pressed'), 'true', 'Theme persisted');
    await page.locator('[data-theme-choice="light"]').click();
    await page.keyboard.press('Escape');
    const before = await page.evaluate(() => (JSON.parse(localStorage.getItem('omni_favorites')) || []).includes('tool-bmi'));
    await page.evaluate(() => window.toggleFavorite('tool-bmi'));
    await page.reload();
    assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('omni_favorites')).includes('tool-bmi')), !before);
    await page.locator('#btn-settings-open').click();
    await page.locator('#history-toggle-btn').click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'close-history-btn', 'History initial focus');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#history-drawer').getAttribute('aria-hidden'), 'true', 'History Escape');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'btn-settings-open', 'History focus return');
    await page.setViewportSize({ width: 390, height: 844 });
    const mobile = await page.evaluate(() => ({
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      navTargets: [...document.querySelectorAll('.bottom-nav button')].filter((el) => el.getBoundingClientRect().width > 0)
        .map((el) => Math.round(el.getBoundingClientRect().height))
    }));
    assert.equal(mobile.overflow, 0);
    console.log(engine + ' keyboard, themes, focus return, favorite persistence and mobile layout passed. ' + JSON.stringify(mobile));

    if (engine === 'chromium') {
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      const scaled = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      console.log('Chromium 200% root text-size homepage overflow: ' + scaled + ' px');
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      for (const route of ['/', '/#/paddy', '/#/tiles', '/#/layout', '/#/calc', '/calculators/']) {
        await page.goto(origin + route, { waitUntil: 'domcontentloaded' });
        await page.locator('main').first().waitFor();
        await page.waitForLoadState('load');
        await page.evaluate(() => document.fonts.ready);
        if (route === '/#/tiles') {
          const width = page.locator('#tl-w');
          await width.scrollIntoViewIfNeeded();
          const size = await width.boundingBox();
          console.log('Tiles width input tap box: ' + Math.round(size.width) + ' × ' + Math.round(size.height) + ' px');
          assert.ok(size.width >= 44 && size.height >= 44, 'Tiles width input target');
        }
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
        await page.addScriptTag({ content: axeSource });
        const violations = await page.evaluate(async () => {
          const axeReport = await window.axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] } });
          return axeReport.violations.map(({ id, impact, nodes }) => ({ id, impact, targets: nodes.slice(0, 5).map((node) => node.target), count: nodes.length }));
        });
        console.log('axe ' + route + ' ' + JSON.stringify(violations));
      }
    }
  } finally {
    await browser.close();
  }
}

new Promise((resolve, reject) => {
  server.stdout.once('data', resolve);
  server.once('error', reject);
  server.once('exit', (code) => reject(new Error('Preview exited with status ' + code)));
}).then(async () => {
  for (const engine of process.argv.slice(2).length ? process.argv.slice(2) : ['chromium', 'firefox', 'webkit']) {
    try { await testEngine(engine); }
    catch (error) { console.error(engine + ': ' + error.message); process.exitCode = 1; }
  }
}).catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => server.kill());
