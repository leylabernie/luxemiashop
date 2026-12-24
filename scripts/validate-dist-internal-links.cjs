#!/usr/bin/env node
/*
 * Build/PR gate: every internal anchor in the built dist/ HTML must resolve
 * to a live page. Fails when an anchor points at:
 *   - a redirected URL (vercel.json redirects, exact middleware 301s, legacy
 *     blog/regional middleware redirects, or manual retired routes), or
 *   - a retired product handle (middleware 301s it to a collection, but
 *     internal anchors must link live pages directly), or
 *   - an unknown product handle or unknown route (would return a real 404), or
 *   - a missing static asset.
 * Anchors to currently-empty collections are warnings only (they serve 200
 * with no listings, so they waste equity but never 404).
 *
 * Usage: node scripts/validate-dist-internal-links.cjs [distDir]
 * Runs in the production build chain after prerender + sitemap generation,
 * so the dist sitemap/feed describe the catalog that was actually built.
 */
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const distDir = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'dist');

const readText = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
const readJson = (relative, fallback) => {
  try {
    return JSON.parse(readText(relative));
  } catch {
    return fallback;
  }
};
const normalizePath = (value) => {
  let result = value.startsWith('/') ? value : `/${value}`;
  if (result.length > 1) result = result.replace(/\/+$/, '');
  return result || '/';
};
const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const paramSegmentToRegExp = (segment) => {
  // `:name*` / `:name+` are multi-segment wildcards in path-to-regexp syntax.
  if (segment.startsWith(':')) return /[*+]$/.test(segment) ? '.*' : '[^/]+';
  if (segment.includes('(.*)')) return '.*';
  return escapeRegExp(segment);
};
const routeToRegExp = (route) => new RegExp(`^${route.split('/').map(paramSegmentToRegExp).join('/')}$`);

if (!fs.existsSync(distDir)) {
  console.error(`[dist-links] dist directory not found: ${distDir} — run the full build first (npm run build).`);
  process.exit(1);
}

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const allFiles = walk(distDir);
const htmlFiles = allFiles.filter((file) => file.toLowerCase().endsWith('.html'));
if (htmlFiles.length === 0) {
  console.error(`[dist-links] No HTML files found under ${distDir} — run the full build (with prerender) first.`);
  process.exit(1);
}

const relativeUrl = (file) => path.relative(distDir, file).split(path.sep).join('/');
const knownPaths = new Set(['/']);
function addKnownPath(urlPath) {
  knownPaths.add(normalizePath(urlPath));
}
for (const file of allFiles) {
  const rel = relativeUrl(file);
  const candidates = [`/${rel}`];
  if (rel.startsWith('_prerender/')) candidates.push(`/${rel.slice('_prerender/'.length)}`);
  for (const candidate of candidates) {
    addKnownPath(candidate);
    if (candidate.endsWith('/index.html')) addKnownPath(candidate.slice(0, -'/index.html'.length) || '/');
    if (candidate.endsWith('.html')) addKnownPath(candidate.slice(0, -'.html'.length));
  }
}
function pageUrlFor(file) {
  let rel = relativeUrl(file);
  if (rel.startsWith('_prerender/')) rel = rel.slice('_prerender/'.length);
  if (rel === 'index.html') return '/';
  if (rel.endsWith('/index.html')) return `/${rel.slice(0, -'/index.html'.length)}/`;
  if (rel.endsWith('.html')) return `/${rel.slice(0, -'.html'.length)}`;
  return `/${rel}`;
}

