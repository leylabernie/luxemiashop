const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');

function loadClamp() {
  const out = buildSync({
    entryPoints: [path.join(root, 'src/lib/meta/clamp.ts')],
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent',
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', out.outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}

async function loadRoutes() {
  const file = path.join(root, 'scripts', `.serp-title-test-${process.pid}.mjs`);
  const source = fs.readFileSync(path.join(root, 'scripts/prerender.js'), 'utf8')
    .replace(/main\(\)\.catch\(err => \{[\s\S]*$/, 'export { routes };');
  assert.notEqual(source, fs.readFileSync(path.join(root, 'scripts/prerender.js'), 'utf8'));
  fs.writeFileSync(file, source);
  try {
    return (await import(pathToFileURL(file).href)).routes;
  } finally {
    fs.unlinkSync(file);
  }
}

test('no prerendered page title is truncated or repeats the brand', async () => {
  const { clampTitle } = loadClamp();
  const routes = await loadRoutes();
  assert.ok(routes.length > 50, 'prerender route inventory should not be empty');

  const failures = [];
  for (const route of routes) {
    if (!route.title || route.path.startsWith('/product/')) continue; // product titles intentionally use Infinity
    const emitted = clampTitle(route.title, undefined, route.titleMaxLength);
    if (emitted.includes('…')) failures.push(`${route.path}: truncated -> ${emitted}`);
    if ((emitted.match(/LuxeMia/g) || []).length > 1) failures.push(`${route.path}: duplicate brand -> ${emitted}`);
    const expectedSuffix = route.path === '/' ? ' | LuxeMia.shop' : ' | LuxeMia';
    if (!emitted.endsWith(expectedSuffix)) failures.push(`${route.path}: missing brand suffix -> ${emitted}`);
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});

test('prerendered descriptions are not cut mid-sentence', async () => {
  const { clampDescription } = loadClamp();
  const routes = await loadRoutes();
  const failures = [];
  for (const route of routes) {
    if (!route.description || route.path.startsWith('/product/')) continue;
    const emitted = clampDescription(route.description);
    if (emitted.length > 155) failures.push(`${route.path}: ${emitted.length} chars`);
    if (!/[.!?]$/.test(emitted)) failures.push(`${route.path}: no terminal punctuation -> ${emitted}`);
  }
  assert.deepEqual(failures, [], failures.join('\n'));
});
