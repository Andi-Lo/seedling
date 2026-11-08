/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCloseLessons, shownIn, verdictsIn } from './verdicts.mjs';

const A = 'aaaaaaaa-0000-4000-8000-000000000000';
const B = 'bbbbbbbb-0000-4000-8000-000000000000';
const B2 = 'b2b2b2b2-0000-4000-8000-000000000000';
const C = 'cccccccc-0000-4000-8000-000000000000';

const entries = [
  { id: A, chain: [A], type: 'gotcha', feature: 'demo', content: 'When: a. Do: b.' },
  { id: B2, chain: [B, B2], type: 'gotcha', feature: 'demo', content: 'When: c. Do: d.' },
  { id: C, chain: [C], type: 'gotcha', feature: 'demo', content: 'When: e. Do: f.' },
];

test('verdict lines and shown trailers are read from text', () => {
  const text = [
    '- Lesson aaaaaaaa applied: the box exists.',
    '- Lesson bbbbbbbb wrong: the file moved.',
    '- Lesson cccccccc mentioned in passing.',
    'Lessons-shown: aaaaaaaa bbbbbbbb',
  ].join('\n');
  assert.deepEqual(verdictsIn(text), [
    { id8: 'aaaaaaaa', verdict: 'applied' },
    { id8: 'bbbbbbbb', verdict: 'wrong' },
  ]);
  assert.deepEqual(shownIn(text), ['aaaaaaaa', 'bbbbbbbb']);
});

test('close names the Shown lessons, lists those without a verdict, and flags the wrong ones', () => {
  const plan = planCloseLessons({
    entries,
    shownIds: [A, B, C],
    issueText: '- Lesson aaaaaaaa applied: ok.\n- Lesson bbbbbbbb wrong: the file moved.',
  });
  assert.deepEqual(plan.trailer, ['aaaaaaaa', 'b2b2b2b2', 'cccccccc']);
  assert.deepEqual(
    plan.missing.map((entry) => entry.id),
    [C],
  );
  assert.deepEqual(
    plan.wrong.map((entry) => entry.id),
    [B2],
  );
});

test('a shown lesson retracted since drops out, and no showing means an empty plan', () => {
  const gone = 'dddddddd-0000-4000-8000-000000000000';
  assert.deepEqual(planCloseLessons({ entries, shownIds: [gone], issueText: '' }), {
    trailer: [],
    missing: [],
    wrong: [],
  });
});
