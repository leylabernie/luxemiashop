const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { readFileSync } = require('node:fs');

const root = path.resolve(__dirname, '..');

test('shipping source of truth keeps destination rates separate from timing', async () => {
  const { SHIPPING_COUNTRIES, US_STANDARD_SHIPPING_RATE, US_FREE_SHIPPING_THRESHOLD } =
    await import(path.join(root, 'src/config/shippingPolicy.ts'));

  assert.deepEqual(SHIPPING_COUNTRIES, ['US', 'CA', 'GB', 'AU', 'NZ', 'ZA', 'MU']);
  assert.equal(US_STANDARD_SHIPPING_RATE, 14.99);
  assert.equal(US_FREE_SHIPPING_THRESHOLD, 150);
});

test('U.S. handling and method-specific transit notices follow the approved model', async () => {
  const {
    usDeliveryWindowNotice,
    US_HANDLING_MIN_DAYS,
    US_HANDLING_MAX_DAYS,
    US_READY_STOCK_DISPATCH_MIN_DAYS,
    US_READY_STOCK_DISPATCH_MAX_DAYS,
    US_STANDARD_TRANSIT_MIN_DAYS,
    US_STANDARD_TRANSIT_MAX_DAYS,
    READY_TO_SHIP_DISPATCH_NOTICE,
    SHIPPING_TIMING_NOTICE,
    alterationShippingTimingNotice,
  } = await import(path.join(root, 'src/config/shippingPolicy.ts'));

  assert.equal(US_HANDLING_MIN_DAYS, 0);
  assert.equal(US_HANDLING_MAX_DAYS, 3);
  assert.equal(US_READY_STOCK_DISPATCH_MIN_DAYS, 0);
  assert.equal(US_READY_STOCK_DISPATCH_MAX_DAYS, 0);
  assert.equal(US_STANDARD_TRANSIT_MIN_DAYS, 5);
  assert.equal(US_STANDARD_TRANSIT_MAX_DAYS, 7);

  assert.match(READY_TO_SHIP_DISPATCH_NOTICE, /stocked; ready-made sizes dispatch promptly after our 3-Point Quality Assurance Check/);
  assert.doesNotMatch(READY_TO_SHIP_DISPATCH_NOTICE, /\d+\s+(?:business\s+)?days?/i);
  assert.match(SHIPPING_TIMING_NOTICE, /5–7 business days to US\/UK\/CA via DHL\/FedEx/);
  assert.match(SHIPPING_TIMING_NOTICE, /Other shipping methods and rates, if available/);
  assert.match(SHIPPING_TIMING_NOTICE, /Custom stitching delivery: 15–18 business days total/);
  assert.match(SHIPPING_TIMING_NOTICE, /15–18 business days total/);
  assert.match(SHIPPING_TIMING_NOTICE, /estimate, not a guarantee/);

  // Listing-level ships-within metadata is deliberately not published as a
  // dispatch or arrival promise unless the owner confirms that commitment.
  const withLegacyMetadata = usDeliveryWindowNotice({ shipsWithinDays: 3 });
  const withoutMetadata = usDeliveryWindowNotice();
  assert.equal(withLegacyMetadata, withoutMetadata);
  assert.match(withLegacyMetadata, /dispatch promptly after our 3-Point Quality Assurance Check/);
  assert.match(withLegacyMetadata, /5–7 business days to US\/UK\/CA via DHL\/FedEx/);
  assert.match(withLegacyMetadata, /Other shipping methods and rates, if available/);
  assert.doesNotMatch(withLegacyMetadata, /6–9 business days|8–12 business days/);

  const custom = alterationShippingTimingNotice();
  assert.match(custom, /Custom stitching delivery: 15–18 business days total/);
  assert.match(custom, /15–18 business days total/);
  assert.match(custom, /Dates are estimates, not guarantees/);

  const confirmFirst = usDeliveryWindowNotice({ confirmAvailability: true });
  assert.match(confirmFirst, /Confirm size and availability before ordering/);
  assert.match(usDeliveryWindowNotice({ isMadeToOrder: true }), /15–18 business days total/);
});

test('product cards do not expose listing-level dispatch promises from legacy metadata', () => {
  const source = readFileSync(path.join(root, 'src/components/ui/ProductCard.tsx'), 'utf8');
  assert.doesNotMatch(source, /shipBy|getProductShipsWithin|shipsWithin/);
});
