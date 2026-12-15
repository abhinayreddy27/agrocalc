const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const rootDir = path.resolve(__dirname, '..');
const webRoot = path.join(rootDir, 'public');
const appJs = fs.readFileSync(path.join(webRoot, 'app.js'), 'utf8');
const html = fs.readFileSync(path.join(webRoot, 'index.html'), 'utf8');
const headers = fs.readFileSync(path.join(webRoot, '_headers'), 'utf8');

console.log('=== AgroCalc 3.0 Security & Hardening Suite ===');

// 1. Verify security headers & strict CSP directives
assert.ok(headers.includes('X-Frame-Options: SAMEORIGIN'), 'Missing X-Frame-Options');
assert.ok(headers.includes('X-Content-Type-Options: nosniff'), 'Missing X-Content-Type-Options');
assert.ok(headers.includes('Referrer-Policy: strict-origin-when-cross-origin'), 'Missing Referrer-Policy');
assert.ok(headers.includes("object-src 'none'"), "CSP must enforce object-src 'none'");
assert.ok(headers.includes("base-uri 'self'"), "CSP must enforce base-uri 'self'");
assert.ok(headers.includes('https://www.youtube.com'), 'CSP must allow YouTube frame-src for scheme guides');
assert.ok(headers.includes('https://www.googletagmanager.com'), 'CSP must allow GA4 script origin when configured');
assert.ok(headers.includes('https://www.clarity.ms'), 'CSP must allow Microsoft Clarity origin when configured');
assert.ok(headers.includes('X-Robots-Tag: noindex, nofollow'), 'API endpoints must include X-Robots-Tag noindex');
console.log('✓ Security headers and strict CSP directives verified');

// 2. Verify zero unsafe eval() or new Function() in public runtime JS
const pubJsFiles = [
  path.join(webRoot, 'app.js'),
  path.join(webRoot, 'sw.js'),
  ...fs.readdirSync(path.join(webRoot, 'js')).map((f) => path.join(webRoot, 'js', f))
];
for (const file of pubJsFiles) {
  const src = fs.readFileSync(file, 'utf8');
  assert.ok(!/\beval\s*\(/.test(src), `Unsafe eval() detected in ${path.basename(file)}`);
  assert.ok(!/new Function\s*\(/.test(src), `Unsafe new Function() detected in ${path.basename(file)}`);
  assert.ok(!/AIza[0-9A-Za-z\-_]{20,}/.test(src), `Possible API key detected in ${path.basename(file)}`);
}
console.log('✓ Zero eval(), new Function(), or exposed API keys in public JS');

// 3. Test safeEvaluateMath, escapeHtml, safeUrl, and csvCell
const dom = new JSDOM(html, { url: 'https://agrocalcc.pages.dev/', runScripts: 'outside-only' });
dom.window.scrollTo = () => {};
dom.window.eval(appJs);

const { safeEvaluateMath, escapeHtml, safeUrl, csvCell } = dom.window;

assert.strictEqual(safeEvaluateMath('25 * 4 + 10'), 110);
assert.strictEqual(safeEvaluateMath('100 + 18%'), 100.18);
for (const payload of ['alert(1)', 'process.exit()', '1/0', '((1+2)', 'constructor.constructor("return 1")()']) {
  assert.throws(() => safeEvaluateMath(payload), `safeEvaluateMath must reject "${payload}"`);
}

const escaped = escapeHtml('<img src=x onerror="alert(1)">');
assert.ok(!escaped.includes('<') && !escaped.includes('>'), 'escapeHtml must escape angle brackets');

assert.strictEqual(safeUrl('javascript:alert(1)'), '');
assert.strictEqual(safeUrl('data:text/html,<script>alert(1)</script>'), '');
assert.strictEqual(safeUrl('https://dharani.telangana.gov.in/'), 'https://dharani.telangana.gov.in/');

const safeCsv = csvCell('=CMD("calc")');
assert.ok(safeCsv.startsWith('"\'='), 'csvCell must prefix formula-injection characters with apostrophe');

dom.window.close();
console.log('✓ Arithmetic parser sandbox, XSS escaping, URL sanitization & CSV injection guard verified');
console.log('=== All Security & Hardening Tests Passed ===');
