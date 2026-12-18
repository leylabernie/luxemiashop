#!/usr/bin/env node

/**
 * Keep the storefront's critical path aligned with the current homepage hero.
 * The same script runs before Vite and after prerendering: source patches are
 * idempotent, and built homepage product schema is reduced to a compact
 * discovery list instead of repeating full shipping policy data for every
 * featured product.
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE_URL = 'https://luxemia.shop';

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), 'utf8');
}

function write(relativePath, value) {
  fs.writeFileSync(path.join(ROOT, relativePath), value, 'utf8');
}

function replaceOnce(relativePath, before, after, label) {
  const source = read(relativePath);
  if (source.includes(after)) return false;
  if (!source.includes(before)) {
    throw new Error(`[storefront-performance] ${label} source pattern was not found in ${relativePath}.`);
  }
  write(relativePath, source.replace(before, after));
  return true;
}

function patchSource() {
  let changes = 0;

  changes += Number(replaceOnce(
    'src/pages/Index.tsx',
    `                  loading="eager"\n                  decoding="async"\n                  className="h-full w-full object-cover object-top"`,
    `                  loading="lazy"\n                  fetchPriority="low"\n                  decoding="async"\n                  className="h-full w-full object-cover object-top"`,
    'below-fold homepage image priority',
  ));

  changes += Number(replaceOnce(
    'src/hooks/useShopifyProducts.ts',
    'export const useShopifyProducts = (category?: string, revalidate = false) => {',
    'export const useShopifyProducts = (category?: string, revalidate = false, storefrontQuery?: string) => {',
    'query-aware product hook signature',
  ));

  return changes;
}

function compactHomepageProductSchema(html) {
  let compacted = 0;
  const scriptPattern = /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;

  const output = html.replace(scriptPattern, (full, body) => {
    let parsed;
    try {
      parsed = JSON.parse(String(body).trim());
    } catch {
      return full;
    }

    if (parsed?.['@id'] !== `${SITE_URL}/#products` || parsed?.['@type'] !== 'ItemList') {
      return full;
    }

    const compactItems = (Array.isArray(parsed.itemListElement) ? parsed.itemListElement : [])
      .slice(0, 6)
      .map((entry, index) => {
        const product = entry?.item || {};
        const url = product.url || entry?.url;
        const name = product.name || entry?.name;
        if (!url || !name) return null;

        const item = {
          '@type': 'ListItem',
          position: index + 1,
          url,
          name,
        };
        if (typeof product.image === 'string' && product.image.startsWith('https://')) {
          item.image = product.image;
        }
        return item;
      })
      .filter(Boolean);

    const compactSchema = {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      '@id': `${SITE_URL}/#products`,
      name: parsed.name || 'LuxeMia Collection',
      url: parsed.url || `${SITE_URL}/`,
      numberOfItems: compactItems.length,
      itemListElement: compactItems,
    };

    compacted += 1;
    return `<script type="application/ld+json" data-performance-compact>${JSON.stringify(compactSchema)}</script>`;
  });

  return { output, compacted };
}

function patchBuiltHomepage() {
  const candidates = ['dist/index.html', 'dist/_prerender/index.html'];
  const results = [];

  for (const relativePath of candidates) {
    const absolutePath = path.join(ROOT, relativePath);
    if (!fs.existsSync(absolutePath)) continue;

    const before = fs.readFileSync(absolutePath, 'utf8');
    let after = before;

    const compacted = compactHomepageProductSchema(after);
    after = compacted.output;

    if (after !== before) fs.writeFileSync(absolutePath, after, 'utf8');
    results.push({
      relativePath,
      beforeBytes: Buffer.byteLength(before),
      afterBytes: Buffer.byteLength(after),
      compacted: compacted.compacted,
    });
  }

  return results;
}

const sourceChanges = patchSource();
const builtResults = patchBuiltHomepage();

for (const result of builtResults) {
  console.log(
    `[storefront-performance] ${result.relativePath}: ${result.beforeBytes} -> ${result.afterBytes} bytes; compact schemas ${result.compacted}.`,
  );
}

console.log(
  `[storefront-performance] OK — ${sourceChanges} source patch(es) applied; ` +
  `${builtResults.length} built homepage file(s) inspected.`,
);
