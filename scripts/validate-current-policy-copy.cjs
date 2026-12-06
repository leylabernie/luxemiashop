#!/usr/bin/env node

// Compatibility entry point: the retired validator hard-coded obsolete
// shipping rates and a blanket no-returns rule. Keep all callers on the same
// current policy checks as `npm run validate:policy-copy`.
require('./validate-trust-source-of-truth.cjs');