// ─── Redirect sources (anchors must never point at these) ───────────────────
const exactRedirects = new Set();
const redirectPatterns = [];
function addRedirectSource(source, destination) {
  if (!source || typeof source !== 'string' || !source.startsWith('/')) return;
  // Host-canonical redirects (e.g. www -> apex on the identical path) do not
  // change the requested path on the canonical host, so anchors to that path
  // are live, not redirected. Skip self-destination sources such as
  // `/:path*` -> `https://luxemia.shop/:path*`.
  if (typeof destination === 'string' && destination) {
    let destinationPath = destination;
    try {
      if (/^https?:\/\//i.test(destination)) destinationPath = new URL(destination).pathname;
    } catch {
      destinationPath = destination;
    }
    if (normalizePath(destinationPath) === normalizePath(source)) return;
  }
  exactRedirects.add(normalizePath(source));
  if (source.includes(':') || source.includes('(')) {
    redirectPatterns.push(routeToRegExp(normalizePath(source)));
  }
}

for (const redirect of readJson('vercel.json', {}).redirects || []) {
  addRedirectSource(redirect?.source, redirect?.destination);
}

const middleware = readText('middleware.ts');
function collectBlockKeys(blockPattern, label) {
  const match = middleware.match(blockPattern);
  if (!match) return;
  for (const keyMatch of match[1].matchAll(/['"]([^'"]+)['"]\s*:/g)) {
    addRedirectSource(keyMatch[1]);
  }
  void label;
}
collectBlockKeys(/const PRODUCT_301_REDIRECTS[^=]*=\s*\{([\s\S]*?)\n\};/);
collectBlockKeys(/const LEGACY_BLOG_REDIRECTS[^=]*=\s*\{([\s\S]*?)\n  \};/);
const regionalBlock = middleware.match(/LEGACY_REGIONAL_REDIRECT_ROUTES\s*=\s*new Set\(\[([\s\S]*?)\]\);/);
if (regionalBlock) {
  for (const keyMatch of regionalBlock[1].matchAll(/['"]([^'"]+)['"]/g)) {
    addRedirectSource(keyMatch[1]);
  }
}

const manualGoneSource = readText('src/lib/manualGoneRoutes.cjs');
const manualGoneHandles = new Set();
{
  const setStart = manualGoneSource.indexOf('new Set([');
  const setEnd = setStart >= 0 ? manualGoneSource.indexOf('\n])', setStart) : -1;
  const block = setStart >= 0 && setEnd > setStart ? manualGoneSource.slice(setStart, setEnd) : manualGoneSource;
  for (const match of block.matchAll(/'([^']+)'/g)) {
    if (match[1].startsWith('/')) {
      addRedirectSource(match[1]);
      if (match[1].startsWith('/product/')) manualGoneHandles.add(match[1].slice('/product/'.length));
    }
  }
}
for (const alias of ['/privacy-policy', '/terms-of-service', '/pages/contact', '/products']) {
  addRedirectSource(alias);
}

// ─── Retired vs active product handles ──────────────────────────────────────
const retiredHandles = new Set(manualGoneHandles);
for (const handle of readJson('src/data/legacyGoneProductHandles.json', [])) {
  if (typeof handle === 'string') retiredHandles.add(handle);
}
for (const handle of readJson('src/data/reversiblyArchivedProductHandles.json', [])) {
  if (typeof handle === 'string') retiredHandles.add(handle);
}
{
  const deadPath = path.join(root, 'dist', 'dead-product-handles.json');
  if (fs.existsSync(deadPath)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(deadPath, 'utf8'));
      const entries = Array.isArray(parsed) ? parsed : Object.values(parsed || {});
      for (const entry of entries) {
        const handle = typeof entry === 'string' ? entry : entry?.handle;
        if (typeof handle === 'string') retiredHandles.add(handle);
      }
    } catch {
      // A malformed capture artifact must not break the link gate; the
      // checked-in inventories above remain authoritative.
    }
  }
}

const activeHandles = new Set();
for (const routePath of readJson('scripts/approved-sitemap-inventory.json', {}).paths || []) {
  if (typeof routePath === 'string' && routePath.startsWith('/product/')) {
    activeHandles.add(routePath.slice('/product/'.length));
  }
}
function collectHandles(value) {
  if (Array.isArray(value)) {
    value.forEach(collectHandles);
  } else if (value && typeof value === 'object') {
    if (typeof value.handle === 'string') activeHandles.add(value.handle);
    Object.values(value).forEach(collectHandles);
  }
}
collectHandles(readJson('src/data/bridalVol3Catalog.json', null));
{
  const jewelrySource = (() => {
    try {
      return readText('src/data/jewelryProducts.ts');
    } catch {
      return '';
    }
  })();
  for (const match of jewelrySource.matchAll(/name:\s*'([^']+)'/g)) {
    activeHandles.add(match[1].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
  }
}
for (const candidate of knownPaths) {
  if (candidate.startsWith('/product/') && !candidate.slice('/product/'.length).includes('/')) {
    activeHandles.add(candidate.slice('/product/'.length));
  }
}
for (const feedName of ['sitemap.xml', 'merchant-feed.xml']) {
  const feedPath = path.join(distDir, feedName);
  if (!fs.existsSync(feedPath)) continue;
  const feedText = fs.readFileSync(feedPath, 'utf8');
  for (const match of feedText.matchAll(/\/product\/([a-z0-9\-]+)/g)) {
    activeHandles.add(match[1]);
  }
}

// ─── SPA routes (client-served shells that legitimately return 200) ─────────
const spaRoutePatterns = [];
{
  let appSource = '';
  try {
    appSource = readText('src/App.tsx');
  } catch {
    appSource = '';
  }
  const declared = new Set();
  for (const match of appSource.matchAll(/path="([^"]+)"/g)) declared.add(match[1]);
  for (const match of appSource.matchAll(/path='([^']+)'/g)) declared.add(match[1]);
  for (const route of declared) {
    // Catch-all routes render the not-found page; anchors to them must fail
    // via the unknown-route check instead of matching here.
    if (!route || route === '*' || route.includes('*')) continue;
    spaRoutePatterns.push(routeToRegExp(normalizePath(route)));
  }
}

