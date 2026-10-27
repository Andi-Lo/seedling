/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  CONSOLIDATE_HINT,
  DIGEST_BYTE_ANCHOR,
  DIGEST_LINE_ANCHOR,
  buildDigest,
  formatDigest,
} from './digest.mjs';
import { GLOBAL_FEATURE } from './log/log-validation.mjs';

function lesson(overrides = {}) {
  return {
    id: randomUUID(),
    ts: '2026-08-20T12:00:00.000Z',
    type: 'mistake',
    content: 'ran the destructive script without checking the flag first',
    feature: 'agent-memory',
    ...overrides,
  };
}

function supersede(overrides = {}) {
  return {
    id: randomUUID(),
    ts: '2026-08-21T12:00:00.000Z',
    type: 'supersede',
    content: 'corrected lesson content',
    ...overrides,
  };
}

function tombstone(overrides = {}) {
  return {
    id: randomUUID(),
    ts: '2026-08-21T12:00:00.000Z',
    type: 'tombstone',
    ...overrides,
  };
}

function line(record) {
  return JSON.stringify(record);
}

function shuffled(array) {
  // Deterministic "scramble" — reverse plus an interleave, not a random shuffle, so the test is
  // reproducible while still not matching either sorted order.
  const reversed = [...array].reverse();
  return reversed.filter((_, i) => i % 2 === 0).concat(reversed.filter((_, i) => i % 2 === 1));
}

// --- Feature filtering -----------------------------------------------------------------------

test('only lessons matching the feature filter surface', () => {
  const a = lesson({ feature: 'agent-memory', content: 'a' });
  const b = lesson({ feature: 'other-feature', content: 'b' });
  const log = [line(a), line(b)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['a'],
  );
});

test('a lesson tagged with the global feature surfaces in every digest', () => {
  const global = lesson({ feature: GLOBAL_FEATURE, content: 'global' });
  const scoped = lesson({ feature: 'other-feature', content: 'scoped elsewhere' });
  const log = [line(global), line(scoped)].join('\n');

  for (const feature of ['agent-memory', 'some-other-feature']) {
    const entries = buildDigest(log, { feature });
    assert.deepEqual(
      entries.map((e) => e.content),
      ['global'],
    );
  }
});

// Covers a frozen set: the write path refuses new untagged lessons, so only pre-change entries and
// hand-edits can be in it. See buildDigest's comment for why the read path stays lenient anyway.
test('a lesson with no feature field at all surfaces on the same footing as a global one', () => {
  const noFeature = lesson({ content: 'no feature' });
  delete noFeature.feature;
  const log = line(noFeature);

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['no feature'],
  );
  assert.equal(entries[0].feature, GLOBAL_FEATURE, 'untagged normalizes to the global feature');
});

// --- Supersede application --------------------------------------------------------------------

test('a superseded lesson surfaces only in its corrected form', () => {
  const original = lesson({ content: 'original, wrong content' });
  const correction = supersede({ supersedes: original.id, content: 'corrected content' });
  const log = [line(original), line(correction)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].content, 'corrected content');
  // Grouping type stays the original lesson's, not "supersede".
  assert.equal(entries[0].type, 'mistake');
  assert.equal(entries[0].ts, correction.ts);
});

test('a chain of supersedes resolves to the far end', () => {
  const original = lesson({ content: 'v1' });
  const s1 = supersede({ supersedes: original.id, content: 'v2', ts: '2026-08-21T00:00:00.000Z' });
  const s2 = supersede({ supersedes: s1.id, content: 'v3', ts: '2026-08-22T00:00:00.000Z' });
  const log = [line(original), line(s1), line(s2)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].content, 'v3');
});

test('a supersede whose target is not present in this log is inert, not an error', () => {
  const dangling = supersede({ supersedes: randomUUID(), content: 'orphan correction' });
  const other = lesson({ content: 'unrelated lesson' });
  const log = [line(dangling), line(other)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['unrelated lesson'],
  );
});

// --- Tombstone application ----------------------------------------------------------------------

