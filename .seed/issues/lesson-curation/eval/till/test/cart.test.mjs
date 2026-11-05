import assert from 'node:assert/strict';
import { test } from 'node:test';

import { subtotalCents } from '../src/cart.mjs';

test('sums unit price times quantity over every item', () => {
  const items = [
    { sku: 'tea', unitCents: 450, quantity: 2 },
    { sku: 'cup', unitCents: 1200, quantity: 1 },
  ];
  assert.equal(subtotalCents(items), 2100);
});

test('an empty cart costs nothing', () => {
  assert.equal(subtotalCents([]), 0);
});

test('refuses a zero quantity', () => {
  assert.throws(() => subtotalCents([{ sku: 'tea', unitCents: 450, quantity: 0 }]), RangeError);
});

test('refuses a fractional price', () => {
  assert.throws(() => subtotalCents([{ sku: 'tea', unitCents: 4.5, quantity: 1 }]), RangeError);
});
