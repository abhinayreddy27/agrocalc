// Comprehensive render and functionality smoke check for core calculators (JSDOM, zero eval)
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const webRoot = path.join(__dirname, 'public');
const indexHtml = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8');
const domHtml = indexHtml;
const appSource = fs.readFileSync(path.join(webRoot, 'app.js'), 'utf8');

const dom = new JSDOM(domHtml, { url: 'https://agrocalcc.pages.dev/', runScripts: 'dangerously' });
const { window } = dom;
window.scrollTo = () => {};
window.open = () => null;
window.matchMedia = () => ({ matches: false, addEventListener: () => {} });
window.fetch = () => Promise.reject(new Error('offline-test'));

const appScriptEl = window.document.createElement('script');
appScriptEl.textContent = appSource;
window.document.body.appendChild(appScriptEl);

console.log('=== Verifying Upgraded Functions Exist in Scope ===');
const expectedFns = [
  'renderMarginTool',
  'renderWeightTool',
  'renderWordsTool',
  'renderStatsTool',
  'renderTractorTool',
  'renderKataTool',
  'renderVaddiTool',
  'renderGroceryTool',
  'renderVolumeTool',
  'renderFarmersNewsHub',
  'openNewsView',
  'showToast',
  'copyText',
  'saveHistory'
];

for (const fn of expectedFns) {
  assert.strictEqual(typeof window[fn], 'function', `${fn} is NOT defined`);
  console.log(`✓ ${fn} is defined`);
}

console.log('\n=== Testing renderToolContent Dispatcher for Key Screens ===');
const testTools = [
  'tool-margin',
  'tool-weight',
  'tool-words',
  'tool-stats',
  'tool-tractor',
  'tool-kata',
  'tool-vaddi',
  'tool-grocery',
  'tool-volume'
];

const container = window.document.getElementById('tool-view-content');
const badge = window.document.getElementById('tool-view-category-badge');
for (const toolId of testTools) {
  window.renderToolContent(toolId, container, badge);
  assert.ok(container.innerHTML.trim().length > 50, `Empty output for ${toolId}`);
  console.log(`✓ Dispatcher successfully rendered ${toolId} -> Category: "${badge.textContent}"`);
}

console.log('\n=== Testing Farmers News & Schemes Hub ===');
window.renderFarmersNewsHub();
assert.ok(window.document.getElementById('news-hub-content').innerHTML.trim().length > 100);
console.log('✓ renderFarmersNewsHub successfully rendered news and scheme process guides!');

window.openNewsView();
assert.ok(window.document.getElementById('view-farmers-news').classList.contains('view-active'));
console.log('✓ openNewsView successfully transitioned views!');

dom.window.close();
console.log('\nAll smoke checks passed with 100% success!');
