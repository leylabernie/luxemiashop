const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('esbuild');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const { HelmetProvider } = require('react-helmet-async');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

async function load(entry) {
  const { outputFiles } = await build({
    entryPoints: [path.join(root, entry)], bundle: true, write: false,
    platform: 'node', format: 'cjs', packages: 'external', jsx: 'automatic',
    alias: { '@': path.join(root, 'src') },
  });
  const module = { exports: {} };
  new Function('require', 'module', 'exports', outputFiles[0].text)(require, module, module.exports);
  return module.exports;
}

function renderSeo(props) {
  const SEOHead = requireSeoHead;
  const helmet = {};
  renderToStaticMarkup(React.createElement(HelmetProvider, { context: helmet },
    React.createElement(SEOHead, props)));
  const html = helmet.helmet.script.toString();
  return [...html.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => JSON.parse(match[1]));
}

let requireSeoHead;

test('SEOHead emits a FAQPage for the answers a page already renders', async () => {
  requireSeoHead = (await load('src/components/seo/SEOHead.tsx')).default;
  const nodes = renderSeo({
    title: 'Fixture', canonical: 'https://luxemia.shop/alterations', type: 'website',
    faqs: [{ question: 'How much seam allowance?', answer: '2 inches where construction permits.' }],
  });
  const faqPage = nodes.find((node) => node['@type'] === 'FAQPage');
  assert.ok(faqPage, 'SEOHead must emit FAQPage when faqs are supplied');
  assert.equal(faqPage.mainEntity[0].name, 'How much seam allowance?');
  assert.equal(faqPage.mainEntity[0].acceptedAnswer.text, '2 inches where construction permits.');
});

test('no page passes an unsupported jsonLd prop to SEOHead', () => {
  const pagesDir = path.join(root, 'src/pages');
  const offenders = [];
  for (const file of fs.readdirSync(pagesDir)) {
    if (!file.endsWith('.tsx')) continue;
    const source = read(path.join('src/pages', file));
    if (/<SEOHead[\s\S]*?\bjsonLd=/.test(source)) offenders.push(file);
  }
  assert.deepEqual(offenders, [], 'jsonLd is not a SEOHead prop; pass faqs or additionalSchemas instead');
});

test('the alterations page keeps its FAQ answers in structured data', () => {
  const source = read('src/pages/Alterations.tsx');
  assert.match(source, /faqs=\{ALTERATIONS_FAQS\.map/);
  assert.doesNotMatch(source, /jsonLd=\{?\[?ALTERATIONS_FAQ_SCHEMA/);
  assert.doesNotMatch(source, /'@type': 'FAQPage'/, 'the page must not build a second, dropped FAQPage');
  // The prerendered HTML is stripped of data-prerender-schema scripts on hydration,
  // so the answers must be re-emitted by React after mount.
  assert.match(read('src/main.tsx'), /script\[data-prerender-schema\]/);
});
