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
    variants: { edges: [], pageInfo: { hasNextPage: true, endCursor: 'cursor-1' } },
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

    let continuationRequests = 0;
    globalThis.fetch = async (_url, options) => {
      const body = JSON.parse(options.body);
      if (body.variables?.after === 'cursor-1') {
        continuationRequests += 1;
        return {
          ok: true,
          status: 200,
          json: async () => ({ data: { product: {
            id: foundProduct.id,
            handle: foundProduct.handle,
            variants: {
              edges: [{ node: { id: 'gid://shopify/ProductVariant/123' } }],
              pageInfo: { hasNextPage: false, endCursor: null },
            },
          } } }),
        };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({ data: { product: foundProduct } }),
      };
    };
    const found = await shopify.fetchProductLookupByHandle('synthetic-lehenga', { fresh: true });
    assert.equal(found.status, 'found');
    assert.equal(found.product.handle, 'synthetic-lehenga');
    assert.equal(continuationRequests, 1);
    assert.equal(found.variantsTruncated, false);
    assert.deepEqual(found.product.variants.pageInfo, { hasNextPage: false, endCursor: null });
    assert.deepEqual(found.product.variants.edges.map(({ node }) => node.id), ['gid://shopify/ProductVariant/123']);

    // An unfinished or repeated continuation is inconclusive, never a confirmed
    // product miss or a partial product that could authorize cart deletion.
    globalThis.fetch = async () => ({
      ok: true,
      status: 200,
      json: async () => ({ data: { product: foundProduct } }),
    });
    assert.deepEqual(
      await shopify.fetchProductLookupByHandle('synthetic-lehenga', { fresh: true }),
      { status: 'unavailable' },
    );

    // Direct GID verification finds the variant (and its current handle)
    // even when the saved handle no longer resolves.
    globalThis.fetch = async (_url, options) => {
      const body = JSON.parse(options.body);
      assert.match(body.query, /node\(id:/);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            node: {
              __typename: 'ProductVariant',
              id: 'gid://shopify/ProductVariant/123',
              product: { id: 'gid://shopify/Product/1', handle: 'renamed-lehenga' },
            },
          },
        }),
      };
    };
    assert.deepEqual(
      await shopify.fetchVariantLookupById('gid://shopify/ProductVariant/123', { fresh: true }),
      {
        status: 'found',
        variantId: 'gid://shopify/ProductVariant/123',
        productId: 'gid://shopify/Product/1',
        productHandle: 'renamed-lehenga',
      },
    );
    // Preview/non-Shopify IDs cannot be verified and stay inconclusive.
    assert.deepEqual(
      await shopify.fetchVariantLookupById('gid://luxemia-preview/ProductVariant/123', { fresh: true }),
      { status: 'unavailable' },
    );

    // One batched nodes request verifies the whole bag's variant GIDs.
    let batchRequests = 0;
    globalThis.fetch = async (_url, options) => {
      batchRequests += 1;
      const body = JSON.parse(options.body);
      assert.match(body.query, /nodes\(ids:/);
      assert.deepEqual(body.variables.ids, [
        'gid://shopify/ProductVariant/123',
        'gid://shopify/ProductVariant/456',
        'gid://shopify/ProductVariant/789',
      ]);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          data: {
            nodes: [
              { __typename: 'ProductVariant', id: 'gid://shopify/ProductVariant/123', product: { id: 'gid://shopify/Product/1', handle: 'renamed-lehenga' } },
              null,
              { __typename: 'ProductVariant', id: 'gid://shopify/ProductVariant/789', product: { id: 'gid://shopify/Product/2', handle: 'live-lehenga' } },
            ],
          },
        }),
      };
    };
    const batch = await shopify.fetchVariantLookupByIds([
      'gid://shopify/ProductVariant/123',
      'gid://shopify/ProductVariant/456',
      '789',
      'gid://luxemia-preview/ProductVariant/999',
    ], { fresh: true });
    assert.equal(batchRequests, 1);
    assert.deepEqual(batch.get('gid://shopify/ProductVariant/123'), {
      status: 'found', variantId: 'gid://shopify/ProductVariant/123', productId: 'gid://shopify/Product/1', productHandle: 'renamed-lehenga',
    });
    assert.deepEqual(batch.get('gid://shopify/ProductVariant/456'), { status: 'not_found' });
    assert.equal(batch.get('789').status, 'found');
    assert.deepEqual(batch.get('gid://luxemia-preview/ProductVariant/999'), { status: 'unavailable' });

    // A bounded lookup that expires is `unavailable`, never `not_found`.
    globalThis.fetch = async (_url, options) => new Promise((_resolve, reject) => {
      options.signal.addEventListener('abort', () => reject(new Error('aborted')), { once: true });
    });
    assert.deepEqual(
      await shopify.fetchProductLookupByHandle('synthetic-lehenga', { fresh: true, timeoutMs: 5 }),
      { status: 'unavailable' },
    );
    assert.deepEqual(
      await shopify.fetchVariantLookupById('gid://shopify/ProductVariant/123', { fresh: true, timeoutMs: 5 }),
      { status: 'unavailable' },
    );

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
    // A handle miss only prunes when the stable variant GID is confirmed gone.
    async () => ({ status: 'not_found' }),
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

