const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const script = path.join(root, 'scripts', 'validate-dist-internal-links.cjs');

function runChecker(distDir) {
  return spawnSync(process.execPath, [script, distDir], { cwd: root, encoding: 'utf8' });
}

function fixtureDist(html) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'luxemia-dist-links-'));
  fs.writeFileSync(path.join(dir, 'index.html'), html);
  return dir;
}

test('dist internal-link check passes when every internal anchor resolves live', () => {
  const inventory = JSON.parse(
    fs.readFileSync(path.join(root, 'scripts', 'approved-sitemap-inventory.json'), 'utf8'),
  );
  const approvedProduct = inventory.paths.find((routePath) => routePath.startsWith('/product/'));
  assert.ok(approvedProduct, 'expected an approved product path fixture');
  const dist = fixtureDist(`<!doctype html><html><body>
    <a href="/lehengas">Lehengas</a>
    <a href="https://luxemia.shop/sarees">Sarees</a>
    <a href="${approvedProduct}">Live product</a>
    <a href="https://example.com/elsewhere">External</a>
    <a href="#local">Same-page anchor</a>
    <a href="mailto:hello@luxemia.shop">Mail</a>
  </body></html>`);
  const res = runChecker(dist);
  assert.equal(res.status, 0, `${res.stdout}\n${res.stderr}`);
});

test('dist internal-link check fails on retired, unknown, and redirected anchors', () => {
  const retiredHandle = JSON.parse(
    fs.readFileSync(path.join(root, 'src/data/legacyGoneProductHandles.json'), 'utf8'),
  )[0];
  const vercel = JSON.parse(fs.readFileSync(path.join(root, 'vercel.json'), 'utf8'));
  const redirectSource = (vercel.redirects || [])
    .map((redirect) => redirect.source)
    .find((source) => source && !source.includes(':') && !source.includes('('));
  assert.ok(redirectSource, 'expected an exact vercel redirect source fixture');
  const dist = fixtureDist(`<!doctype html><html><body>
    <a href="/product/${retiredHandle}">Retired product</a>
    <a href="/product/definitely-unknown-fixture-handle-zzz">Unknown product</a>
    <a href="${redirectSource}">Redirected URL</a>
    <a href="/definitely-not-a-real-route-zzz">Unknown route</a>
  </body></html>`);
  const res = runChecker(dist);
  assert.equal(res.status, 1, `${res.stdout}\n${res.stderr}`);
  assert.match(res.stderr, /retired product/);
  assert.match(res.stderr, /unknown product/);
  assert.match(res.stderr, /redirected URL/);
  assert.match(res.stderr, /unknown route/);
});

test('dist internal-link check fails cleanly when dist is missing', () => {
  const res = runChecker(path.join(os.tmpdir(), 'luxemia-no-such-dist-zzz'));
  assert.equal(res.status, 1);
  assert.match(res.stderr, /not found/);
});