test('a tombstoned lesson does not surface at all', () => {
  const original = lesson({ content: 'bad advice' });
  const retraction = tombstone({ supersedes: original.id, reason: 'no longer true' });
  const log = [line(original), line(retraction)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.deepEqual(entries, []);
});

test('a tombstone at the end of a supersede chain removes the whole chain', () => {
  const original = lesson({ content: 'v1' });
  const s1 = supersede({ supersedes: original.id, content: 'v2' });
  const gone = tombstone({ supersedes: s1.id });
  const log = [line(original), line(s1), line(gone)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.deepEqual(entries, []);
});

test('a tombstone whose target is not present in this log is inert, not an error', () => {
  const dangling = tombstone({ supersedes: randomUUID() });
  const other = lesson({ content: 'unrelated lesson' });
  const log = [line(dangling), line(other)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['unrelated lesson'],
  );
});

// --- id-based dedup ------------------------------------------------------------------------------

test('duplicate lines sharing an id (a union-merge artifact) collapse to one entry', () => {
  const original = lesson({ content: 'duplicated line' });
  // The exact same line appears twice, as a `union` merge of two branches that each appended it
  // (e.g. from a common ancestor) would produce.
  const log = [line(original), line(original), line(original)].join('\n');

  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.equal(entries.length, 1);
});

// --- Sort order / the union-random-order risk -----------------------------------------------

test('a deliberately scrambled input line order still produces the correctly sorted digest', () => {
  const lessons = [
    lesson({ content: 'oldest', ts: '2026-08-01T00:00:00.000Z' }),
    lesson({ content: 'middle', ts: '2026-08-15T00:00:00.000Z' }),
    lesson({ content: 'newest', ts: '2026-08-27T00:00:00.000Z' }),
    lesson({ content: 'second-newest', ts: '2026-08-20T00:00:00.000Z' }),
  ];
  const scrambledLines = shuffled(lessons.map(line));
  // Confirm the fixture really is out of both ascending and descending ts order before relying on
  // it to exercise the sort.
  assert.notDeepEqual(scrambledLines, lessons.map(line));
  assert.notDeepEqual(scrambledLines, [...lessons].reverse().map(line));

  const entries = buildDigest(scrambledLines.join('\n'), { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['newest', 'second-newest', 'middle', 'oldest'],
  );
});

// --- Malformed-line tolerance -------------------------------------------------------------------

test('malformed lines are skipped, never thrown', () => {
  const good = lesson({ content: 'survives' });
  const log = [
    'not json at all',
    '{"broken": ',
    '',
    '   ',
    JSON.stringify({ id: randomUUID(), ts: '2026-08-20T00:00:00.000Z' }), // no `type`
    JSON.stringify({ type: 'mistake', ts: '2026-08-20T00:00:00.000Z' }), // no `id`
    JSON.stringify({ id: randomUUID(), type: 'mistake' }), // no `ts`
    JSON.stringify({ id: randomUUID(), ts: '2026-08-20T00:00:00.000Z', type: 'supersede' }), // no supersedes
    line(good),
  ].join('\n');

  assert.doesNotThrow(() => buildDigest(log, { feature: 'agent-memory' }));
  const entries = buildDigest(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['survives'],
  );
});

test('buildDigest also accepts an already-split array of lines', () => {
  const good = lesson({ content: 'array input' });
  const entries = buildDigest([line(good)], { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['array input'],
  );
});

// --- formatDigest ----------------------------------------------------------------------------

test('formatDigest returns null for an empty digest', () => {
  assert.equal(formatDigest([]), null);
});

test('formatDigest renders type + content + ts, never a JSON dump', () => {
  const entries = buildDigest(line(lesson({ content: 'a real lesson' })), {
    feature: 'agent-memory',
  });
  const text = formatDigest(entries);
  assert.match(text, /\[mistake\]/);
  assert.match(text, /a real lesson/);
  assert.match(text, /2026-08-20T12:00:00\.000Z/);
  assert.doesNotMatch(text, /^\{/);
});

test('formatDigest marks a global lesson as distinct from the claimed feature', () => {
  const entries = buildDigest(
    [
      line(lesson({ feature: GLOBAL_FEATURE, type: 'gotcha', content: 'true everywhere' })),
      line(lesson({ feature: 'agent-memory', type: 'gotcha', content: 'true here only' })),
    ].join('\n'),
    { feature: 'agent-memory' },
  );
  const text = formatDigest(entries);

  assert.match(text, /\[repo-global gotcha\] true everywhere/);
  assert.match(text, /\[gotcha\] true here only/);
});

test('formatDigest appends the consolidate hint once the digest crosses the line anchor', () => {
  const lessons = Array.from({ length: DIGEST_LINE_ANCHOR }, (_, i) =>
    lesson({
      content: `lesson ${i}`,
      ts: `2026-08-${String((i % 27) + 1).padStart(2, '0')}T00:00:00.000Z`,
    }),
  );
  const entries = buildDigest(lessons.map(line).join('\n'), { feature: 'agent-memory' });
  const text = formatDigest(entries);
  assert.ok(text.includes(CONSOLIDATE_HINT));
});

test('formatDigest appends the consolidate hint once the digest crosses the byte anchor', () => {
  const bigContent = 'x'.repeat(500);
  const lessons = Array.from({ length: 60 }, (_, i) =>
    lesson({
      content: `${bigContent} ${i}`,
      ts: `2026-08-${String((i % 27) + 1).padStart(2, '0')}T00:00:00.000Z`,
    }),
  );
  const entries = buildDigest(lessons.map(line).join('\n'), { feature: 'agent-memory' });
  const text = formatDigest(entries);
  assert.ok(Buffer.byteLength(text, 'utf8') > DIGEST_BYTE_ANCHOR);
  assert.ok(text.includes(CONSOLIDATE_HINT));
});

test('formatDigest omits the hint for a small digest', () => {
  const entries = buildDigest(line(lesson({ content: 'small' })), { feature: 'agent-memory' });
  const text = formatDigest(entries);
  assert.ok(!text.includes(CONSOLIDATE_HINT));
});
