#!/usr/bin/env node

const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const replacements = [
  [
    'Standard shipping is $12 for orders below $150 and free at $150 and above.',
    'U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
  ],
  [
    'U.S. shipping is $12 below $150 and free at $150 and above.',
    'U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
  ],
  [
    '$12 below $150 and free at $150+',
    '$14.99 below $150; orders at $150+ may qualify for free standard shipping',
  ],
  [
    'Free U.S. shipping is available at $150 and above, with $12 flat-rate shipping below $150.',
    'U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
  ],
  [
    'Free U.S. standard shipping applies at $150 and above; shipping is $12 below that threshold.',
    'U.S. Standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout.',
  ],
  [
    'Free U.S. shipping applies at $150 and above.',
    'U.S. orders of $150+ after discounts may qualify for free standard shipping; checkout confirms final eligibility and shipping rates.',
  ],
  [
    'Free shipping at $150 and above; $12 below. Tracking after dispatch.',
    'U.S. standard shipping is $14.99 below $150; orders at $150+ after discounts may qualify for free standard shipping, with eligibility confirmed at checkout. Tracking follows dispatch.',
  ],
  [
    'U.S. standard shipping is free when the checkout subtotal after discounts is $150 or more and costs $14.99 below $150.',
    'U.S. standard shipping is free when the checkout subtotal after discounts is $150 or more and costs $14.99 below $150.',
  ],
];

let changedFiles = 0;
for (const relativePath of [
  'index.html',
  'src/lib/schema.ts',
  'scripts/prerender.js',
]) {
  const absolutePath = path.join(root, relativePath);
  let source = fs.readFileSync(absolutePath, 'utf8');
  const original = source;
  for (const [from, to] of replacements) source = source.split(from).join(to);
  if (source !== original) {
    fs.writeFileSync(absolutePath, source, 'utf8');
    changedFiles += 1;
  }
}

console.log(`[route-shipping-final] Removed hybrid legacy shipping fragments from ${changedFiles} source surfaces.`);