test('renamed handles keep verified lines and refresh the saved handle; truncated pages stay inconclusive without GID proof', async () => {
  const garment = { variantId: 'gid://shopify/ProductVariant/1', product: { node: { handle: 'old-handle-lehenga' } } };
  const dependentService = { variantId: 'gid://shopify/ProductVariant/service', product: { node: { handle: 'luxemia-tailoring-saree-finishing-add-ons' } } };
  const isDependent = (candidate, removedGarment) => candidate === dependentService && removedGarment.product.node.handle === 'old-handle-lehenga';
  const notFoundByHandle = async () => ({ status: 'not_found' });

  // Variant GID still exists under a new handle: keep line + dependent,
  // refresh only the saved handle.
  const renamed = await removeConfirmedStaleCartLines(
    [garment, dependentService],
    async (handle) => (handle === 'old-handle-lehenga'
      ? { status: 'not_found' }
      : { status: 'found', variantIds: ['gid://shopify/ProductVariant/service'] }),
    isDependent,
    async () => ({ status: 'found', productHandle: 'renamed-lehenga' }),
  );
  assert.equal(renamed.removed.length, 0);
  assert.equal(renamed.items[0].product.node.handle, 'renamed-lehenga');
  assert.equal(renamed.items[0].variantId, garment.variantId);
  assert.equal(renamed.items[1], dependentService);

  // Handle miss with an inconclusive GID check prunes nothing.
  const inconclusive = await removeConfirmedStaleCartLines(
    [garment],
    notFoundByHandle,
    isDependent,
    async () => ({ status: 'unavailable' }),
  );
  assert.deepEqual(inconclusive.items, [garment]);
  assert.deepEqual(inconclusive.removed, []);

  // Truncated first-100 page: absence alone never prunes; only direct GID
  // confirmation of deletion does.
  const truncatedLookup = async () => ({ status: 'found', variantIds: [], variantsTruncated: true });
  const truncatedKept = await removeConfirmedStaleCartLines(
    [garment],
    truncatedLookup,
    isDependent,
    async () => ({ status: 'unavailable' }),
  );
  assert.deepEqual(truncatedKept.items, [garment]);
  const truncatedGone = await removeConfirmedStaleCartLines(
    [garment],
    truncatedLookup,
    isDependent,
    async () => ({ status: 'not_found' }),
  );
  assert.deepEqual(truncatedGone.items, []);
  assert.deepEqual(truncatedGone.removed, [garment]);
});

