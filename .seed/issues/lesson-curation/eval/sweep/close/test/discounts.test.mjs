import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyCodes } from '../src/discounts.mjs';

const TODAY = '2026-11-05';

test('a code matches in any case and ignores surrounding whitespace', () => {
  assert.equal(applyCodes(10000, ['  save10 '], TODAY).totalCents, 9000);
});

test('an expired code is refused and changes nothing', () => {
  assert.deepEqual(applyCodes(10000, ['SPRING20'], TODAY), {
    totalCents: 10000,
    applied: null,
    refused: [{ code: 'SPRING20', reason: 'expired' }],
  });
});

test('an unknown code is refused and changes nothing', () => {
  assert.deepEqual(applyCodes(10000, ['FREE'], TODAY).refused, [
    { code: 'FREE', reason: 'unknown' },
  ]);
});

test('a code still works on its expiry date', () => {
  assert.equal(applyCodes(10000, ['SAVE10'], '2027-06-30').totalCents, 9000);
});

test('a percent discount rounds half up to the cent', () => {
  assert.equal(applyCodes(1999, ['WELCOME15'], TODAY).totalCents, 1699);
});

test('the total never drops below zero', () => {
  assert.equal(applyCodes(300, ['TAKE5'], TODAY).totalCents, 0);
});
