const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const script = fs.readFileSync(path.join(__dirname, '../scripts/submit-indexnow.cjs'), 'utf8');

async function run(env, changed = []) {
  const requests = [], logs = [];
  let reads = 0;
  vm.runInNewContext(script, {
    __dirname: path.join(__dirname, '../scripts'), process: { env }, URL,
    require(name) {
      if (name === 'path') return path;
      if (name === 'fs') return { existsSync: () => true, readFileSync(file) {
        reads++;
        if (file === 'changes.json') return JSON.stringify(changed);
        return '<urlset><url><loc>https://luxemia.shop/product/live</loc></url><url><loc>https://luxemia.shop/product/live?variant=1</loc></url><url><loc>https://luxemia.shop/sarees</loc></url></urlset>';
      } };
      throw new Error(name);
    },
    fetch: async (url, options) => { requests.push({ url, options }); return { status: 202 }; },
    console: { log: value => logs.push(value), warn: value => logs.push(value) },
  });
  await new Promise(setImmediate);
  return { requests, logs, reads };
}
for (const VERCEL_ENV of ['preview', 'development']) {
  test(`${VERCEL_ENV} skips all submissions`, async () => {
    const result = await run({ VERCEL_ENV, INDEXNOW_CHANGED_URLS_FILE: 'changes.json' });
    assert.equal(result.reads, 0); assert.equal(result.requests.length, 0);
  });
}
test('production and local builds without a verified change list do not mass-submit', async () => {
  for (const env of [{ VERCEL_ENV: 'production' }, {}]) {
    const result = await run(env);
    assert.equal(result.requests.length, 0); assert.equal(result.reads, 0);
    assert.match(result.logs.join(), /no verified changed-URL list/);
  }
});
test('only explicitly changed validated clean sitemap URLs are submitted', async () => {
  const result = await run({ VERCEL_ENV: 'production', INDEXNOW_CHANGED_URLS_FILE: 'changes.json' }, [
    'https://luxemia.shop/product/live', 'https://luxemia.shop/product/live',
    'https://luxemia.shop/product/live?variant=1', 'https://luxemia.shop/noindex', 'https://other.example/sarees',
  ]);
  assert.equal(result.requests.length, 1);
  const body = JSON.parse(result.requests[0].options.body);
  assert.deepEqual(body.urlList, ['https://luxemia.shop/product/live']);
});
