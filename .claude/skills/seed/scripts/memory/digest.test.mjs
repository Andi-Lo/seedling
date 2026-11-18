/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { liveLessons, entryLabel, findLesson } from './digest.mjs';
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

  const entries = liveLessons(log, { feature: 'agent-memory' });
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
    const entries = liveLessons(log, { feature });
    assert.deepEqual(
      entries.map((e) => e.content),
      ['global'],
    );
  }
});

// Covers a frozen set: the write path refuses new untagged lessons, so only pre-change entries and
// hand-edits can be in it. See liveLessons's comment for why the read path stays lenient anyway.
test('a lesson with no feature field at all surfaces on the same footing as a global one', () => {
  const noFeature = lesson({ content: 'no feature' });
  delete noFeature.feature;
  const log = line(noFeature);

  const entries = liveLessons(log, { feature: 'agent-memory' });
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

  const entries = liveLessons(log, { feature: 'agent-memory' });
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

  const entries = liveLessons(log, { feature: 'agent-memory' });
  assert.equal(entries.length, 1);
  assert.equal(entries[0].content, 'v3');
  assert.deepEqual(entries[0].history, [
    { id: original.id, ts: original.ts, content: 'v1' },
    { id: s1.id, ts: s1.ts, content: 'v2' },
    { id: s2.id, ts: s2.ts, content: 'v3' },
  ]);
});

test('a supersede whose target is not present in this log is inert, not an error', () => {
  const dangling = supersede({ supersedes: randomUUID(), content: 'orphan correction' });
  const other = lesson({ content: 'unrelated lesson' });
  const log = [line(dangling), line(other)].join('\n');

  const entries = liveLessons(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['unrelated lesson'],
  );
});

// Two branches each sharpened `original`, and a `union` merge kept both supersedes.
function forkedLog() {
  const original = lesson({ content: 'v1' });
  const left = supersede({ supersedes: original.id, content: 'left', ts: '2026-08-21T00:00:00Z' });
  const right = supersede({
    supersedes: original.id,
    content: 'right',
    ts: '2026-08-22T00:00:00Z',
  });
  return { original, left, right, log: [line(original), line(left), line(right)].join('\n') };
}

test('two supersedes of one lesson both stay live, each marked forked with the other', () => {
  const { left, right, log } = forkedLog();
  const entries = liveLessons(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => [e.content, e.forkedWith]),
    [
      ['right', [left.id]],
      ['left', [right.id]],
    ],
  );
});

test('a tombstone on one branch of a fork retracts that branch only', () => {
  const { left, log } = forkedLog();
  const gone = tombstone({ supersedes: left.id });
  const entries = liveLessons([log, line(gone)].join('\n'), { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => [e.content, e.forkedWith]),
    [['right', []]],
  );
});

test('findLesson finds either branch of a fork, and the shared original names both', () => {
  const { original, left, right, log } = forkedLog();
  assert.equal(findLesson(log, left.id.slice(0, 8)).entry.content, 'left');
  assert.equal(findLesson(log, right.id.slice(0, 8)).entry.content, 'right');
  const shared = findLesson(log, original.id.slice(0, 8));
  assert.equal(shared.status, 'ambiguous');
  assert.deepEqual(shared.ids.sort(), [left.id, right.id].sort());
});

test('a lesson with one line of corrections is not forked', () => {
  const original = lesson();
  const correction = supersede({ supersedes: original.id });
  const [entry] = liveLessons([line(original), line(correction)].join('\n'), { feature: null });
  assert.deepEqual(entry.forkedWith, []);
});

// --- Tombstone application ----------------------------------------------------------------------

test('a tombstoned lesson does not surface at all', () => {
  const original = lesson({ content: 'bad advice' });
  const retraction = tombstone({ supersedes: original.id, reason: 'no longer true' });
  const log = [line(original), line(retraction)].join('\n');

  const entries = liveLessons(log, { feature: 'agent-memory' });
  assert.deepEqual(entries, []);
});

test('a tombstone at the end of a supersede chain removes the whole chain', () => {
  const original = lesson({ content: 'v1' });
  const s1 = supersede({ supersedes: original.id, content: 'v2' });
  const gone = tombstone({ supersedes: s1.id });
  const log = [line(original), line(s1), line(gone)].join('\n');

  const entries = liveLessons(log, { feature: 'agent-memory' });
  assert.deepEqual(entries, []);
});

