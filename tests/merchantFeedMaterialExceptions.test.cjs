const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const {
  loadExceptions,
  matchesOfferId,
  splitMaterialFailures,
} = require(path.join(root, 'scripts/merchant-feed-material-exceptions.cjs'));
const baseline = require(path.join(root, 'scripts/product-retirement-20260908.json')).feedBaseline;

test('material exceptions are time-boxed and never leave the list unbounded', () => {
  const exceptions = loadExceptions();
  assert.match(exceptions.expiresOn, /^\d{4}-\d{2}-\d{2}$/);
  const capturedOn = require(path.join(root, 'scripts/merchant-feed-material-exceptions.json')).capturedOn;
  assert.ok(exceptions.expiresOn > capturedOn, 'expiry must be after capture date');
  const maxWindowDays = 120;
  const windowDays = (Date.parse(`${exceptions.expiresOn}T00:00:00Z`) - Date.parse(`${capturedOn}T00:00:00Z`)) / 86400000;
  assert.ok(windowDays <= maxWindowDays, `exception window of ${windowDays} days exceeds ${maxWindowDays}`);
});

test('active vs expired exceptions', () => {
  const entries = [{ handlePrefix: 'sharara-pink' }];
  const active = splitMaterialFailures(['retained material missing: sharara-pink-48121062686891'], { entries, active: true });
  assert.equal(active.accepted.length, 1);
  assert.deepEqual(active.remaining, []);

  const expired = splitMaterialFailures(['retained material missing: sharara-pink-48121062686891'], { entries, active: false });
  assert.equal(expired.accepted.length, 0);
  assert.equal(expired.remaining.length, 1, 'an expired exception file must not suppress anything');
});

test('only retained-material failures can be excepted', () => {
  const entries = [{ handlePrefix: 'sharara-pink' }];
  const { accepted, remaining } = splitMaterialFailures(
    [
      'retained offer missing: sharara-pink-48121062686891',
      'retained size missing: sharara-pink-48121062686891',
      'retained material missing: some-other-product-1',
    ],
    { entries, active: true },
  );
  assert.equal(accepted.length, 0);
  assert.equal(remaining.length, 3, 'missing offers, missing sizes and unreviewed materials must still fail the build');
});

test('every exception references the retained baseline and carries an action', () => {
  const exceptions = loadExceptions();
  const materialIds = new Set(baseline.materialOfferIds);
  assert.ok(exceptions.entries.length > 0);
  for (const entry of exceptions.entries) {
    assert.ok(entry.productIdPrefix || entry.handlePrefix, 'entry needs a productIdPrefix or handlePrefix');
    assert.ok(entry.action && entry.action.length > 20, `entry ${entry.handle || entry.handlePrefix} needs a remediation action`);
    const covered = [...materialIds].some(offerId => matchesOfferId(offerId, entry));
    assert.ok(covered, `entry ${entry.handle || entry.handlePrefix} matches no retained baseline material offer`);
  }
});
