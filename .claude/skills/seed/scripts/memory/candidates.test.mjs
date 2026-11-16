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

function entry(content, overrides = {}) {
  const id = randomUUID();
  return {
    id,
    type: 'gotcha',
    feature: 'demo',
    content,
    ts: '2026-10-01T00:00:00.000Z',
    chain: [id],
    forkedWith: [],
    paths: [],
    ...overrides,
  };
}

const verdict = (lesson, word, date) => ({
  text: `- Lesson ${lesson.id.slice(0, 8)} ${word}: the evidence.`,
  date,
});

function ranked(entries, sources) {
  return rankCandidates(countApplied(entries, sources)).map(candidateRecord);
}

test('ranks by wrong, then applied, then the latest evidence', () => {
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

test('the chain length is printed and never orders', () => {
  const base = randomUUID();
  const sharpened = entry('sharpened', { chain: [base, randomUUID(), randomUUID()] });
  sharpened.chain.push(sharpened.id);
  const plain = entry('plain');
  const records = ranked([sharpened, plain], [verdict(plain, 'applied', '2026-11-01T00:00:00Z')]);
  assert.deepEqual(
    records.map((record) => [record.content, record.chain]),
    [
      ['plain', 1],
      ['sharpened', 4],
    ],
  );
});

test('counts follow a supersede chain to the record that holds it', () => {
  const base = randomUUID();
  const live = entry('live', { chain: [base] });
  live.chain.push(live.id);
  const [record] = ranked(
    [live],
    [
      { text: `- Lesson ${base.slice(0, 8)} wrong: moved.`, date: '2026-11-01T00:00:00Z' },
      { text: `Lessons-shown: ${base.slice(0, 8)}`, date: '2026-11-01T00:00:00Z' },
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
      chain: 1,
      content: 'When: a. Do: b. Check: c. Because: d.',
    },
  ]);
  assert.deepEqual(parseCandidates(`${formatCandidates(records)}\n\n`), records);
});