test('a tombstone whose target is not present in this log is inert, not an error', () => {
  const dangling = tombstone({ supersedes: randomUUID() });
  const other = lesson({ content: 'unrelated lesson' });
  const log = [line(dangling), line(other)].join('\n');

  const entries = liveLessons(log, { feature: 'agent-memory' });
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

  const entries = liveLessons(log, { feature: 'agent-memory' });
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

  const entries = liveLessons(scrambledLines.join('\n'), { feature: 'agent-memory' });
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

  assert.doesNotThrow(() => liveLessons(log, { feature: 'agent-memory' }));
  const entries = liveLessons(log, { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['survives'],
  );
});

test('liveLessons also accepts an already-split array of lines', () => {
  const good = lesson({ content: 'array input' });
  const entries = liveLessons([line(good)], { feature: 'agent-memory' });
  assert.deepEqual(
    entries.map((e) => e.content),
    ['array input'],
  );
});

// --- entryLabel and findLesson ----------------------------------------------------------------

test('entryLabel marks a repo-global lesson and carries the short id', () => {
  const global = lesson({ feature: GLOBAL_FEATURE, type: 'gotcha' });
  const local = lesson({ type: 'gotcha', ts: '2026-08-19T12:00:00.000Z' });
  const entries = liveLessons([line(global), line(local)].join('\n'), { feature: null });
  assert.deepEqual(entries.map(entryLabel), [
    `repo-global gotcha ${global.id.slice(0, 8)}`,
    `gotcha ${local.id.slice(0, 8)}`,
  ]);
});

test('findLesson resolves the short id of a superseded record to the live lesson', () => {
  const base = lesson({ content: 'first form' });
  const fix = supersede({ supersedes: base.id, content: 'second form' });
  const log = [line(base), line(fix)].join('\n');
  for (const id of [base.id, fix.id]) {
    const found = findLesson(log, id.slice(0, 8));
    assert.equal(found.status, 'live');
    assert.equal(found.entry.content, 'second form');
    assert.equal(found.entry.type, 'mistake');
  }
});

test('findLesson reports a tombstoned lesson as retracted, with the reason', () => {
  const base = lesson();
  const log = [line(base), line(tombstone({ supersedes: base.id, reason: 'no longer true' }))];
  assert.deepEqual(findLesson(log.join('\n'), base.id.slice(0, 8)), {
    status: 'retracted',
    id: base.id,
    reason: 'no longer true',
  });
});

test('findLesson reports a missing id, and a prefix naming two lessons as ambiguous', () => {
  const a = lesson({ id: 'aaaa1111-0000-4000-8000-000000000000' });
  const b = lesson({ id: 'aaaa2222-0000-4000-8000-000000000000' });
  const log = [line(a), line(b)].join('\n');
  assert.deepEqual(findLesson(log, 'ffffffff'), { status: 'missing' });
  assert.equal(findLesson(log, 'aaaa').status, 'ambiguous');
  assert.equal(findLesson(log, 'AAAA1111').entry.id, a.id);
});

test('a superseded lesson carries the short id of its live record and its whole chain', () => {
  const base = lesson({ content: 'first form' });
  const fix = {
    id: randomUUID(),
    ts: '2026-08-21T12:00:00.000Z',
    type: 'supersede',
    supersedes: base.id,
    content: 'second form',
  };
  const [entry] = liveLessons([line(base), line(fix)].join('\n'), { feature: 'agent-memory' });
  assert.equal(entry.id, fix.id);
  assert.deepEqual(entry.chain.sort(), [base.id, fix.id].sort());
});

test('a supersede without paths keeps the original trigger; one with paths sets it', () => {
  const base = lesson({ paths: ['scripts/a.mjs'] });
  const sharpen = supersede({ supersedes: base.id, ts: '2026-08-21T12:00:00.000Z' });
  const retarget = supersede({
    supersedes: sharpen.id,
    ts: '2026-08-22T12:00:00.000Z',
    paths: ['scripts/b.mjs'],
  });
  const kept = liveLessons([line(base), line(sharpen)].join('\n'), { feature: null });
  assert.deepEqual(kept[0].paths, ['scripts/a.mjs']);
  const moved = liveLessons([line(base), line(sharpen), line(retarget)].join('\n'), {
    feature: null,
  });
  assert.deepEqual(moved[0].paths, ['scripts/b.mjs']);
});

test('a supersede with an empty paths array clears the trigger, and a lesson without one has none', () => {
  const base = lesson({ paths: ['scripts/a.mjs'] });
  const clear = supersede({ supersedes: base.id, paths: [] });
  assert.deepEqual(
    liveLessons([line(base), line(clear)].join('\n'), { feature: null })[0].paths,
    [],
  );
  assert.deepEqual(liveLessons(line(lesson()), { feature: null })[0].paths, []);
});

test('feature null keeps every scope', () => {
  const other = lesson({ feature: 'another-feature', content: 'elsewhere' });
  const entries = liveLessons([line(lesson()), line(other)].join('\n'), { feature: null });
  assert.equal(entries.length, 2);
});
