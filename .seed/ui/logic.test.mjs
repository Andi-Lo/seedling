import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  blockedBySegments,
  extractIssueRefs,
  filteredIssues,
  findIssueByRef,
  isBlocked,
  matchesQuery,
  parseFrontmatterLines,
  parseSearchQuery,
  sortIssues,
  tabCounts,
  toggleFeatureToken,
  visibleIssues,
} from './public/logic.js';

function issue(overrides = {}) {
  return {
    feature: 'scratch-ui',
    number: '01',
    title: 'Example issue',
    status: 'ready-for-agent',
    closed: false,
    blockedBy: 'none',
    body: 'some description text',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('isBlocked is false for "none" (any casing/whitespace) and true otherwise', () => {
  assert.equal(isBlocked(issue({ blockedBy: 'none' })), false);
  assert.equal(isBlocked(issue({ blockedBy: ' None ' })), false);
  assert.equal(isBlocked(issue({ blockedBy: '03' })), true);
});

test('visibleIssues filters by tab using the precomputed closed flag', () => {
  const issues = [issue({ closed: false }), issue({ closed: true })];
  assert.equal(visibleIssues({ tab: 'open', issues }).length, 1);
  assert.equal(visibleIssues({ tab: 'closed', issues }).length, 1);
});

test('visibleIssues returns every issue for the "all" tab', () => {
  const issues = [issue({ closed: false }), issue({ closed: true })];
  assert.equal(visibleIssues({ tab: 'all', issues }).length, 2);
});

test('parseSearchQuery extracts status/feature/blocked tokens and leftover free text', () => {
  const parsed = parseSearchQuery(
    'status:ready-for-agent feature:scratch-ui blocked:yes hello world',
  );
  assert.equal(parsed.status, 'ready-for-agent');
  assert.equal(parsed.feature, 'scratch-ui');
  assert.equal(parsed.blocked, 'yes');
  assert.equal(parsed.text, 'hello world');
});

test('parseSearchQuery returns null text when only tokens are present', () => {
  const parsed = parseSearchQuery('status:done');
  assert.equal(parsed.text, null);
});

test('matchesQuery narrows by status (partial match), feature (exact), and blocked', () => {
  const target = issue({ status: 'ready-for-agent', feature: 'scratch-ui', blockedBy: '03' });
  assert.equal(matchesQuery(target, parseSearchQuery('status:ready')), true);
  assert.equal(matchesQuery(target, parseSearchQuery('status:done')), false);
  assert.equal(matchesQuery(target, parseSearchQuery('feature:scratch-ui')), true);
  assert.equal(matchesQuery(target, parseSearchQuery('feature:other')), false);
  assert.equal(matchesQuery(target, parseSearchQuery('blocked:yes')), true);
  assert.equal(matchesQuery(target, parseSearchQuery('blocked:no')), false);
});

test('matchesQuery free text matches title or body substrings', () => {
  const target = issue({ title: 'Fix the flux capacitor', body: 'details about wiring' });
  assert.equal(matchesQuery(target, parseSearchQuery('flux')), true);
  assert.equal(matchesQuery(target, parseSearchQuery('wiring')), true);
  assert.equal(matchesQuery(target, parseSearchQuery('nope')), false);
});

test('toggleFeatureToken sets the token on an empty query', () => {
  assert.equal(toggleFeatureToken('', 'scratch-ui'), 'feature:scratch-ui');
});

test('toggleFeatureToken clears the token when the same feature is already active', () => {
  assert.equal(toggleFeatureToken('feature:scratch-ui', 'scratch-ui'), '');
});

test('toggleFeatureToken clears only the feature token, preserving other tokens/text', () => {
  const result = toggleFeatureToken('status:done feature:scratch-ui hello', 'scratch-ui');
  const parsed = parseSearchQuery(result);
  assert.equal(parsed.feature, null);
  assert.equal(parsed.status, 'done');
  assert.equal(parsed.text, 'hello');
});

test('toggleFeatureToken replaces a different active feature token, preserving other tokens/text', () => {
  const result = toggleFeatureToken('status:done feature:scratch-ui hello', 'other-feature');
  const parsed = parseSearchQuery(result);
  assert.equal(parsed.feature, 'other-feature');
  assert.equal(parsed.status, 'done');
  assert.equal(parsed.text, 'hello');
});

test('toggleFeatureToken adds the token when none is present, preserving existing text', () => {
  const result = toggleFeatureToken('status:done hello', 'scratch-ui');
  const parsed = parseSearchQuery(result);
  assert.equal(parsed.feature, 'scratch-ui');
  assert.equal(parsed.status, 'done');
  assert.equal(parsed.text, 'hello');
});

test('filteredIssues combines the active tab with the search query', () => {
  const issues = [
    issue({ number: '01', closed: false, status: 'ready-for-agent' }),
    issue({ number: '02', closed: false, status: 'needs-info' }),
    issue({ number: '03', closed: true, status: 'done' }),
  ];
  const result = filteredIssues({ tab: 'open', query: 'status:needs-info', issues });
  assert.deepEqual(
    result.map((i) => i.number),
    ['02'],
  );
});

test('filteredIssues sorts the tab/query-filtered result by the requested mode', () => {
  const issues = [
    issue({ number: '01', createdAt: '2026-01-02T00:00:00.000Z' }),
    issue({ number: '02', createdAt: '2026-01-03T00:00:00.000Z' }),
    issue({ number: '03', createdAt: '2026-01-01T00:00:00.000Z' }),
  ];
  const result = filteredIssues({ tab: 'open', query: '', sort: 'oldest', issues });
  assert.deepEqual(
    result.map((i) => i.number),
    ['03', '01', '02'],
  );
});

test('sortIssues "newest" orders by createdAt descending', () => {
  const issues = [
    issue({ number: '01', createdAt: '2026-01-01T00:00:00.000Z' }),
    issue({ number: '02', createdAt: '2026-01-03T00:00:00.000Z' }),
    issue({ number: '03', createdAt: '2026-01-02T00:00:00.000Z' }),
  ];
  assert.deepEqual(
    sortIssues(issues, 'newest').map((i) => i.number),
    ['02', '03', '01'],
  );
});

test('sortIssues "oldest" orders by createdAt ascending', () => {
  const issues = [
    issue({ number: '01', createdAt: '2026-01-01T00:00:00.000Z' }),
    issue({ number: '02', createdAt: '2026-01-03T00:00:00.000Z' }),
    issue({ number: '03', createdAt: '2026-01-02T00:00:00.000Z' }),
  ];
  assert.deepEqual(
    sortIssues(issues, 'oldest').map((i) => i.number),
    ['01', '03', '02'],
  );
});

test('sortIssues "number" groups by feature alphabetically, then ascending by number within each group', () => {
  const issues = [
    issue({ feature: 'zeta', number: '02' }),
    issue({ feature: 'alpha', number: '03' }),
    issue({ feature: 'zeta', number: '01' }),
    issue({ feature: 'alpha', number: '01' }),
  ];
  assert.deepEqual(
    sortIssues(issues, 'number').map((i) => `${i.feature}#${i.number}`),
    ['alpha#01', 'alpha#03', 'zeta#01', 'zeta#02'],
  );
});

test('sortIssues does not mutate the input array', () => {
  const issues = [
    issue({ number: '01', createdAt: '2026-01-01T00:00:00.000Z' }),
    issue({ number: '02', createdAt: '2026-01-02T00:00:00.000Z' }),
  ];
  const original = [...issues];
  sortIssues(issues, 'oldest');
  assert.deepEqual(issues, original);
});

test('tabCounts reports open/closed/all counts scoped to the current search query, independent of the active tab', () => {
  const issues = [
    issue({ number: '01', closed: false, status: 'ready-for-agent' }),
    issue({ number: '02', closed: false, status: 'needs-info' }),
    issue({ number: '03', closed: true, status: 'done' }),
  ];
  assert.deepEqual(tabCounts({ tab: 'open', query: '', issues }), { open: 2, closed: 1, all: 3 });
  assert.deepEqual(tabCounts({ tab: 'closed', query: 'status:needs-info', issues }), {
    open: 1,
    closed: 0,
    all: 1,
  });
});

test('extractIssueRefs finds bare and prefixed numbers with their positions', () => {
  assert.deepEqual(extractIssueRefs('blocked by 03'), [{ text: '03', index: 11 }]);
  assert.deepEqual(extractIssueRefs('#03'), [{ text: '03', index: 1 }]);
  assert.deepEqual(extractIssueRefs('03, 05'), [
    { text: '03', index: 0 },
    { text: '05', index: 4 },
  ]);
  assert.deepEqual(extractIssueRefs('none'), []);
  assert.deepEqual(extractIssueRefs(''), []);
});

test('findIssueByRef matches within the same feature, normalizing zero-padding', () => {
  const allIssues = [
    issue({ feature: 'scratch-ui', number: '03' }),
    issue({ feature: 'other-feature', number: '03' }),
  ];
  assert.equal(findIssueByRef('3', 'scratch-ui', allIssues)?.number, '03');
  assert.equal(findIssueByRef('03', 'scratch-ui', allIssues)?.number, '03');
  assert.equal(findIssueByRef('03', 'other-feature', allIssues)?.feature, 'other-feature');
  assert.equal(findIssueByRef('99', 'scratch-ui', allIssues), null);
});

test('blockedBySegments returns a single text segment for "none"', () => {
  assert.deepEqual(blockedBySegments('none', 'scratch-ui', []), [{ type: 'text', value: 'none' }]);
});

test('blockedBySegments resolves a reference to a link segment when the target exists', () => {
  const allIssues = [issue({ feature: 'scratch-ui', number: '01' })];
  assert.deepEqual(blockedBySegments('blocked by 01', 'scratch-ui', allIssues), [
    { type: 'text', value: 'blocked by ' },
    { type: 'link', value: '01', target: allIssues[0] },
  ]);
});

test('blockedBySegments falls back to a text segment when the reference does not resolve', () => {
  assert.deepEqual(blockedBySegments('ticket 99', 'scratch-ui', []), [
    { type: 'text', value: 'ticket ' },
    { type: 'text', value: '99' },
  ]);
});

test('blockedBySegments handles multiple references with text in between', () => {
  const allIssues = [
    issue({ feature: 'scratch-ui', number: '03' }),
    issue({ feature: 'scratch-ui', number: '05' }),
  ];
  assert.deepEqual(blockedBySegments('03, 05', 'scratch-ui', allIssues), [
    { type: 'link', value: '03', target: allIssues[0] },
    { type: 'text', value: ', ' },
    { type: 'link', value: '05', target: allIssues[1] },
  ]);
});

test('parseFrontmatterLines tags fence lines and splits field lines into key/value', () => {
  const raw = [
    '---',
    'Title: Example issue',
    'Status: ready-for-agent',
    'Blocked by: none',
    '---',
  ].join('\n');
  assert.deepEqual(parseFrontmatterLines(raw), [
    { type: 'fence', text: '---' },
    { type: 'field', key: 'Title', value: 'Example issue' },
    { type: 'field', key: 'Status', value: 'ready-for-agent' },
    { type: 'field', key: 'Blocked by', value: 'none' },
    { type: 'fence', text: '---' },
  ]);
});

test('parseFrontmatterLines only splits on the first colon (values may contain colons)', () => {
  const [, field] = parseFrontmatterLines('---\nTitle: Decide: v1 architecture\n---');
  assert.deepEqual(field, { type: 'field', key: 'Title', value: 'Decide: v1 architecture' });
});

test('parseFrontmatterLines falls back to plain text for a line with no colon', () => {
  const [, line] = parseFrontmatterLines('---\nnot a field line\n---');
  assert.deepEqual(line, { type: 'text', text: 'not a field line' });
});
