import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import test from 'node:test';
import esbuild from 'esbuild';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const result = await esbuild.build({
  entryPoints: [path.join(root, 'src/lib/shopify.ts')],
  bundle: true, write: false, platform: 'node', format: 'cjs', packages: 'external',
  define: { 'import.meta.env': '{}' }, alias: { '@': path.join(root, 'src') }, jsx: 'automatic',
});
const module = { exports: {} };
new Function('require', 'module', 'exports', result.outputFiles[0].text)(require, module, module.exports);
const { fetchAllProducts, fetchCollectionByHandle } = module.exports;

const product = (id, handle) => ({ node: {
  id, handle, title: handle, description: '', createdAt: '2026-01-01T00:00:00Z',
} });
const page = (products, hasNextPage = false, endCursor = null) => ({
  ok: true, status: 200,
  json: async () => ({ data: { products: {
    edges: products,
    pageInfo: { hasNextPage, endCursor },
  } } }),
});

async function withPages(query, pages) {
  const originalFetch = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body.variables);
    const response = pages[requests.length - 1];
    if (!response) throw new Error('Unexpected extra catalog request');
    return response;
  };
  try {
    const products = await fetchAllProducts(query, () => {});
    return { products, requests };
  } finally {
    globalThis.fetch = originalFetch;
  }
}

test('browser catalog follows every cursor and returns only the complete result', async () => {
  const { products, requests } = await withPages('browser-complete', [
    page([product('gid://shopify/Product/1', 'one')], true, 'next'),
    page([product('gid://shopify/Product/2', 'two')]),
  ]);
  assert.deepEqual(products.map(item => item.node.handle).sort(), ['one', 'two']);
  assert.equal(requests[1].after, 'next');
});

test('browser catalog rejects missing page metadata instead of accepting a partial page', async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true, status: 200,
    json: async () => ({ data: { products: { edges: [product('gid://shopify/Product/1', 'one')] } } }),
  });
  try {
    await assert.rejects(fetchAllProducts('browser-missing-page-info', () => {}), /incomplete catalog page/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('browser catalog rejects duplicate products across pages', async () => {
  const originalFetch = globalThis.fetch;
  let request = 0;
  globalThis.fetch = async () => {
    request += 1;
    return request === 1
      ? page([product('gid://shopify/Product/1', 'one')], true, 'next')
      : page([product('gid://shopify/Product/1', 'one')]);
  };
  try {
    await assert.rejects(fetchAllProducts('browser-duplicate', () => {}), /duplicate product/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

const collectionPage = (products, hasNextPage = false, endCursor = null, handle = 'collection-fixture') => ({
  ok: true, status: 200,
  json: async () => ({ data: { collection: {
    id: 'gid://shopify/Collection/1', title: 'Fixture', handle,
    products: { edges: products, pageInfo: { hasNextPage, endCursor } },
  } } }),
});

async function withCollectionPages(handle, pages) {
  const originalFetch = globalThis.fetch;
  const originalError = console.error;
  const requests = [];
  console.error = () => {};
  globalThis.fetch = async (_url, options) => {
    const body = JSON.parse(options.body);
    requests.push(body.variables);
    const response = pages[requests.length - 1];
    if (!response) throw new Error('Unexpected extra collection request');
    return response;
  };
  try {
    const collection = await fetchCollectionByHandle(handle, new AbortController().signal);
    return { collection, requests };
  } finally {
    globalThis.fetch = originalFetch;
    console.error = originalError;
  }
}

test('browser collection follows every cursor without returning a partial catalog', async () => {
  const { collection, requests } = await withCollectionPages('collection-complete', [
    collectionPage([product('gid://shopify/Product/1', 'one')], true, 'next'),
    collectionPage([product('gid://shopify/Product/2', 'two')]),
  ]);
  assert.deepEqual(collection?.products.map(item => item.node.handle).sort(), ['one', 'two']);
  assert.equal(requests[1].after, 'next');
});

test('browser collection rejects incomplete metadata and changed parents', async () => {
  const incomplete = await withCollectionPages('collection-incomplete', [{
    ok: true, status: 200,
    json: async () => ({ data: { collection: {
      id: 'gid://shopify/Collection/1', title: 'Fixture', handle: 'collection-incomplete',
      products: { edges: [product('gid://shopify/Product/1', 'one')] },
    } } }),
  }]);
  assert.equal(incomplete.collection, null);

  const changed = await withCollectionPages('collection-changed', [
    collectionPage([product('gid://shopify/Product/1', 'one')], true, 'next', 'collection-changed'),
    collectionPage([product('gid://shopify/Product/2', 'two')], false, null, 'different-collection'),
  ]);
  assert.equal(changed.collection, null);
});

test('browser collection rejects duplicate products across pages', async () => {
  const { collection } = await withCollectionPages('collection-duplicate', [
    collectionPage([product('gid://shopify/Product/1', 'one')], true, 'next', 'collection-duplicate'),
    collectionPage([product('gid://shopify/Product/1', 'one')], false, null, 'collection-duplicate'),
  ]);
  assert.equal(collection, null);
});