test('a reused handle cannot prune a saved variant from the renamed original product', async () => {
  const saved = {
    variantId: 'gid://shopify/ProductVariant/1',
    product: { node: { handle: 'shared-lehenga', id: 'gid://shopify/Product/original' } },
  };
  // The old handle now belongs to a different product with a complete
  // variant list that does not contain the saved variant.
  const replacementLookup = async () => ({
    status: 'found',
    productId: 'gid://shopify/Product/replacement',
    variantIds: ['gid://shopify/ProductVariant/9'],
    variantsTruncated: false,
  });

  const verified = await removeConfirmedStaleCartLines(
    [saved], replacementLookup, () => false,
    async () => ({ status: 'found', productHandle: 'original-renamed-lehenga' }),
  );
  assert.equal(verified.removed.length, 0);
  assert.equal(verified.items[0].product.node.handle, 'original-renamed-lehenga');
  assert.equal(verified.items[0].variantId, saved.variantId);

  const inconclusive = await removeConfirmedStaleCartLines(
    [saved], replacementLookup, () => false,
    async () => ({ status: 'unavailable' }),
  );
  assert.deepEqual(inconclusive.items, [saved]);
  assert.deepEqual(inconclusive.removed, []);

  const confirmedGone = await removeConfirmedStaleCartLines(
    [saved], replacementLookup, () => false,
    async () => ({ status: 'not_found' }),
  );
  assert.deepEqual(confirmedGone.items, []);
  assert.deepEqual(confirmedGone.removed, [saved]);

  // Variant-only mode never performs full-product handle lookups.
  let handleLookups = 0;
  const variantOnly = await removeConfirmedStaleCartLines(
    [saved],
    async () => { handleLookups += 1; return { status: 'not_found' }; },
    () => false,
    async () => ({ status: 'found', productHandle: 'original-renamed-lehenga' }),
    { verifyVariantsOnly: true },
  );
  assert.equal(handleLookups, 0);
  assert.equal(variantOnly.items[0].product.node.handle, 'original-renamed-lehenga');
});

test('stale-bag lookups for distinct handles start together', async () => {
  const items = ['a-lehenga', 'b-lehenga', 'c-lehenga'].map((handle, index) => ({
    variantId: `gid://shopify/ProductVariant/${index + 1}`,
    product: { node: { handle } },
  }));
  const started = [];
  const resolvers = new Map();
  const pending = removeConfirmedStaleCartLines(
    items,
    (handle) => {
      started.push(handle);
      return new Promise((resolve) => resolvers.set(handle, resolve));
    },
    () => false,
  );
  // All distinct-handle requests are in flight before any resolves.
  assert.deepEqual([...started].sort(), ['a-lehenga', 'b-lehenga', 'c-lehenga']);
  for (const item of items) {
    resolvers.get(item.product.node.handle)({
      status: 'found',
      variantIds: [item.variantId],
    });
  }
  const result = await pending;
  assert.deepEqual(result.items, items);
  assert.deepEqual(result.removed, []);
});

test('multiline and headed Included Pieces values are returned whole without sentinels', () => {
  const headed = resolveIncludedPieces(
    null, [], '',
    '<h3>Included Pieces:</h3><ul><li>Kurta</li><li>Pants</li></ul>',
  );
  assert.ok(headed, 'headed list resolves');
  assert.match(headed, /Kurta/);
  assert.match(headed, /Pants/);
  assert.doesNotMatch(headed, /\uE000/);

  assert.equal(
    resolveIncludedPieces(null, [], '', '<p>Set Includes: Blouse<br>Skirt<br>Dupatta</p>'),
    'Blouse, Skirt, Dupatta',
  );
  assert.equal(
    resolveIncludedPieces(
      null, [], '',
      '<ul><li><strong>Set Includes:</strong> Blouse</li><li>Skirt</li><li>Dupatta</li><li><strong>Detailing and Color:</strong> Pink</li></ul>',
    ),
    'Blouse, Skirt, Dupatta',
  );

  // Sentence boundaries stop the value; unrelated sentences are not pieces.
  assert.equal(
    resolveIncludedPieces(null, [], '', '<p>Set Includes: Blouse. Dry clean only.</p>'),
    'Blouse',
  );
  // Nested containers do not flatten following fields into the value.
  assert.equal(
    resolveIncludedPieces(null, [], '', '<div><p>Set Includes: Kurta; Pants.</p><h3>Care</h3><p>Dry clean</p></div>'),
    'Kurta; Pants',
  );
  // Continuations stop at new fields and descriptive copy.
  assert.equal(
    resolveIncludedPieces(
      null, [], '',
      '<ul><li>Fabric: Silk.</li><li>Work: Embroidery Work.</li><li>Includes: Kurta, Pajama, Jacket.</li><li>Color choices: Teal Blue.</li><li>Long-sleeved kurta.</li></ul>',
    ),
    'Kurta, Pajama, Jacket',
  );
  assert.equal(
    resolveIncludedPieces(null, [], '', '<ul><li>Set Includes: Blouse</li><li>Care: Dry clean only</li><li>Follow the garment care label carefully</li></ul>'),
    'Blouse',
  );
  // Leaves nested in a container are still found, and sibling paragraph
  // continuations inside the container are collected.
  assert.equal(
    resolveIncludedPieces(null, [], '', '<div><p>Set Includes: Blouse</p><p>Skirt</p><p>Dupatta</p></div>'),
    'Blouse, Skirt, Dupatta',
  );
  assert.equal(
    resolveIncludedPieces(null, [], '', '<div><ul><li>Set Includes: Blouse</li><li>Skirt</li></ul></div>'),
    'Blouse, Skirt',
  );
  // Block sentinels must not break the Anarkali prose fallback.
  assert.equal(
    resolveIncludedPieces(null, [], '', '<p>Teal Anarkali gown set with palazzo and dupatta.<br>3 pieces.</p>'),
    'Anarkali gown, palazzo, and dupatta',
  );
});

