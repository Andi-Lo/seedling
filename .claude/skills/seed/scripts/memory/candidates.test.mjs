/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { countApplied } from './applied.mjs';
import {
  candidateRecord,
  formatCandidates,
  parseCandidates,
  rankCandidates,
} from './candidates.mjs';

const TS = '2026-10-01T00:00:00.000Z';

// `earlier` are the wordings the lesson's supersedes replaced, oldest first.
function entry(content, { earlier = [], ...overrides } = {}) {
  const id = randomUUID();
  const history = [...earlier, { id, ts: TS, content }];
  return {
    id,
    type: 'gotcha',
    feature: 'demo',
    content,
    ts: TS,
    chain: history.map((link) => link.id),
    history,
    forkedWith: [],
    paths: [],
    ...overrides,
  };
}

const wording = (content, ts) => ({ id: randomUUID(), ts, content });

const verdict = (lesson, word, date) => ({
  text: `- Lesson ${lesson.id.slice(0, 8)} ${word}: the evidence.`,
  date,
});

function ranked(entries, sources) {
  return rankCandidates(countApplied(entries, sources).map(candidateRecord));
}

test('ranks by misses, then applied, then the latest evidence', () => {
  const missed = entry('missed');
  const busy = entry('busy');
  const recent = entry('recent');
  const older = entry('older');
  const records = ranked(
    [older, recent, busy, missed],
    [
      verdict(missed, 'wrong', '2026-09-01T00:00:00Z'),
      verdict(busy, 'applied', '2026-09-01T00:00:00Z'),
      verdict(busy, 'applied', '2026-09-02T00:00:00Z'),
      verdict(busy, 'applied', '2026-09-03T00:00:00Z'),
      verdict(recent, 'applied', '2026-11-01T00:00:00Z'),
      verdict(older, 'applied', '2026-10-01T00:00:00Z'),
    ],
  );
  assert.deepEqual(
    records.map((record) => record.content),
    ['missed', 'busy', 'recent', 'older'],
  );
});

test('a wrong verdict counts as evidence when two lessons tie on counts', () => {
  const early = entry('early');
  const late = entry('late');
  const records = ranked(
    [early, late],
    [
      verdict(early, 'wrong', '2026-09-01T00:00:00Z'),
      verdict(late, 'wrong', '2026-11-01T00:00:00Z'),
    ],
  );
  assert.deepEqual(
    records.map((record) => record.content),
    ['late', 'early'],
  );
});

test('a lesson with no evidence is listed, last', () => {
  const idle = entry('idle');
  const used = entry('used');
  const records = ranked([idle, used], [verdict(used, 'applied', '2026-11-01T00:00:00Z')]);
  assert.deepEqual(
    records.map((record) => record.content),
    ['used', 'idle'],
  );
  assert.equal(records[1].applied, 0);
  assert.equal(records[1].wrong, 0);
});

const shaped = (word) => `When: ${word}. Do: act. Check: it held. Because: it cost a day.`;

test('a sharpened wording counts one miss, or its wrong lines when they are more', () => {
  const first = wording(shaped('first'), '2026-08-01T00:00:00.000Z');
  const second = wording(shaped('second'), '2026-09-01T00:00:00.000Z');
  const live = entry(shaped('live'), { earlier: [first, second] });
  const [record] = ranked(
    [live],
    [
      verdict(second, 'wrong', '2026-09-02T00:00:00Z'),
      verdict(second, 'wrong', '2026-09-03T00:00:00Z'),
      verdict(live, 'wrong', '2026-11-01T00:00:00Z'),
    ],
  );
  assert.equal(record.misses, 1 + 2 + 1);
});

test('a reformat into the lesson shape and a paths-only supersede count no miss', () => {
  const old = wording('Trigger: x. Lesson: y. Correction: z.', '2026-08-01T00:00:00.000Z');
  const reformatted = wording(shaped('x'), '2026-09-01T00:00:00.000Z');
  const live = entry(shaped('x'), { earlier: [old, reformatted], paths: ['src/**'] });
  const [record] = ranked([live], []);
  assert.equal(record.misses, 0);
});

