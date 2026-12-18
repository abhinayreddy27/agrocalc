/**
 * AgroCalc Automated Technical SEO & Internal Link Crawler Audit
 * Validates all sitemap URLs, HTML pages, JSON-LD, hreflang symmetry,
 * internal link integrity, and orphan page detection against public/.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');
const { BASE_URL, CATEGORIES, TRUST_PAGES, NEWS_CATEGORIES, NEWS_ARTICLES } = require('./seo-registry');

const rootDir = path.resolve(__dirname, '..');
const pubDir = path.join(rootDir, 'public');

function resolveUrlToPublicFile(href, fromSlug) {
  if (!href || href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('#') || href.startsWith('javascript:')) {
    return null; // external or fragment
  }
  const clean = href.split('#')[0].split('?')[0].trim();
  if (!clean || clean === '/' || clean === './' || clean === '/index.html' || clean === 'index.html' || clean === './index.html') {
    return ''; // root index
  }
  let relPath;
  if (clean.startsWith('/')) {
    relPath = clean.slice(1);
  } else {
    const baseDir = path.posix.dirname(fromSlug || '');
    relPath = path.posix.normalize(path.posix.join(baseDir === '.' ? '' : baseDir, clean));
  }
  relPath = relPath.replace(/^\/+/, '').replace(/\/$/, '');
  return relPath;
}

function fileExistsForRoute(relRoute) {
  if (relRoute === '' || relRoute === 'index.html') return fs.existsSync(path.join(pubDir, 'index.html'));
  const direct = path.join(pubDir, relRoute);
  if (fs.existsSync(direct) && fs.statSync(direct).isFile()) return true;
  const withHtml = path.join(pubDir, `${relRoute}.html`);
  if (fs.existsSync(withHtml) && fs.statSync(withHtml).isFile()) return true;
  const withIndex = path.join(pubDir, relRoute, 'index.html');
  if (fs.existsSync(withIndex) && fs.statSync(withIndex).isFile()) return true;
  return false;
}

function slugFromLoc(loc) {
  const escOrigin = BASE_URL.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return loc.replace(new RegExp(`^${escOrigin}`), '').replace(/^\/+/, '');
}

function runAudit() {
  const errors = [];
  const warnings = [];

  const robotsPath = path.join(pubDir, 'robots.txt');
  const sitemapPath = path.join(pubDir, 'sitemap.xml');
  const rssPath = path.join(pubDir, 'news', 'rss.xml');

  if (!fs.existsSync(robotsPath)) errors.push('Missing public/robots.txt');
  else {
    const robots = fs.readFileSync(robotsPath, 'utf8');
    if (!robots.includes(`Sitemap: ${BASE_URL}/sitemap.xml`)) {
      errors.push(`robots.txt Sitemap directive does not match configured BASE_URL (${BASE_URL})`);
    }
    if (!robots.includes('Allow: /') || !robots.includes('Disallow: /api/') || !robots.includes('Disallow: /admin')) {
      errors.push('robots.txt missing expected Allow / or Disallow /api/, /admin rules');
    }
  }

  if (!fs.existsSync(rssPath)) errors.push('Missing public/news/rss.xml');
  else {
    const rss = fs.readFileSync(rssPath, 'utf8');
    if (!rss.includes('<rss version="2.0"') || !rss.includes(`${BASE_URL}/news/`)) {
      errors.push('Invalid RSS 2.0 XML or missing article links in public/news/rss.xml');
    }
  }

  if (!fs.existsSync(sitemapPath)) {
    errors.push('Missing public/sitemap.xml');
    return { ok: false, errors, warnings, stats: {} };
  }

  const sitemapXml = fs.readFileSync(sitemapPath, 'utf8');
  const locs = Array.from(sitemapXml.matchAll(/<loc>(.*?)<\/loc>/g)).map((m) => m[1].trim());
  const seenLoc = new Set();
  const titleMap = new Map();
  const descMap = new Map();
  const hreflangPairs = new Map(); // url -> { en, te, xDefault }
  const outLinks = new Map(); // route -> Set(targetRoute)
  const brokenLinks = [];

  for (const loc of locs) {
    if (seenLoc.has(loc)) errors.push(`Duplicate sitemap URL: ${loc}`);
    seenLoc.add(loc);
    if (!loc.startsWith(BASE_URL)) errors.push(`Sitemap URL origin mismatch: ${loc}`);
    if (/\/(api|admin)\b/i.test(loc)) errors.push(`Private URL leaked into sitemap: ${loc}`);

    const relSlug = slugFromLoc(loc);
    if (!fileExistsForRoute(relSlug)) {
      errors.push(`Sitemap target missing HTML file on disk: /${relSlug}`);
      continue;
    }

    const filePath = relSlug === '' ? path.join(pubDir, 'index.html') : path.join(pubDir, relSlug.endsWith('.html') ? relSlug : `${relSlug}.html`);
    const html = fs.readFileSync(filePath, 'utf8');
    const dom = new JSDOM(html, { url: loc });
    const doc = dom.window.document;

    // Language attribute check
    const htmlLang = (doc.documentElement?.getAttribute('lang') || '').trim();
    if (!htmlLang) errors.push(`Missing <html lang> on /${relSlug}`);

    // Meta robots / accidental noindex check
    const robotsMeta = (doc.querySelector('meta[name="robots"]')?.getAttribute('content') || '').toLowerCase();
    if (robotsMeta.includes('noindex')) errors.push(`Accidental noindex directive on public page /${relSlug}`);

    // Redirect chains via meta refresh
    if (doc.querySelector('meta[http-equiv="refresh"]')) errors.push(`Meta refresh redirect on /${relSlug}`);

    // Title & Meta description uniqueness
    const title = (doc.title || '').trim();
    const desc = (doc.querySelector('meta[name="description"]')?.getAttribute('content') || '').trim();
    if (!title || title.length < 10) errors.push(`Missing or too short <title> on /${relSlug}`);
    else if (titleMap.has(title)) errors.push(`Duplicate title "${title}" between /${titleMap.get(title)} and /${relSlug}`);
    else titleMap.set(title, relSlug);

    if (!desc || desc.length < 30) errors.push(`Missing or too short meta description on /${relSlug}`);
    else if (descMap.has(desc)) errors.push(`Duplicate description between /${descMap.get(desc)} and /${relSlug}`);
    else descMap.set(desc, relSlug);

    // Canonical URL check
    const canonical = (doc.querySelector('link[rel="canonical"]')?.getAttribute('href') || '').trim();
    const expectedCanonical = relSlug === '' ? `${BASE_URL}/` : `${BASE_URL}/${relSlug.replace(/\.html$/, '')}`;
    if (canonical !== expectedCanonical) {
      errors.push(`Canonical mismatch on /${relSlug}: got "${canonical}", expected "${expectedCanonical}"`);
    }

    // H1 check
    const h1Count = doc.querySelectorAll('h1').length;
    if (h1Count === 0) errors.push(`Missing <h1> on /${relSlug}`);
    else if (h1Count > 1 && relSlug !== '') warnings.push(`Multiple <h1> elements (${h1Count}) on /${relSlug}`);

    // Img alt check
    doc.querySelectorAll('img').forEach((img) => {
      if (!img.hasAttribute('alt')) errors.push(`Image missing alt attribute on /${relSlug}: ${img.getAttribute('src')}`);
    });

    // JSON-LD syntax check
    const ldNodes = Array.from(doc.querySelectorAll('script[type="application/ld+json"]'));
    if (ldNodes.length === 0) warnings.push(`No JSON-LD structured data on /${relSlug}`);
    for (const node of ldNodes) {
      try {
        JSON.parse(node.textContent);
      } catch (e) {
        errors.push(`Invalid JSON-LD on /${relSlug}: ${e.message}`);
      }
    }

    // Initial pre-JS content length check
    const mainEl = doc.querySelector('main') || doc.body;
    const textLen = (mainEl?.textContent || '').replace(/\s+/g, ' ').trim().length;
    if (textLen < 120) errors.push(`Thin/empty pre-JS HTML (${textLen} chars) on /${relSlug}`);

    // Hreflang collection
    const altLinks = Array.from(doc.querySelectorAll('link[rel="alternate"][hreflang]'));
    if (altLinks.length > 0) {
      const rec = {};
      for (const l of altLinks) rec[l.getAttribute('hreflang')] = l.getAttribute('href');
      hreflangPairs.set(loc, rec);
    }

    // Internal links check & crawl graph collection
    const targets = new Set();
    doc.querySelectorAll('a[href]').forEach((a) => {
      const href = a.getAttribute('href');
      const targetSlug = resolveUrlToPublicFile(href, relSlug);
      if (targetSlug === null) return;
      const cleanTarget = targetSlug.replace(/\.html$/, '');
      if (!fileExistsForRoute(cleanTarget)) {
        brokenLinks.push({ from: `/${relSlug}`, href, resolved: `/${cleanTarget}` });
      } else {
        targets.add(cleanTarget === 'index.html' ? '' : cleanTarget);
      }
    });
    outLinks.set(relSlug, targets);
    dom.window.close();
  }

  for (const b of brokenLinks) {
    errors.push(`Broken internal link on ${b.from}: ${b.href} -> ${b.resolved}`);
  }

  // Bidirectional hreflang validation
  for (const [url, rec] of hreflangPairs.entries()) {
    if (!rec['en-IN'] && !rec['te-IN']) continue;
    const partnerUrl = rec['en-IN'] === url ? rec['te-IN'] : rec['en-IN'];
    if (!partnerUrl || !hreflangPairs.has(partnerUrl)) {
      errors.push(`Broken hreflang partner link from ${url} -> ${partnerUrl}`);
      continue;
    }
    const back = hreflangPairs.get(partnerUrl);
    if (back['en-IN'] !== rec['en-IN'] || back['te-IN'] !== rec['te-IN']) {
      errors.push(`Asymmetric hreflang between ${url} and ${partnerUrl}`);
    }
  }

  // Orphan page detection via BFS starting at '' (/)
  const visited = new Set(['']);
  const queue = [''];
  while (queue.length > 0) {
    const cur = queue.shift();
    const nbrs = outLinks.get(cur);
    if (!nbrs) continue;
    for (const n of nbrs) {
      if (!visited.has(n)) {
        visited.add(n);
        queue.push(n);
      }
    }
  }
  const orphans = [];
  for (const loc of locs) {
    const rel = slugFromLoc(loc);
    if (!visited.has(rel)) orphans.push(`/${rel}`);
  }
  if (orphans.length > 0) {
    errors.push(`Orphan sitemap pages unreachable via internal href links (${orphans.length}): ${orphans.slice(0, 10).join(', ')}`);
  }

  return {
    ok: errors.length === 0,
    errors,
    warnings,
    brokenLinks,
    orphans,
    stats: {
      totalSitemapUrls: locs.length,
      reachableFromHome: visited.size,
      hreflangPages: hreflangPairs.size,
      categoriesCount: CATEGORIES.length,
      trustPagesCount: TRUST_PAGES.length,
      newsCategoriesCount: NEWS_CATEGORIES.length,
      newsArticlesCount: NEWS_ARTICLES.length,
      baseOrigin: BASE_URL
    }
  };
}

if (require.main === module) {
  const res = runAudit();
  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(res, null, 2));
  } else {
    console.log('=== AgroCalc Technical SEO Audit ===');
    console.log(`Origin: ${res.stats.baseOrigin} | Sitemap URLs: ${res.stats.totalSitemapUrls} | Reachable via BFS: ${res.stats.reachableFromHome} | Orphans: ${res.orphans.length} | Broken Links: ${res.brokenLinks.length}`);
    if (res.warnings.length) console.warn(`Warnings (${res.warnings.length}):`, res.warnings.slice(0, 10));
    if (!res.ok) {
      console.error(`SEO Audit FAILED (${res.errors.length} errors):`);
      res.errors.slice(0, 25).forEach((e) => console.error(' -', e));
      process.exit(1);
    }
    console.log('✓ All 16 technical SEO, canonical, hreflang, sitemap, JSON-LD & internal-link checks passed with 0 errors.');
  }
}

module.exports = { runAudit };
