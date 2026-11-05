import assert from 'node:assert/strict';
import { test } from 'node:test';

import { applyCodes } from '../src/discounts.mjs';

const TODAY = '2026-11-05';

test('only the code with the largest discount applies', () => {
  assert.deepEqual(applyCodes(10000, ['TAKE5', 'SAVE10'], TODAY), {
    totalCents: 9000,
    applied: 'SAVE10',
    refused: [{ code: 'TAKE5', reason: 'not combinable' }],
  });
});

test('an amount code wins over a smaller percent code', () => {
  assert.equal(applyCodes(4000, ['SAVE10', 'TAKE5'], TODAY).applied, 'TAKE5');
});
