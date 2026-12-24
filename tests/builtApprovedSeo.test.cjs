const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const titleHtml = 'Indian Wedding Lehengas &amp; Sarees Online USA | LuxeMia.shop';
const descriptionHtml = 'Shop ready-to-ship Indian wedding outfits, bridal lehengas, sarees, suits &amp; sherwanis in the USA. Fast 5–7 day delivery, sizes XS–XXL &amp; Custom Fit.';

function fixture() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'luxemia-built-seo-'));
  fs.mkdirSync(path.join(directory, 'scripts'), { recursive: true });
  fs.mkdirSync(path.join(directory, 'dist', '_prerender'), { recursive: true });
  fs.copyFileSync(
    path.join(root, 'scripts/finalize-built-approved-seo.cjs'),
    path.join(directory, 'scripts/finalize-built-approved-seo.cjs'),
  );
  const html = `<!doctype html><html><head>
<title>old</title>
<meta name="title" content="old" />
<meta name="description" content="old" />
<meta property="og:title" content="old" />
<meta property="og:description" content="old" />
<meta name="twitter:title" content="old" />
<meta name="twitter:description" content="old" />
</head><body>LuxeMia</body></html>`;
  for (const file of ['dist/index.html', 'dist/_prerender/index.html']) {
    fs.writeFileSync(path.join(directory, file), html);
  }
  return directory;
}

function run(directory) {
  execFileSync(process.execPath, [path.join(directory, 'scripts/finalize-built-approved-seo.cjs')], {
    cwd: directory,
    stdio: 'pipe',
  });
}

test('built approved SEO finalizer escapes and writes every homepage metadata field idempotently', () => {
  const directory = fixture();
  try {
    run(directory);
    const files = ['dist/index.html', 'dist/_prerender/index.html'].map(file => path.join(directory, file));
    const first = files.map(file => fs.readFileSync(file, 'utf8'));
    for (const html of first) {
      assert.ok(html.includes(`<title>${titleHtml}</title>`));
      for (const [attribute, name] of [
        ['name', 'title'], ['name', 'description'], ['property', 'og:title'],
        ['property', 'og:description'], ['name', 'twitter:title'], ['name', 'twitter:description'],
      ]) {
        const content = name.endsWith('title') || name === 'title' ? titleHtml : descriptionHtml;
        assert.ok(html.includes(`<meta ${attribute}="${name}" content="${content}" />`), `${name} metadata`);
      }
    }
    run(directory);
    assert.deepEqual(files.map(file => fs.readFileSync(file, 'utf8')), first);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('built approved SEO finalizer refuses to publish incomplete homepage output', () => {
  const directory = fixture();
  try {
    fs.rmSync(path.join(directory, 'dist/_prerender/index.html'));
    assert.throws(() => run(directory), /Missing homepage output/);
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});
