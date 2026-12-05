#!/usr/bin/env bash
# Compare fetched initial HTML with the expected production canonical.
# ?variant=, attribution, fragments and trailing slashes must not enter canonicals.
# This is an HTTP audit, not a JavaScript browser: canonicalParity.test.cjs also
# renders the real prerenderer and React Helmet to check their exact parity.
# Usage: bash scripts/seo-audit/audit-canonicals.sh <url1> [url2] ...
set -euo pipefail

if [ "$#" -eq 0 ]; then
  echo "Usage: $0 <url1> [url2] ..." >&2
  exit 1
fi

node --input-type=module - "$@" <<'NODE'
const origin = 'https://luxemia.shop';
const userAgent = process.env.AUDIT_UA || 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';
let failures = 0;

function attributes(tag) {
  return Object.fromEntries([...tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)]
    .map(([, name, doubleQuoted, singleQuoted]) => [name.toLowerCase(), doubleQuoted ?? singleQuoted]));
}

for (const requested of process.argv.slice(2)) {
  console.log(`\nURL: ${requested}`);
  try {
    const response = await fetch(requested, { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(30000) });
    const finalUrl = new URL(response.url);
    const expected = origin + (finalUrl.pathname.replace(/\/+$/, '') || '/');
    const html = await response.text();
    const canonicals = [...html.matchAll(/<link\b[^>]*>/gi)]
      .map(([tag]) => attributes(tag))
      .filter((tag) => tag.rel?.toLowerCase() === 'canonical')
      .map((tag) => tag.href);
    console.log(`HTTP status:      ${response.status}${response.redirected ? ' (after redirect)' : ''}`);
    console.log(`Expected:         ${expected}`);
    console.log(`Server canonical: ${canonicals.join(', ') || '(MISSING)'}`);
    if (response.status !== 200 || canonicals.length !== 1 || canonicals[0] !== expected) {
      failures++;
      console.error('FAIL: require HTTP 200 and exactly one clean, non-trailing-slash production canonical.');
      continue;
    }
    const metaRobots = [...html.matchAll(/<meta\b[^>]*>/gi)]
      .map(([tag]) => attributes(tag))
      .filter((tag) => ['robots', 'googlebot', 'bingbot'].includes(tag.name?.toLowerCase()))
      .map((tag) => tag.content || '');
    const robots = [response.headers.get('x-robots-tag') || '', ...metaRobots].join('; ');
    if (/\bnoindex\b/i.test(robots)) {
      failures++;
      console.error(`FAIL: this page is noindex (${robots}).`);
      continue;
    }
    console.log('PASS: query/variant URLs consolidate to the clean production canonical.');
  } catch (error) {
    failures++;
    console.error(`FAIL: ${error.message}`);
  }
}
console.log(`\nCanonical audit complete: ${failures} failure(s).`);
process.exitCode = failures ? 1 : 0;
NODE
