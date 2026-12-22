import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';

const require = createRequire(import.meta.url);
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { build } from 'esbuild';
import { resolveIncludedPieces } from '../src/lib/productPurchaseFlow.ts';
import { enrichProductDescription } from '../src/lib/productDescriptionEnrichment.ts';
import { removeConfirmedStaleCartLines } from '../src/lib/cartStaleLines.ts';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

async function bundleEntry(entry, plugins = []) {
  const result = await build({
    absWorkingDir: root,
    entryPoints: [entry],
    bundle: true,
    write: false,
    format: 'cjs',
    platform: 'node',
    alias: { '@': `${root}/src` },
    define: { 'import.meta.env': '{}' },
    plugins,
  });
  const dir = await mkdtemp(path.join(os.tmpdir(), 'luxemia-dead-product-test-'));
  const file = path.join(dir, 'bundle.cjs');
  await writeFile(file, result.outputFiles[0].contents);
  try {
    return require(file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('Detailing and Color is a field boundary, not a truncation point for included pieces', () => {
  const html = '<ul>'
    + '<li><strong>Set Includes:</strong> Fully stitched 3-piece lehenga set — sleeveless embroidered blouse, flared can-can lehenga skirt, and open-front embroidered georgette jacket-style shrug</li>'
    + '<li><strong>Detailing and Color:</strong> Hot Pink / Magenta with gold and floral accent embroidery</li>'
    + '<li><strong>Sizing &amp; Fit:</strong> XS - 34 to XXL - 44</li>'
    + '</ul>';
  const pieces = resolveIncludedPieces(null, [], 'Hot Pink Lehenga Set', html);
  assert.equal(
    pieces,
    'Fully stitched 3-piece lehenga set — sleeveless embroidered blouse, flared can-can lehenga skirt, and open-front embroidered georgette jacket-style shrug',
  );
  assert.doesNotMatch(pieces, /Detailing|&amp;/);
});

test('plain-text descriptions decode HTML entities instead of showing &amp;', () => {
  const description = enrichProductDescription(
    'Georgette &amp; Crepe Silk Blend Lehenga with Detailing &amp; Color: Hot Pink embroidery, fully stitched three piece set.',
    'Lehenga',
    'Hot Pink Georgette &amp; Crepe Lehenga',
  );
  assert.doesNotMatch(description, /&amp;/);
  assert.match(description, /Georgette & Crepe/);
});

test('local jewelry fallback resolves to a preview-only Shopify-shaped product', async () => {
  const { getLocalJewelryProductByHandle } = await bundleEntry('src/lib/jewelryProductFallback.ts');
  const product = getLocalJewelryProductByHandle('yellow-kundan-ethnic-necklace-set');
  assert.ok(product, 'known jewelry handle resolves locally');
  assert.equal(product.handle, 'yellow-kundan-ethnic-necklace-set');
  assert.equal(product.productType, 'Jewelry');
  assert.equal(product.priceRange.minVariantPrice.amount, '56');
  assert.match(product.id, /^gid:\/\/luxemia-preview\/Product\//);
  assert.match(product.variants.edges[0].node.id, /^gid:\/\/luxemia-preview\/ProductVariant\//);
  assert.equal(getLocalJewelryProductByHandle('definitely-not-a-jewelry-handle'), null);
});

test('client lookup distinguishes confirmed not-found from request failures', async () => {
  const shopify = await bundleEntry('src/lib/shopify.ts', [{
    name: 'stub-sonner',
    setup(esbuild) {
      esbuild.onResolve({ filter: /^sonner$/ }, () => ({ namespace: 'stub-sonner', path: 'sonner' }));
      esbuild.onLoad({ filter: /.*/, namespace: 'stub-sonner' }, () => ({
        contents: 'export const toast = { error() {} };',
        loader: 'js',
      }));
    },
  }]);
  const originalFetch = globalThis.fetch;
  const foundProduct = {
    id: 'gid://shopify/Product/1',
    title: 'Synthetic Lehenga',
    handle: 'synthetic-lehenga',
    description: 'Synthetic',
    priceRange: { minVariantPrice: { amount: '10.00', currencyCode: 'USD' } },
    variants: { edges: [] },
  };
  try {
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ data: { product: null } }),
    });
    assert.deepEqual(
      await shopify.fetchProductLookupByHandle('synthetic-lehenga', { fresh: true }),
      { status: 'not_found' },
    );

    globalThis.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
    assert.deepEqual(
      await shopify.fetchProductLookupByHandle('synthetic-lehenga', { fresh: true }),
      { status: 'unavailable' },
    );

    globalThis.fetch = async () => { throw new TypeError('network down'); };
    assert.deepEqual(
      await shopify.fetchProductLookupByHandle('synthetic-lehenga', { fresh: true }),
      { status: 'unavailable' },
    );

    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ data: { product: foundProduct } }),
    });
    const found = await shopify.fetchProductLookupByHandle('synthetic-lehenga', { fresh: true });
    assert.equal(found.status, 'found');
    assert.equal(found.product.handle, 'synthetic-lehenga');

    // Legacy wrapper keeps its null-coalescing contract for older callers.
    globalThis.fetch = async () => ({ ok: false, status: 503, json: async () => ({}) });
    assert.equal(await shopify.fetchProductByHandle('synthetic-lehenga', { fresh: true }), null);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('confirmed-stale bag lines are pruned with dependents; transient failures keep the bag', async () => {
  const garment = { variantId: 'gid://shopify/ProductVariant/1', product: { node: { handle: 'gone-lehenga' } } };
  const dependentService = { variantId: 'gid://shopify/ProductVariant/service', product: { node: { handle: 'luxemia-tailoring-saree-finishing-add-ons' } } };
  const replacedVariant = { variantId: 'gid://shopify/ProductVariant/old', product: { node: { handle: 'replaced-lehenga' } } };
  const liveLine = { variantId: 'gid://shopify/ProductVariant/2', product: { node: { handle: 'live-lehenga' } } };
  const isDependent = (candidate, removedGarment) => candidate === dependentService && removedGarment === garment;

  const lookup = async (handle) => {
    if (handle === 'gone-lehenga') return { status: 'not_found' };
    if (handle === 'luxemia-tailoring-saree-finishing-add-ons') return { status: 'found', variantIds: ['gid://shopify/ProductVariant/service'] };
    if (handle === 'replaced-lehenga') return { status: 'found', variantIds: ['gid://shopify/ProductVariant/new'] };
    return { status: 'found', variantIds: ['gid://shopify/ProductVariant/2'] };
  };

  const recovered = await removeConfirmedStaleCartLines(
    [garment, dependentService, replacedVariant, liveLine],
    lookup,
    isDependent,
  );
  assert.deepEqual(recovered.items, [liveLine]);
  assert.deepEqual(recovered.removed, [garment, dependentService, replacedVariant]);

  const transient = await removeConfirmedStaleCartLines(
    [garment, liveLine],
    async () => ({ status: 'unavailable' }),
    isDependent,
  );
  assert.deepEqual(transient.items, [garment, liveLine]);
  assert.deepEqual(transient.removed, []);
});

test('product page keeps a mobile viewport layout without fixed-width overflow', () => {
  const read = (file) => readFileSync(path.join(root, file), 'utf8');
  assert.match(read('index.html'), /name="viewport" content="width=device-width, initial-scale=1\.0/);
  const detail = read('src/pages/ProductDetail.tsx');
  // Single-column product grid on mobile, two columns from md up.
  assert.match(detail, /grid md:grid-cols-2/);
  // Long product titles in the breadcrumb truncate instead of overflowing.
  assert.match(detail, /truncate text-foreground/);
  const gallery = read('src/components/product/ProductGallery.tsx');
  assert.match(gallery, /max-w-\[90vw\]/);
});