test('a twice-sharpened lesson outranks one with a single wrong line', () => {
  const sharpened = entry(shaped('c'), {
    earlier: [wording(shaped('a'), TS), wording(shaped('b'), TS)],
  });
  const flagged = entry(shaped('flagged'));
  const records = ranked([flagged, sharpened], [verdict(flagged, 'wrong', '2026-11-01T00:00:00Z')]);
  assert.deepEqual(
    records.map((record) => [record.content, record.misses]),
    [
      [shaped('c'), 2],
      [shaped('flagged'), 1],
    ],
  );
});

test('every wording on the chain is printed, oldest first', () => {
  const first = wording('first', '2026-08-01T00:00:00.000Z');
  const second = wording('second', '2026-09-01T00:00:00.000Z');
  const sharpened = entry('sharpened', { earlier: [first, second] });
  const plain = entry('plain');
  const records = ranked([sharpened, plain], [verdict(plain, 'applied', '2026-11-01T00:00:00Z')]);
  assert.deepEqual(
    records.map((record) => [record.content, record.history.map((link) => link.content)]),
    [
      ['plain', [undefined]],
      ['sharpened', ['first', 'second', undefined]],
    ],
  );
  assert.deepEqual(records[1].history[0], { ...first, id: first.id.slice(0, 8), wrong: 0 });
});

test('each history link counts the wrong lines that cite its id', () => {
  const base = wording('base', '2026-09-01T00:00:00.000Z');
  const live = entry('live', { earlier: [base] });
  const [record] = ranked(
    [live],
    [
      verdict(base, 'wrong', '2026-09-02T00:00:00Z'),
      verdict(live, 'wrong', '2026-11-01T00:00:00Z'),
      verdict(live, 'wrong', '2026-11-02T00:00:00Z'),
      verdict(live, 'applied', '2026-11-03T00:00:00Z'),
    ],
  );
  assert.equal(record.wrong, 3);
  assert.deepEqual(
    record.history.map((link) => link.wrong),
    [1, 2],
  );
});

test('counts follow a supersede chain to the record that holds it', () => {
  const base = wording('base', '2026-09-01T00:00:00.000Z');
  const live = entry('live', { earlier: [base] });
  const [record] = ranked(
    [live],
    [
      { text: `- Lesson ${base.id.slice(0, 8)} wrong: moved.`, date: '2026-11-01T00:00:00Z' },
      { text: `Lessons-shown: ${base.id.slice(0, 8)}`, date: '2026-11-01T00:00:00Z' },
    ],
  );
  assert.equal(record.id, live.id.slice(0, 8));
  assert.equal(record.wrong, 1);
  assert.equal(record.shown, 1);
  assert.equal(record.lastWrong, '2026-11-01T00:00:00Z');
});

test('a record carries the short id, scope, paths, counts, and content, and round-trips', () => {
  const lesson = entry('When: a. Do: b. Check: c. Because: d.', {
    feature: '*',
    paths: ['src/**'],
  });
  const records = ranked([lesson], [verdict(lesson, 'applied', '2026-11-02T00:00:00Z')]);
  assert.deepEqual(records, [
    {
      id: lesson.id.slice(0, 8),
      type: 'gotcha',
      feature: '*',
      repoGlobal: true,
      paths: ['src/**'],
      applied: 1,
      lastApplied: '2026-11-02T00:00:00Z',
      shown: 0,
      wrong: 0,
      lastWrong: null,
      misses: 0,
      history: [{ id: lesson.id.slice(0, 8), ts: TS, wrong: 0 }],
      content: 'When: a. Do: b. Check: c. Because: d.',
    },
  ]);
  assert.deepEqual(parseCandidates(`${formatCandidates(records)}\n\n`), records);
});