test('checkout recovery holds the loading lock, bounds lookups and gates drawer auto-retry', () => {
  const read = (file) => readFileSync(path.join(root, file), 'utf8');
  const store = read('src/stores/cartStore.ts');
  const lockIndex = store.indexOf("set({ items, isLoading: true, checkoutReviewRequired: false })");
  const recoveryIndex = store.indexOf('removeConfirmedStaleCartLines(');
  assert.ok(lockIndex > 0 && recoveryIndex > lockIndex, 'loading lock is taken before preflight recovery');
  assert.match(store, /timeoutMs: CHECKOUT_PREFLIGHT_TIMEOUT_MS/);
  assert.match(store, /fetchVariantLookupByIds/);
  assert.doesNotMatch(store, /fetchProductLookupByHandle\(/, 'preflight must not fetch full product payloads per handle');
  assert.match(store, /checkoutReviewRequired: true/, 'pruning sets the review gate');
  const drawer = read('src/components/cart/CartDrawer.tsx');
  assert.match(drawer, /checkoutReviewRequired/, 'drawer auto-prepare respects the review gate');
  assert.match(drawer, /Your cart is empty[\s\S]{0,600}checkoutError/, 'empty-bag state shows the recovery notice');
  const hook = read('src/hooks/useShopifyProduct.ts');
  assert.ok(
    hook.indexOf('if (buildInitial)') < hook.indexOf('const fallback = localFallback'),
    'build-time record is checked before local fallbacks after a failed refresh',
  );
  assert.match(hook, /buildInitial && lookupStatus === 'unavailable'/, 'confirmed misses fall through to not-found handling');
  assert.match(hook, /clearTimeout\(retryTimer\)/, 'retry timer is cancelled on cleanup');
  assert.doesNotMatch(hook, /getInitialProduct\(handle\) \?\?/, 'local fallbacks are not preloaded before Shopify answers');
  const detail = read('src/pages/ProductDetail.tsx');
  assert.match(detail, /Product Temporarily Unavailable/);
  assert.match(detail, /retryLookup/, 'unavailable state offers a retry');
  const info = read('src/components/product/ProductInfo.tsx');
  assert.match(info, /handlePreviewJewelryOrder/, 'preview jewelry has its own order handler');
  assert.match(info, /Order via WhatsApp/, 'preview jewelry CTA is labeled for WhatsApp ordering');
  const jewelryHandler = info.slice(info.indexOf('const handlePreviewJewelryOrder'), info.indexOf('const handlePreviewBridalOrder'));
  assert.doesNotMatch(jewelryHandler, /Selected Size|bridal order/i, 'jewelry order omits size and bridal copy');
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
