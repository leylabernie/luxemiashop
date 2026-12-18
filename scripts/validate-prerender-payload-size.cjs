#!/usr/bin/env node
'use strict';

const path = require('node:path');
const {
  MAX_COMPACT_HTML_BYTES,
  validateCompactPrerenderOutputs,
} = require('../src/lib/prerenderPayloadPolicy.cjs');

const prerenderDir = process.argv[2] || path.resolve(__dirname, '../dist/_prerender');
try {
  const results = validateCompactPrerenderOutputs(prerenderDir);
  for (const { routePath, bytes } of results) {
    console.log(`[prerender-size] ${routePath}: ${bytes} / ${MAX_COMPACT_HTML_BYTES} bytes`);
  }
} catch (error) {
  console.error(`[prerender-size] ${error.message}`);
  process.exit(1);
}
