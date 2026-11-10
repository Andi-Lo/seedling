/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { countApplied, formatLessons } from './applied.mjs';

function entry(overrides = {}) {
  const id = randomUUID();
  return {
    id,
    type: 'gotcha',
    feature: 'demo',
    content: 'When: a. Do: b. Check: c. Because: d.',
    ts: '2026-10-01T00:00:00.000Z',
    chain: [id],
    forkedWith: [],
    ...overrides,
  };
}

const applied = (id, date) => ({
  text: `- Lesson ${id.slice(0, 8)} applied: the box exists.`,
  date,
});

test('counts each applied line citing the lesson and keeps the latest date', () => {
  const lesson = entry();
  const [row] = countApplied(
    [lesson],
    [applied(lesson.id, '2026-11-01T00:00:00Z'), applied(lesson.id, '2026-11-03T00:00:00Z')],
  );
  assert.equal(row.applied, 2);
  assert.equal(row.lastApplied, '2026-11-03T00:00:00Z');
});

test('a line citing an earlier id on the supersede chain counts toward the live record', () => {
  const base = randomUUID();
  const live = entry({ chain: [base] });
  live.chain.push(live.id);
  const [row] = countApplied([live], [applied(base, '2026-11-01T00:00:00Z')]);
  assert.equal(row.applied, 1);
});

test('text that only mentions a lesson id is not an applied line', () => {
  const lesson = entry();
  const [row] = countApplied(
    [lesson],
    [{ text: `see lesson ${lesson.id.slice(0, 8)}`, date: '2026-11-01T00:00:00Z' }],
  );
  assert.equal(row.applied, 0);
  assert.equal(row.lastApplied, null);
});

test('never-applied lessons come first, oldest first, then the least recently applied', () => {
  const older = entry({ ts: '2026-01-01T00:00:00.000Z', content: 'older' });
  const newer = entry({ ts: '2026-06-01T00:00:00.000Z', content: 'newer' });
  const stale = entry({ content: 'stale' });
  const fresh = entry({ content: 'fresh' });
  const rows = countApplied(
    [fresh, newer, stale, older],
    [applied(stale.id, '2026-09-01T00:00:00Z'), applied(fresh.id, '2026-11-01T00:00:00Z')],
  );
  assert.deepEqual(
    rows.map((row) => row.content),
    ['older', 'newer', 'stale', 'fresh'],
  );
});

test('shown counts each trailer naming the lesson; wrong counts each wrong line', () => {
  const lesson = entry();
  const id8 = lesson.id.slice(0, 8);
  const [row] = countApplied(
    [lesson],
    [
      {
        text: `Close it\n\nTicket: t.md\nLessons-shown: ${id8} ffffffff`,
        date: '2026-11-01T00:00:00Z',
      },
      { text: `Lessons-shown: ${id8}`, date: '2026-11-02T00:00:00Z' },
      { text: `- Lesson ${id8} wrong: the file moved.`, date: '2026-11-02T00:00:00Z' },
    ],
  );
  assert.equal(row.shown, 2);
  assert.equal(row.wrong, 1);
  assert.equal(row.applied, 0);
});

test('formatLessons prints a summary and one line per lesson with its use', () => {
  const lesson = entry({ feature: '*', type: 'recipe' });
  const idle = entry();
  const text = formatLessons(
    countApplied(
      [lesson, idle],
      [
        applied(lesson.id, '2026-11-02T10:00:00Z'),
        { text: `Lessons-shown: ${lesson.id.slice(0, 8)}`, date: '2026-11-02T10:00:00Z' },
      ],
    ),
  );
  const [header, first, second] = text.split('\n');
  assert.equal(header, '2 live lesson(s), 1 never applied, 1 never shown');
  assert.match(
    first,
    new RegExp(`^- \\[gotcha ${idle.id.slice(0, 8)}\\] never applied, shown 0, wrong 0 · When:`),
  );
  assert.match(
    second,
    new RegExp(
      `^- \\[repo-global recipe ${lesson.id.slice(0, 8)}\\] applied 1, last 2026-11-02, shown 1, wrong 0 · `,
    ),
  );
});

test('ranks by instant when commit dates carry different UTC offsets', () => {
  const a = entry();
  const b = entry();
  // a was last applied at 08:00Z, b at 09:00Z: a has gone longer unused, so it ranks first.
  const rows = countApplied(
    [b, a],
    [applied(a.id, '2026-11-05T10:00:00+02:00'), applied(b.id, '2026-11-05T09:00:00Z')],
  );
  assert.deepEqual(
    rows.map((row) => row.id),
    [a.id, b.id],
  );
});

test('keeps the latest application by instant, not by string', () => {
  const a = entry();
  const [row] = countApplied(
    [a],
    [applied(a.id, '2026-11-03T00:30:00+02:00'), applied(a.id, '2026-11-02T23:00:00Z')],
  );
  assert.equal(row.lastApplied, '2026-11-02T23:00:00Z');
});

test('formatLessons prints each lesson in full, so the sweep can match against it', () => {
  const content = `When: a. Do: ${'b'.repeat(150)}. Check: c. Because: d.`;
  const text = formatLessons(countApplied([entry({ content })], []));
  assert.ok(text.endsWith(content));
});

test('formatLessons marks a forked lesson with the short id of its other branch', () => {
  const other = randomUUID();
  const text = formatLessons(countApplied([entry({ forkedWith: [other] })], []));
  assert.match(text, new RegExp(`wrong 0, forked with ${other.slice(0, 8)} · When:`));
  assert.doesNotMatch(formatLessons(countApplied([entry()], [])), /forked/);
});
