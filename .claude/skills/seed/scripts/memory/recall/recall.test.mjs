/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTEXT_BUDGET } from './catalog.mjs';
import { planRecall, prune, rearm, recordOpened, recordShown, shownForTicket } from './recall.mjs';

const NOW = '2026-11-08T12:00:00.000Z';
const FILE = 'scripts/lib/dist-apply.mjs';

function entry(id, overrides = {}) {
  return {
    id: `${id}-0000-4000-8000-000000000000`,
    type: 'gotcha',
    content: `When: editing ${FILE}. Do: x. Check: y. Because: z.`,
    ts: NOW,
    chain: [],
    feature: 'demo',
    paths: [FILE],
    ...overrides,
  };
}

function plan(overrides = {}) {
  return planRecall({
    entries: [entry('aaaaaaaa')],
    store: { shown: [] },
    file: FILE,
    session: 's1',
    agent: null,
    ticket: '.seed/issues/demo/issues/01-a.md',
    toolUseId: 't1',
    now: NOW,
    ...overrides,
  });
}

test('a lesson whose paths match the file is shown in full with both verdict lines, and a misfire needs none', () => {
  const { context, store } = plan();
  assert.match(
    context,
    /^Lesson \[gotcha aaaaaaaa\] from the memory log, about `scripts\/lib\/dist-apply\.mjs`:$/m,
  );
  assert.match(context, /When: editing/);
  assert.match(context, /`Lesson aaaaaaaa applied: <the evidence its Check names>`/);
  assert.match(context, /content is false for work it fits, write `Lesson aaaaaaaa wrong: <why>`/);
  assert.match(context, /If it does not fit this work, write nothing\./);
  assert.equal(store.shown.length, 1);
  assert.equal(store.shown[0].ticket, '.seed/issues/demo/issues/01-a.md');
});

test('a file no lesson names shows nothing and records nothing', () => {
  const store = { shown: [] };
  const result = plan({ file: 'README.md', store });
  assert.deepEqual(result, { context: null, store });
});

test('the same agent sees a lesson once; the same tool event twice gives the same answer', () => {
  const first = plan();
  const repeat = plan({ store: first.store });
  assert.equal(repeat.context, first.context);
  assert.equal(repeat.store, first.store);
  assert.equal(plan({ store: first.store, toolUseId: 't2' }).context, null);
});

test('a tool event without an id still shows a lesson only once', () => {
  const first = plan({ toolUseId: null });
  assert.equal(plan({ store: first.store, toolUseId: null }).context, null);
});

test('a subagent gets a lesson its parent already saw', () => {
  const first = plan();
  assert.ok(plan({ store: first.store, agent: 'sub-1', toolUseId: 't2' }).context);
});

test('rearming after a compaction lets the main agent see the lesson again, and keeps the record', () => {
  const first = plan();
  const subagent = plan({ store: first.store, agent: 'sub-1', toolUseId: 't2' });
  const rearmed = rearm(subagent.store, 's1');
  assert.equal(rearm(rearmed, 's1'), rearmed);
  assert.ok(plan({ store: rearmed, toolUseId: 't3' }).context);
  assert.equal(plan({ store: rearmed, agent: 'sub-1', toolUseId: 't4' }).context, null);
  assert.equal(rearmed.shown.length, 2);
});

test('past the budget the remaining matches are named by short id and not recorded', () => {
  const long = `When: editing ${FILE}. Do: ${'x'.repeat(3500)}. Check: y. Because: z.`;
  const entries = ['aaaaaaaa', 'bbbbbbbb', 'cccccccc'].map((id) => entry(id, { content: long }));
  const { context, store } = plan({ entries });
  assert.ok(context.length <= CONTEXT_BUDGET);
  assert.match(
    context,
    /^More lessons match `scripts\/lib\/dist-apply\.mjs`; `seed\.mjs lesson <id8>` prints each: cccccccc$/m,
  );
  assert.deepEqual(
    store.shown.map((shown) => shown.id.slice(0, 8)),
    ['aaaaaaaa', 'bbbbbbbb'],
  );
});

test('many matches stay within the budget, the overflow line included', () => {
  const long = `When: editing ${FILE}. Do: ${'x'.repeat(1900)}. Check: y. Because: z.`;
  const entries = Array.from({ length: 30 }, (_, index) =>
    entry(String(index).padStart(8, '0'), { content: long }),
  );
  const { context } = plan({ entries });
  assert.ok(context.length <= CONTEXT_BUDGET, `${context.length} > ${CONTEXT_BUDGET}`);
  assert.match(context, /^More lessons match `scripts\/lib\/dist-apply\.mjs`/m);
});

test('lessons are attributed to the ticket bound when they were shown', () => {
  const first = plan({ ticket: 'T1' });
  const second = plan({
    store: first.store,
    entries: [entry('bbbbbbbb')],
    ticket: 'T2',
    toolUseId: 't2',
  });
  assert.deepEqual(shownForTicket(second.store, 'T1'), [entry('aaaaaaaa').id]);
  assert.deepEqual(shownForTicket(second.store, 'T2'), [entry('bbbbbbbb').id]);
});

test('an opened lesson is recorded once per session, with the ticket bound', () => {
  const context = { session: 's1', ticket: 'T1', now: NOW };
  const store = recordOpened({ shown: [] }, entry('aaaaaaaa'), context);
  assert.deepEqual(store.shown, [
    {
      id: entry('aaaaaaaa').id,
      at: NOW,
      session: 's1',
      agent: null,
      ticket: 'T1',
      via: 'lesson',
      file: undefined,
      toolUseId: null,
    },
  ]);
  assert.equal(recordOpened(store, entry('aaaaaaaa'), context), store);
});

test('recordShown skips a showing already recorded, and prune drops showings past 14 days', () => {
  const showing = { id: 'x', at: NOW, session: 's1', agent: null, via: 'lesson', toolUseId: null };
  const store = recordShown({ shown: [] }, [showing]);
  assert.equal(recordShown(store, [showing]), store);
  const old = { ...showing, at: '2026-10-01T00:00:00.000Z' };
  assert.deepEqual(prune({ shown: [old, showing] }, NOW).shown, [showing]);
});
