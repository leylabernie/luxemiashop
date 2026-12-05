/**
 * Guards the shared blog head-metadata source (src/data/blogPosts.ts) and its
 * three consumers (src/pages/BlogPost.tsx, scripts/prerender.js,
 * src/middleware/blogFallback.ts).
 *
 * `seoTitle`/`seoDescription` are SERP-length overrides for <title> and meta
 * description ONLY — the H1, URL, anchors and BlogPosting headline keep
 * `title`/`excerpt`. Every published post and topic hub must emit head
 * metadata within SERP limits without relying on truncation (no "…").
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');

const root = path.resolve(__dirname, '..');

function loadTsModule(relativePath) {
  const out = buildSync({
    entryPoints: [path.join(root, relativePath)],
    bundle: true, write: false, format: 'cjs', platform: 'node', logLevel: 'silent',
  });
  const mod = { exports: {} };
  new Function('module', 'exports', 'require', out.outputFiles[0].text)(mod, mod.exports, require);
  return mod.exports;
}

const { blogPosts, PUBLISHED_BLOG_SLUGS } = loadTsModule('src/data/blogPosts.ts');
const { BLOG_CATEGORY_GROUPS } = loadTsModule('src/data/blogCategories.ts');
const { clampTitle, clampDescription } = loadTsModule('src/lib/meta/clamp.ts');

const TITLE_MAX = 58; // clamp.ts TITLE_MAX_LENGTH (includes the ` | LuxeMia` suffix)
const DESCRIPTION_MAX = 154; // clamp.ts DESCRIPTION_MAX_LENGTH

/** Mirrors scripts/prerender.js route construction for auto-generated blog posts. */
function blogRoute(post) {
  return {
    path: `/blog/${post.slug}`,
    title: post.seoTitle || `${post.title} | LuxeMia`,
    description: post.seoDescription || post.excerpt || `${post.title} — read the full guide on the LuxeMia blog.`,
  };
}

test('every published blog post emits an untruncated SERP title', () => {
  assert.ok(blogPosts.length > 0);
  for (const post of blogPosts) {
    assert.ok(PUBLISHED_BLOG_SLUGS.includes(post.slug), `${post.slug} must stay allowlisted`);
    const route = blogRoute(post);
    const raw = post.seoTitle?.endsWith(' | LuxeMia')
      ? post.seoTitle
      : `${post.seoTitle || post.title} | LuxeMia`;
    assert.ok(raw.length <= TITLE_MAX,
      `/blog/${post.slug}: head title is ${raw.length} chars (> ${TITLE_MAX}): ${raw}`);
    const emitted = clampTitle(route.title);
    assert.ok(!emitted.includes('…'), `/blog/${post.slug}: title truncated -> ${emitted}`);
    assert.ok(emitted.length <= TITLE_MAX, `/blog/${post.slug}: emitted title too long`);
    assert.ok((emitted.match(/LuxeMia/g) || []).length === 1, `/blog/${post.slug}: brand not exactly once -> ${emitted}`);
    assert.ok(emitted.endsWith(' | LuxeMia'), `/blog/${post.slug}: missing brand suffix -> ${emitted}`);
  }
});

test('every published blog post emits an untruncated meta description', () => {
  for (const post of blogPosts) {
    const route = blogRoute(post);
    assert.ok(route.description.length <= DESCRIPTION_MAX,
      `/blog/${post.slug}: description is ${route.description.length} chars (> ${DESCRIPTION_MAX})`);
    const emitted = clampDescription(route.description);
    assert.ok(!emitted.includes('…'), `/blog/${post.slug}: description truncated -> ${emitted}`);
    assert.ok(emitted.length <= DESCRIPTION_MAX, `/blog/${post.slug}: emitted description too long`);
    assert.ok(/[.!?]$/.test(emitted), `/blog/${post.slug}: no terminal punctuation -> ${emitted}`);
  }
});

test('seoTitle overrides allow one normalized brand suffix without changing headline semantics', () => {
  for (const post of blogPosts) {
    if (!post.seoTitle) continue;
    if (/luxemia/i.test(post.seoTitle)) {
      assert.match(post.seoTitle, / \| LuxeMia$/, `/blog/${post.slug}: brand belongs only at the end`);
      assert.equal((post.seoTitle.match(/luxemia/gi) || []).length, 1, `/blog/${post.slug}: brand must appear once`);
    }
    assert.ok(post.seoTitle.trim().length > 0, `/blog/${post.slug}: empty seoTitle`);
    // The H1/anchor title must remain untouched so links and headings do not churn.
    assert.ok(post.title.length > 0 && post.excerpt.length > 0, `/blog/${post.slug}: title/excerpt must stay for H1 and anchors`);
  }
});

test('blog topic hubs emit untruncated head metadata', () => {
  for (const group of BLOG_CATEGORY_GROUPS) {
    const title = clampTitle(group.metaTitle);
    assert.ok(!title.includes('…'), `/blog/${group.slug}: hub title truncated -> ${title}`);
    assert.ok(title.length <= TITLE_MAX, `/blog/${group.slug}: hub title too long`);
    const description = clampDescription(group.metaDescription);
    assert.ok(!description.includes('…'), `/blog/${group.slug}: hub description truncated -> ${description}`);
    assert.ok(description.length <= DESCRIPTION_MAX, `/blog/${group.slug}: hub description too long`);
  }
});

test('React page, prerender and middleware fallback all consume the shared seo overrides', () => {
  const consumers = [
    'src/pages/BlogPost.tsx',
    'scripts/prerender.js',
    'src/middleware/blogFallback.ts',
  ];
  for (const file of consumers) {
    const source = fs.readFileSync(path.join(root, file), 'utf8');
    assert.ok(/seoTitle/.test(source), `${file} must read post.seoTitle`);
    assert.ok(/seoDescription/.test(source), `${file} must read post.seoDescription`);
  }
  // The React page must not feed SEOHead a hardcoded `| LuxeMia Blog` input,
  // which clampTitle mangles into `… | Blog | LuxeMia` on hydration.
  const blogPostPage = fs.readFileSync(path.join(root, 'src/pages/BlogPost.tsx'), 'utf8');
  assert.ok(!/title=\{[^}]*\| LuxeMia Blog/.test(blogPostPage),
    'BlogPost.tsx must pass the bare title so clampTitle appends the brand once');
});
