/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SUMMARY_LENGTH, formatCatalog, formatLesson, lessonSummary } from './catalog.mjs';

function entry(overrides = {}) {
  return {
    id: '0123456789abcdef',
    type: 'gotcha',
    content:
      'When: claiming. Do: read the spec. Check: a box per rule. Because: it costs a review.',
    ts: '2026-08-20T12:00:00.000Z',
    chain: [],
    feature: 'demo',
    ...overrides,
  };
}

test('a catalog line shows the When, not the rest of the lesson', () => {
  assert.equal(
    formatCatalog([entry()]),
    [
      "Lesson catalog: 1 lesson in this repository's memory log. `seed.mjs lesson <id8>` prints one in full; a lesson with `paths` arrives in full when you touch a matching file.",
      '- [gotcha 01234567] claiming.',
    ].join('\n'),
  );
});

test('a lesson without a When shows the opening of its content, cut on a word boundary', () => {
  const content = `Trigger: ${'word '.repeat(60)}`;
  const summary = lessonSummary(content);
  assert.ok(summary.startsWith('Trigger: word word'));
  assert.ok(summary.endsWith('…'));
  assert.ok(summary.length <= SUMMARY_LENGTH + 1);
  assert.doesNotMatch(summary, /wor…$/);
});

test('a word that ends exactly at the cut stays whole', () => {
  const summary = lessonSummary(`${'a'.repeat(145)} bcde more`);
  assert.equal(summary, `${'a'.repeat(145)} bcde…`);
});

test('a long When is cut, and line breaks inside it collapse', () => {
  const summary = lessonSummary(`When: ${'a\nlong '.repeat(40)}Do: x. Check: y. Because: z.`);
  assert.ok(summary.endsWith('…'));
  assert.doesNotMatch(summary, /\n|Do:/);
});

test('an empty catalog is null', () => {
  assert.equal(formatCatalog([]), null);
});

test('past the budget the oldest lines give way to a count of the rest', () => {
  const entries = Array.from({ length: 50 }, (_, index) =>
    entry({ id: `${String(index).padStart(8, '0')}ffff`, content: `When: ${'x'.repeat(140)}` }),
  );
  const text = formatCatalog(entries, { budget: 1000 });
  assert.ok(text.length <= 1000);
  assert.match(text, /^- \[gotcha 00000000\]/m);
  assert.doesNotMatch(text, /^- \[gotcha 00000049\]/m);
  const shown = text.split('\n').filter((line) => line.startsWith('- [')).length;
  assert.match(text, new RegExp(`^- … ${50 - shown} more: \`seed.mjs lesson\``, 'm'));
});

test('a stale lesson carries stale after its label, in the catalog and in full', () => {
  const stale = entry({ stale: true, paths: ['gone.mjs'] });
  assert.match(formatCatalog([stale]), /^- \[gotcha 01234567 stale\] claiming\.$/m);
  assert.match(formatLesson(stale), /^\[gotcha 01234567 stale\] feature: demo\npaths: gone\.mjs\n/);
});

test('a full lesson prints its label, feature, and whole content', () => {
  assert.equal(
    formatLesson(entry({ content: 'all of it' })),
    '[gotcha 01234567] feature: demo\nall of it',
  );
});