const emptyCatalogRoutes = new Set(
  [
    ...readJson('src/config/emptyCatalogRoutes.json', []),
    ...readJson('src/data/emptyCatalogRoutes.json', []),
  ].filter((value) => typeof value === 'string'),
);

const ASSET_EXTENSIONS = new Set([
  'css', 'js', 'mjs', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'ico', 'webp', 'avif',
  'woff', 'woff2', 'ttf', 'otf', 'txt', 'xml', 'pdf', 'csv', 'tsv', 'json', 'gz', 'mp4', 'webm',
]);

const failures = [];
const warnings = [];
let anchorsChecked = 0;

function isRedirected(urlPath) {
  return exactRedirects.has(urlPath) || redirectPatterns.some((pattern) => pattern.test(urlPath));
}
function isKnownRoute(urlPath) {
  return knownPaths.has(urlPath) || spaRoutePatterns.some((pattern) => pattern.test(urlPath));
}
function assetExists(urlPath) {
  return (
    fs.existsSync(path.join(distDir, urlPath)) ||
    fs.existsSync(path.join(root, 'public', urlPath))
  );
}

for (const file of htmlFiles) {
  const rel = relativeUrl(file);
  const pageUrl = pageUrlFor(file);
  const pageDir = pageUrl.endsWith('/') ? pageUrl : pageUrl.slice(0, pageUrl.lastIndexOf('/') + 1);
  const html = fs.readFileSync(file, 'utf8');
  for (const match of html.matchAll(/<a\b[^>]*?\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    const rawHref = (match[1] ?? match[2] ?? '').replace(/&amp;/g, '&').trim();
    if (!rawHref || rawHref.startsWith('#') || rawHref.startsWith('?')) continue;
    if (/^(mailto:|tel:|sms:|javascript:|data:|blob:)/i.test(rawHref)) continue;

    let urlPath;
    if (/^(https?:)?\/\//i.test(rawHref)) {
      let parsed;
      try {
        parsed = new URL(rawHref.startsWith('//') ? `https:${rawHref}` : rawHref);
      } catch {
        continue;
      }
      if (!['luxemia.shop', 'www.luxemia.shop'].includes(parsed.hostname)) continue;
      urlPath = parsed.pathname;
    } else if (rawHref.startsWith('/')) {
      urlPath = rawHref.split(/[?#]/)[0];
    } else {
      urlPath = path.posix.join(pageDir, rawHref.split(/[?#]/)[0]);
    }
    try {
      urlPath = decodeURIComponent(urlPath);
    } catch {
      // Keep the raw path; it will fail the route checks below if malformed.
    }
    urlPath = normalizePath(urlPath);
    if (urlPath.startsWith('/api/')) continue;

    anchorsChecked += 1;
    const report = (reason) => failures.push(`${rel}: href="${rawHref}" -> ${reason}`);

    if (urlPath.startsWith('/product/')) {
      const handle = urlPath.slice('/product/'.length);
      if (!handle || handle.includes('/')) {
        report('points to a nested product path (would 404)');
      } else if (retiredHandles.has(handle)) {
        report('points to a retired product (middleware 301s it to a collection, but internal anchors must link live pages)');
      } else if (isRedirected(urlPath)) {
        report('points to a redirected URL');
      } else if (!activeHandles.has(handle)) {
        report('points to an unknown product handle (would 404)');
      }
      continue;
    }

    if (isRedirected(urlPath)) {
      report('points to a redirected URL');
      continue;
    }

    const extension = urlPath.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
    if (extension && ASSET_EXTENSIONS.has(extension)) {
      if (!assetExists(urlPath)) report('points to a missing asset');
      continue;
    }

    if (!isKnownRoute(urlPath)) {
      report('points to an unknown route (would 404)');
      continue;
    }
    if (emptyCatalogRoutes.has(urlPath)) {
      warnings.push(`${rel}: href="${rawHref}" -> currently-empty collection (serves 200, no listings)`);
    }
  }
}

console.log(
  `[dist-links] Checked ${anchorsChecked} internal anchors across ${htmlFiles.length} built HTML file(s) in ${path.relative(root, distDir) || distDir}.`,
);
if (warnings.length > 0) {
  console.warn(`[dist-links] ${warnings.length} warning(s):`);
  for (const warning of warnings.slice(0, 20)) console.warn(`- ${warning}`);
  if (warnings.length > 20) console.warn(`- (+${warnings.length - 20} more)`);
}
if (failures.length > 0) {
  console.error(`[dist-links] FAILED: ${failures.length} internal anchor(s) point at redirected, retired, unknown, or missing targets:`);
  for (const failure of failures.slice(0, 100)) console.error(`- ${failure}`);
  if (failures.length > 100) console.error(`- (+${failures.length - 100} more)`);
  process.exit(1);
}
console.log('[dist-links] OK — every internal anchor in dist/ resolves to a live page.');
