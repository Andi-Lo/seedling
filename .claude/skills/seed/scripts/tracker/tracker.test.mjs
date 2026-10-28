/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VALID_STATUSES,
  VALID_TICKET_TYPES,
  VALID_STATES,
  parseFrontmatter,
  formatIssueFrontmatter,
  formatWayfinderBody,
  defaultStatusForType,
  validateIssueFrontmatter,
  validateSpecFrontmatter,
  readFeatureState,
  computeBucket,
  nextIssueNumber,
  slugify,
  issueFilename,
  formatIndexMarkdown,
  isResolvedStatus,
  isBlockedValue,
  parseBlockedByReferences,
  topologicalOrder,
  validateBlockedByEdges,
  issueNumberFromFilename,
  checkTicketAcStatus,
  setFrontmatterStatus,
  setFrontmatterBlockedBy,
  appendBlockedBy,
  appendClosureNote,
  parseTicketPath,
  isTicketFilePath,
} from './tracker.mjs';

test('parseFrontmatter extracts ordered fields and body from a valid block', () => {
  const content =
    '---\nTitle: Do the thing\nStatus: done\nBlocked by: none\n---\n\n## What to build\n';
  const result = parseFrontmatter(content);
  assert.deepEqual(result.fields, [
    { key: 'Title', value: 'Do the thing' },
    { key: 'Status', value: 'done' },
    { key: 'Blocked by', value: 'none' },
  ]);
  assert.equal(result.body, '\n## What to build\n');
});

test('parseFrontmatter tolerates CRLF line endings (e.g. a Windows checkout without .gitattributes normalization)', () => {
  const content =
    '---\r\nTitle: Do the thing\r\nStatus: done\r\nBlocked by: none\r\n---\r\n\r\n## What to build\r\n';
  const result = parseFrontmatter(content);
  assert.deepEqual(result.fields, [
    { key: 'Title', value: 'Do the thing' },
    { key: 'Status', value: 'done' },
    { key: 'Blocked by', value: 'none' },
  ]);
});

test('parseFrontmatter splits only on the first colon, preserving colons in the value', () => {
  const content =
    '---\nTitle: `scripts/setup.mjs`: Node version check\nStatus: done\nBlocked by: none\n---\nbody';
  const result = parseFrontmatter(content);
  assert.equal(result.fields[0].value, '`scripts/setup.mjs`: Node version check');
});

test('parseFrontmatter returns null when content has no opening fence', () => {
  assert.equal(parseFrontmatter('# Title\n\nStatus: done\n'), null);
});

test('parseFrontmatter returns null when the closing fence is missing', () => {
  assert.equal(parseFrontmatter('---\nTitle: x\nStatus: done\n'), null);
});

test('formatIssueFrontmatter produces a block parseFrontmatter can round-trip', () => {
  const block = formatIssueFrontmatter({
    title: 'Do the thing',
    status: 'ready-for-agent',
    blockedBy: 'none',
  });
  const parsed = parseFrontmatter(block + '\nbody text');
  assert.deepEqual(parsed.fields, [
    { key: 'Title', value: 'Do the thing' },
    { key: 'Status', value: 'ready-for-agent' },
    { key: 'Blocked by', value: 'none' },
  ]);
});

test('validateIssueFrontmatter accepts a well-formed file', () => {
  const content =
    formatIssueFrontmatter({
      title: 'Do the thing',
      status: 'done',
      blockedBy: 'none',
    }) + '\n## What to build\n';
  assert.deepEqual(validateIssueFrontmatter(content), []);
});

test('validateIssueFrontmatter reports a missing frontmatter block', () => {
  const errors = validateIssueFrontmatter('# Title\n\nStatus: done\n');
  assert.equal(errors.length, 1);
  assert.match(errors[0], /missing frontmatter block/i);
});

test('validateIssueFrontmatter reports fields out of order', () => {
  const content = '---\nStatus: done\nTitle: x\nBlocked by: none\n---\nbody';
  const errors = validateIssueFrontmatter(content);
  assert.match(errors.join('\n'), /expected field order/i);
});

test('validateIssueFrontmatter reports a missing required field', () => {
  const content = '---\nTitle: x\nStatus: done\n---\nbody';
  const errors = validateIssueFrontmatter(content);
  assert.match(errors.join('\n'), /expected field order/i);
});

test('validateIssueFrontmatter reports an invalid Status value', () => {
  const content = '---\nTitle: x\nStatus: ready-for-review\nBlocked by: none\n---\nbody';
  const errors = validateIssueFrontmatter(content);
  assert.match(errors.join('\n'), /invalid Status/i);
  assert.match(errors.join('\n'), new RegExp(VALID_STATUSES.join('|')));
});

test('validateIssueFrontmatter reports an empty Title or Blocked by', () => {
  const content = '---\nTitle:\nStatus: done\nBlocked by:\n---\nbody';
  const errors = validateIssueFrontmatter(content);
  assert.match(errors.join('\n'), /Title/);
  assert.match(errors.join('\n'), /Blocked by/);
});

test('validateIssueFrontmatter rejects a Title containing ": " when checkColonRule is on (breaks GitHub\'s YAML front-matter preview)', () => {
  const content = '---\nTitle: Decide: v1 architecture\nStatus: done\nBlocked by: none\n---\nbody';
  const errors = validateIssueFrontmatter(content, { checkColonRule: true });
  assert.match(errors.join('\n'), /Title must not contain ": "/);
});

test('validateIssueFrontmatter rejects a Blocked by value containing ": " when checkColonRule is on', () => {
  const content =
    '---\nTitle: Do the thing\nStatus: done\nBlocked by: waiting on: design\n---\nbody';
  const errors = validateIssueFrontmatter(content, { checkColonRule: true });
  assert.match(errors.join('\n'), /Blocked by must not contain ": "/);
});

test('validateIssueFrontmatter accepts a colon not followed by a space (not the YAML-breaking pattern)', () => {
  const content = '---\nTitle: See RFC:1234\nStatus: done\nBlocked by: none\n---\nbody';
  assert.deepEqual(validateIssueFrontmatter(content, { checkColonRule: true }), []);
});

test('validateIssueFrontmatter ignores the colon rule by default (checkColonRule off), for repos with pre-existing violations', () => {
  const content = '---\nTitle: Decide: v1 architecture\nStatus: done\nBlocked by: none\n---\nbody';
  assert.deepEqual(validateIssueFrontmatter(content), []);
});

test('computeBucket returns parked for no issues at all', () => {
  assert.equal(computeBucket([]), 'parked');
});

test('computeBucket returns open when nothing is done and at least one actionable ticket exists', () => {
  assert.equal(computeBucket(['ready-for-agent']), 'open');
  assert.equal(computeBucket(['needs-triage', 'ready-for-agent']), 'open');
});

test('computeBucket returns wip when at least one actionable ticket remains alongside a done one', () => {
  assert.equal(computeBucket(['done', 'ready-for-agent']), 'wip');
  assert.equal(computeBucket(['done', 'wontfix', 'ready-for-agent', 'needs-triage']), 'wip');
});

test('computeBucket returns done for an effort with every ticket terminal', () => {
  assert.equal(computeBucket(['done', 'done']), 'done');
  assert.equal(computeBucket(['done', 'wontfix']), 'done');
  assert.equal(computeBucket(['wontfix']), 'done');
  assert.equal(computeBucket(['done', 'done'], 'effort'), 'done');
});

test('computeBucket treats resolved and superseded as resolved too', () => {
  assert.equal(computeBucket(['resolved', 'superseded']), 'done');
  assert.equal(computeBucket(['resolved', 'ready-for-agent']), 'wip');
});

test('computeBucket returns parked, never done, for an area with every ticket terminal', () => {
  assert.equal(computeBucket(['done', 'done'], 'area'), 'parked');
  assert.equal(computeBucket(['wontfix'], 'area'), 'parked');
  assert.equal(computeBucket(['resolved', 'superseded'], 'area'), 'parked');
});

test('computeBucket does not affect open/wip buckets for an area — only the all-terminal case', () => {
  assert.equal(computeBucket(['ready-for-agent'], 'area'), 'open');
  assert.equal(computeBucket(['done', 'ready-for-agent'], 'area'), 'wip');
});

test('computeBucket returns parked when every non-terminal ticket is needs-triage', () => {
  assert.equal(computeBucket(['needs-triage']), 'parked');
  assert.equal(computeBucket(['needs-triage', 'needs-triage']), 'parked');
});

test('computeBucket returns parked when the only non-terminal tickets are needs-triage, even alongside a done ticket', () => {
  assert.equal(computeBucket(['needs-triage', 'done']), 'parked');
});

// --- State: frontmatter on spec.md (tracker-lifecycle/03) ---

test('VALID_STATES lists exactly effort and area', () => {
  assert.deepEqual(VALID_STATES, ['effort', 'area']);
});

test('readFeatureState returns effort for a spec with no frontmatter fence at all', () => {
  assert.equal(readFeatureState('## Problem Statement\n\nSome prose.\n'), 'effort');
});

test('readFeatureState returns effort when there is no spec.md (null/undefined content)', () => {
  assert.equal(readFeatureState(null), 'effort');
  assert.equal(readFeatureState(undefined), 'effort');
});

test('readFeatureState returns effort for a fenced spec with no State: line', () => {
  assert.equal(readFeatureState('---\nTitle: x\n---\n\n## What to build\n'), 'effort');
});

test('readFeatureState returns area for State: area', () => {
  assert.equal(readFeatureState('---\nState: area\n---\n\n## What to build\n'), 'area');
});

test('readFeatureState returns effort for an explicit State: effort', () => {
  assert.equal(readFeatureState('---\nState: effort\n---\n\n## What to build\n'), 'effort');
});

test('readFeatureState falls back to effort for an unrecognized State value (validation is a separate concern)', () => {
  assert.equal(readFeatureState('---\nState: bogus\n---\n\n## What to build\n'), 'effort');
});

test('validateSpecFrontmatter tolerates a spec with no frontmatter fence at all', () => {
  assert.deepEqual(validateSpecFrontmatter('## Problem Statement\n\nSome prose.\n'), []);
});

test('validateSpecFrontmatter tolerates a fenced spec with no State: line', () => {
  assert.deepEqual(validateSpecFrontmatter('---\nTitle: x\n---\n\nbody\n'), []);
});

test('validateSpecFrontmatter accepts State: effort and State: area', () => {
  assert.deepEqual(validateSpecFrontmatter('---\nState: effort\n---\n\nbody\n'), []);
  assert.deepEqual(validateSpecFrontmatter('---\nState: area\n---\n\nbody\n'), []);
});

test('validateSpecFrontmatter rejects a State value other than effort/area', () => {
  const errors = validateSpecFrontmatter('---\nState: done\n---\n\nbody\n');
  assert.equal(errors.length, 1);
  assert.match(errors[0], /invalid State/i);
  assert.match(errors[0], /effort/);
  assert.match(errors[0], /area/);
});

test('isResolvedStatus is true for done/wontfix/resolved/superseded, false otherwise', () => {
  assert.equal(isResolvedStatus('done'), true);
  assert.equal(isResolvedStatus('wontfix'), true);
  assert.equal(isResolvedStatus('resolved'), true);
  assert.equal(isResolvedStatus('superseded'), true);
  assert.equal(isResolvedStatus('ready-for-agent'), false);
  assert.equal(isResolvedStatus('needs-triage'), false);
});

test('issueNumberFromFilename reads the leading NN- prefix', () => {
  assert.equal(issueNumberFromFilename('05-late-prerequisite.md'), '05');
  assert.equal(issueNumberFromFilename('100-past-two-digits.md'), '100');
});

test('issueNumberFromFilename returns undefined for a filename with no numeric prefix', () => {
  assert.equal(issueNumberFromFilename('INDEX.md'), undefined);
});

test('nextIssueNumber starts at 01 for an empty directory', () => {
  assert.equal(nextIssueNumber([]), '01');
});

test('nextIssueNumber increments from the highest existing number, ignoring gaps', () => {
  assert.equal(nextIssueNumber(['01-foo.md', '02-bar.md']), '03');
  assert.equal(nextIssueNumber(['01-foo.md', '05-baz.md']), '06');
});

test('nextIssueNumber pads to two digits and grows naturally past 99', () => {
  assert.equal(nextIssueNumber(['09-foo.md']), '10');
  assert.equal(nextIssueNumber(['99-foo.md']), '100');
});

test('slugify lowercases, strips punctuation, and dashes spaces', () => {
  assert.equal(slugify('Layout shell: full-bleed map'), 'layout-shell-full-bleed-map');
  assert.equal(slugify('`scripts/setup.mjs` check'), 'scripts-setup-mjs-check');
});

test('issueFilename combines the number and slugified title', () => {
  assert.equal(issueFilename('07', 'Stop swap'), '07-stop-swap.md');
});

test('formatIndexMarkdown groups entries under In progress/Open/Parked/Done headings, in that order', () => {
  const md = formatIndexMarkdown([
    { name: 'zeta-feature', bucket: 'open', doneCount: 0, totalCount: 3 },
    { name: 'alpha-feature', bucket: 'wip', doneCount: 2, totalCount: 5 },
    { name: 'beta-feature', bucket: 'done', doneCount: 4, totalCount: 4 },
    { name: 'gamma-feature', bucket: 'parked', doneCount: 0, totalCount: 2 },
  ]);
  assert.match(md, /## In progress\n\n- \*\*alpha-feature\*\* — 2\/5 done/);
  assert.match(md, /## Open\n\n- \*\*zeta-feature\*\* — 0\/3 done/);
  assert.match(md, /## Parked\n\n- \*\*gamma-feature\*\* — 0\/2 done/);
  assert.match(md, /## Done\n\n- \*\*beta-feature\*\* — 4\/4 done/);

  const order = ['## In progress', '## Open', '## Parked', '## Done'].map((h) => md.indexOf(h));
  assert.deepEqual(
    order,
    [...order].sort((a, b) => a - b),
  );
});

test('formatIndexMarkdown sorts Open/Parked/Done entries alphabetically within their group', () => {
  for (const bucket of ['open', 'parked', 'done']) {
    const md = formatIndexMarkdown([
      { name: 'zebra', bucket, doneCount: 0, totalCount: 1 },
      { name: 'apple', bucket, doneCount: 0, totalCount: 1 },
    ]);
    const appleIndex = md.indexOf('apple');
    const zebraIndex = md.indexOf('zebra');
    assert.ok(appleIndex < zebraIndex, `expected apple before zebra in bucket ${bucket}`);
  }
});

test('formatIndexMarkdown sorts In progress entries by last activity, most recent first', () => {
  const md = formatIndexMarkdown([
    { name: 'oldest', bucket: 'wip', doneCount: 1, totalCount: 2, lastActivity: 100 },
    { name: 'newest', bucket: 'wip', doneCount: 1, totalCount: 2, lastActivity: 300 },
    { name: 'middle', bucket: 'wip', doneCount: 1, totalCount: 2, lastActivity: 200 },
  ]);
  const newestIndex = md.indexOf('newest');
  const middleIndex = md.indexOf('middle');
  const oldestIndex = md.indexOf('oldest');
  assert.ok(newestIndex < middleIndex);
  assert.ok(middleIndex < oldestIndex);
});

test("formatIndexMarkdown shows 'no tickets yet' for a dir with zero issues", () => {
  const md = formatIndexMarkdown([
    { name: 'fresh-idea', bucket: 'open', doneCount: 0, totalCount: 0 },
  ]);
  assert.match(md, /\*\*fresh-idea\*\* — no tickets yet/);
});

test("formatIndexMarkdown renders '_none_' for an empty group", () => {
  const md = formatIndexMarkdown([{ name: 'solo', bucket: 'done', doneCount: 1, totalCount: 1 }]);
  assert.match(md, /## Open\n\n_none_/);
  assert.match(md, /## In progress\n\n_none_/);
  assert.match(md, /## Parked\n\n_none_/);
});

test('formatIndexMarkdown nests per-issue lines under an open/wip entry, ascending by number', () => {
  const md = formatIndexMarkdown([
    {
      name: 'my-feature',
      bucket: 'wip',
      doneCount: 1,
      totalCount: 2,
      issues: [
        { number: '02', title: 'Second thing', status: 'needs-triage', blocked: false },
        { number: '01', title: 'First thing', status: 'done', blocked: false },
      ],
    },
  ]);
  const firstIndex = md.indexOf('01 — First thing — done');
  const secondIndex = md.indexOf('02 — Second thing — needs-triage');
  assert.ok(firstIndex > -1 && secondIndex > -1);
  assert.ok(firstIndex < secondIndex);
});

test('formatIndexMarkdown orders per-issue lines by dependency, not just number, when a late prerequisite blocks an earlier ticket', () => {
  const md = formatIndexMarkdown([
    {
      name: 'my-feature',
      bucket: 'open',
      doneCount: 0,
      totalCount: 2,
      issues: [
        {
          number: '01',
          title: 'Earlier ticket',
          status: 'needs-info',
          blocked: true,
          blockedBy: '05',
        },
        {
          number: '05',
          title: 'Late prerequisite',
          status: 'ready-for-agent',
          blocked: false,
          blockedBy: 'none',
        },
      ],
    },
  ]);
  const blockerIndex = md.indexOf('05 — Late prerequisite');
  const blockedIndex = md.indexOf('01 — Earlier ticket');
  assert.ok(blockerIndex > -1 && blockedIndex > -1);
  assert.ok(
    blockerIndex < blockedIndex,
    'the prerequisite (05) should render before the ticket it blocks (01)',
  );
});

test('formatIndexMarkdown appends a (blocked) marker for blocked issues', () => {
  const md = formatIndexMarkdown([
    {
      name: 'my-feature',
      bucket: 'open',
      doneCount: 0,
      totalCount: 1,
      issues: [{ number: '01', title: 'Blocked thing', status: 'needs-info', blocked: true }],
    },
  ]);
  assert.match(md, /- 01 — Blocked thing — needs-info \(blocked\)/);
});

test('formatIndexMarkdown does not nest issue lines under a done entry', () => {
  const md = formatIndexMarkdown([
    {
      name: 'my-feature',
      bucket: 'done',
      doneCount: 1,
      totalCount: 1,
      issues: [{ number: '01', title: 'Finished thing', status: 'done', blocked: false }],
    },
  ]);
  assert.doesNotMatch(md, /Finished thing/);
  assert.match(md, /\*\*my-feature\*\* — 1\/1 done/);
});

test('isBlockedValue is false for "none" (any casing/whitespace), true otherwise', () => {
  assert.equal(isBlockedValue('none'), false);
  assert.equal(isBlockedValue(' None '), false);
  assert.equal(isBlockedValue('03'), true);
  assert.equal(isBlockedValue(''), false);
});

test('parseBlockedByReferences extracts numbered references, comma-separated', () => {
  assert.deepEqual(parseBlockedByReferences('01, 03'), ['01', '03']);
  assert.deepEqual(parseBlockedByReferences('05,06'), ['05', '06']);
});

test('parseBlockedByReferences reads a leading number even with trailing free text', () => {
  assert.deepEqual(parseBlockedByReferences('22 - Cap the length of a memory entry'), ['22']);
});

test('parseBlockedByReferences accepts an optional leading #', () => {
  assert.deepEqual(parseBlockedByReferences('#01, #03'), ['01', '03']);
});

test('parseBlockedByReferences leaves pure free text alone', () => {
  assert.deepEqual(parseBlockedByReferences('design review pending'), []);
  assert.deepEqual(parseBlockedByReferences('none'), []);
});

test('parseBlockedByReferences returns an empty array for a falsy value', () => {
  assert.deepEqual(parseBlockedByReferences(''), []);
  assert.deepEqual(parseBlockedByReferences(undefined), []);
});

test('topologicalOrder puts a blocker before the ticket it blocks, even out of numeric order', () => {
  const issues = [
    { number: '01', blockedBy: '05' },
    { number: '05', blockedBy: 'none' },
  ];
  const order = topologicalOrder(issues).map((i) => i.number);
  assert.deepEqual(order, ['05', '01']);
});

test('topologicalOrder falls back to numeric order among tickets with no unmet blockers', () => {
  const issues = [
    { number: '03', blockedBy: 'none' },
    { number: '01', blockedBy: 'none' },
    { number: '02', blockedBy: 'none' },
  ];
  const order = topologicalOrder(issues).map((i) => i.number);
  assert.deepEqual(order, ['01', '02', '03']);
});

test('topologicalOrder ignores a reference to a ticket outside the given set', () => {
  const issues = [{ number: '01', blockedBy: '99' }];
  const order = topologicalOrder(issues).map((i) => i.number);
  assert.deepEqual(order, ['01']);
});

test('topologicalOrder still returns every ticket when the graph has a cycle', () => {
  const issues = [
    { number: '01', blockedBy: '02' },
    { number: '02', blockedBy: '01' },
  ];
  const order = topologicalOrder(issues).map((i) => i.number);
  assert.deepEqual(order.sort(), ['01', '02']);
});

test('topologicalOrder carries every field on the original issue objects through unchanged', () => {
  const issues = [{ number: '01', blockedBy: 'none', title: 'First thing', status: 'open' }];
  assert.deepEqual(topologicalOrder(issues), issues);
});

test('validateBlockedByEdges passes a feature with only resolvable references', () => {
  const issues = [
    { number: '01', blockedBy: 'none' },
    { number: '02', blockedBy: '01' },
  ];
  assert.deepEqual(validateBlockedByEdges(issues), []);
});

test('validateBlockedByEdges leaves free-text Blocked by values alone', () => {
  const issues = [{ number: '01', blockedBy: 'design review pending' }];
  assert.deepEqual(validateBlockedByEdges(issues), []);
});

test('validateBlockedByEdges flags a reference to a ticket number that does not exist in the feature', () => {
  const issues = [{ number: '01', blockedBy: '07' }];
  const errors = validateBlockedByEdges(issues);
  assert.equal(errors.length, 1);
  assert.match(errors[0], /ticket 01: Blocked by references "07", which doesn't exist/);
});

test('validateBlockedByEdges flags a dependency cycle', () => {
  const issues = [
    { number: '01', blockedBy: '02' },
    { number: '02', blockedBy: '01' },
  ];
  const errors = validateBlockedByEdges(issues);
  assert.ok(errors.some((e) => /dependency cycle/.test(e)));
});

test('defaultStatusForType returns ready-for-agent for research', () => {
  assert.equal(defaultStatusForType('research'), 'ready-for-agent');
});

test('defaultStatusForType returns needs-triage for prototype, grilling, and task', () => {
  assert.equal(defaultStatusForType('prototype'), 'needs-triage');
  assert.equal(defaultStatusForType('grilling'), 'needs-triage');
  assert.equal(defaultStatusForType('task'), 'needs-triage');
});

test('VALID_TICKET_TYPES lists the four wayfinder types', () => {
  assert.deepEqual(VALID_TICKET_TYPES, ['research', 'prototype', 'grilling', 'task']);
});

test('formatWayfinderBody emits the Type line and a TODO Question section', () => {
  const body = formatWayfinderBody('research');
  assert.equal(body, '\nType: research\n\n## Question\n\nTODO\n');
});

test('checkTicketAcStatus flags Status: done with unchecked AC boxes as a problem', () => {
  const content =
    formatIssueFrontmatter({ title: 'x', status: 'done', blockedBy: 'none' }) +
    '\n## Acceptance criteria\n\n- [x] one\n- [ ] two\n';
  const result = checkTicketAcStatus(content);
  assert.deepEqual(result, {
    status: 'done',
    hasAcSection: true,
    checked: 1,
    total: 2,
    problem: true,
    builtMissing: true,
  });
});

test('checkTicketAcStatus flags Status: resolved with unchecked AC boxes as a problem', () => {
  const content =
    formatIssueFrontmatter({ title: 'x', status: 'resolved', blockedBy: 'none' }) +
    '\n## Acceptance criteria\n\n- [ ] one\n';
  assert.equal(checkTicketAcStatus(content).problem, true);
});

test('checkTicketAcStatus does not flag Status: done once every AC box is checked', () => {
  const content =
    formatIssueFrontmatter({ title: 'x', status: 'done', blockedBy: 'none' }) +
    '\n## Acceptance criteria\n\n- [x] one\n- [x] two\n';
  const result = checkTicketAcStatus(content);
  assert.deepEqual(result, {
    status: 'done',
    hasAcSection: true,
    checked: 2,
    total: 2,
    problem: false,
    builtMissing: true,
  });
});

test('checkTicketAcStatus does not flag wontfix/superseded regardless of AC checkbox state', () => {
  for (const status of ['wontfix', 'superseded']) {
    const content =
      formatIssueFrontmatter({ title: 'x', status, blockedBy: 'none' }) +
      '\n## Acceptance criteria\n\n- [ ] one\n';
    assert.equal(checkTicketAcStatus(content).problem, false);
  }
});

test('checkTicketAcStatus does not flag non-terminal statuses regardless of AC checkbox state', () => {
  const content =
    formatIssueFrontmatter({ title: 'x', status: 'ready-for-agent', blockedBy: 'none' }) +
    '\n## Acceptance criteria\n\n- [ ] one\n';
  assert.equal(checkTicketAcStatus(content).problem, false);
});

test('checkTicketAcStatus reports hasAcSection: false for wayfinder-shaped tickets (## Answer, not ## Acceptance criteria)', () => {
  const content =
    formatIssueFrontmatter({ title: 'x', status: 'resolved', blockedBy: 'none' }) +
    '\nType: research\n\n## Question\n\nWhat?\n\n## Answer\n\nBecause.\n';
  const result = checkTicketAcStatus(content);
  assert.deepEqual(result, {
    status: 'resolved',
    hasAcSection: false,
    checked: 0,
    total: 0,
    problem: false,
    builtMissing: false,
  });
});

test('checkTicketAcStatus only counts checkboxes within the Acceptance criteria section, not later sections', () => {
  const content =
    formatIssueFrontmatter({ title: 'x', status: 'done', blockedBy: 'none' }) +
    '\n## Acceptance criteria\n\n- [x] one\n\n## Comments\n\n- [ ] not an AC box\n';
  const result = checkTicketAcStatus(content);
  assert.deepEqual(result, {
    status: 'done',
    hasAcSection: true,
    checked: 1,
    total: 1,
    problem: false,
    builtMissing: true,
  });
});

test('checkTicketAcStatus requires a non-empty Built section for done and nothing else', () => {
  const ticket = (status, tail) =>
    formatIssueFrontmatter({ title: 'x', status, blockedBy: 'none' }) +
    '\n## Acceptance criteria\n\n- [x] one\n' +
    tail;
  const built = '\n## Built\n\n- `a.mjs` — flat layout\n';
  const emptyBuilt = '\n## Built\n\n## Comments\n\nLater.\n';

  assert.equal(checkTicketAcStatus(ticket('done', built)).builtMissing, false);
  assert.equal(checkTicketAcStatus(ticket('done', emptyBuilt)).builtMissing, true);
  assert.equal(
    checkTicketAcStatus(ticket('done', '\n## Built-in helpers\n\nx\n')).builtMissing,
    true,
  );
  for (const status of ['resolved', 'wontfix', 'superseded', 'claimed']) {
    assert.equal(checkTicketAcStatus(ticket(status, '')).builtMissing, false);
  }
});

test('checkTicketAcStatus returns null for a file with no parseable frontmatter', () => {
  assert.equal(checkTicketAcStatus('# Title\n\nno frontmatter here\n'), null);
});

test('setFrontmatterStatus rewrites the Status line inside the frontmatter block', () => {
  const content =
    '---\nTitle: Do the thing\nStatus: ready-for-agent\nBlocked by: none\n---\n\n## What to build\n';
  assert.equal(
    setFrontmatterStatus(content, 'claimed'),
    '---\nTitle: Do the thing\nStatus: claimed\nBlocked by: none\n---\n\n## What to build\n',
  );
});

test('setFrontmatterStatus leaves a Status-looking line in the body alone', () => {
  const content =
    '---\nTitle: x\nStatus: claimed\nBlocked by: none\n---\n\nThe hook matches `Status: done` lines.\n';
  const result = setFrontmatterStatus(content, 'done');
  assert.match(result, /^---\nTitle: x\nStatus: done\n/);
  assert.match(result, /The hook matches `Status: done` lines\.\n$/);
});

test('setFrontmatterStatus normalizes CRLF input to LF', () => {
  const content = '---\r\nTitle: x\r\nStatus: claimed\r\nBlocked by: none\r\n---\r\n\r\nbody\r\n';
  assert.equal(
    setFrontmatterStatus(content, 'done'),
    '---\nTitle: x\nStatus: done\nBlocked by: none\n---\n\nbody\n',
  );
});

test('setFrontmatterStatus returns null when there is no parseable frontmatter', () => {
  assert.equal(setFrontmatterStatus('no frontmatter\n', 'done'), null);
});

test('setFrontmatterBlockedBy rewrites the Blocked by line inside the frontmatter block', () => {
  const content =
    '---\nTitle: Do the thing\nStatus: ready-for-agent\nBlocked by: none\n---\n\nbody\n';
  assert.equal(
    setFrontmatterBlockedBy(content, '01, 05'),
    '---\nTitle: Do the thing\nStatus: ready-for-agent\nBlocked by: 01, 05\n---\n\nbody\n',
  );
});

test('setFrontmatterBlockedBy returns null when there is no parseable frontmatter', () => {
  assert.equal(setFrontmatterBlockedBy('no frontmatter\n', '01'), null);
});

test('appendBlockedBy replaces "none" outright', () => {
  assert.equal(appendBlockedBy('none', '05'), '05');
});

test('appendBlockedBy appends to an existing value', () => {
  assert.equal(appendBlockedBy('01', '05'), '01, 05');
  assert.equal(appendBlockedBy('01, 03', '05'), '01, 03, 05');
});

test('appendClosureNote adds a Comments section when the ticket has none', () => {
  const content =
    '---\nTitle: x\nStatus: done\nBlocked by: none\n---\n\n## What to build\n\nStuff.\n';
  assert.equal(
    appendClosureNote(content, 'Verified against staging after the merge.'),
    content + '\n## Comments\n\nVerified against staging after the merge.\n',
  );
});

test('appendClosureNote appends into an existing Comments section', () => {
  const content =
    '---\nTitle: x\nStatus: done\nBlocked by: none\n---\n\n## Comments\n\nEarlier note.\n';
  assert.equal(
    appendClosureNote(content, 'Later note.'),
    '---\nTitle: x\nStatus: done\nBlocked by: none\n---\n\n## Comments\n\nEarlier note.\n\nLater note.\n',
  );
});

test('appendClosureNote inserts inside the Comments section, not at the end of the file', () => {
  const content =
    '---\nTitle: x\nStatus: done\nBlocked by: none\n---\n\n## Comments\n\nEarlier note.\n\n## Blocked by\n\nNothing.\n';
  assert.equal(
    appendClosureNote(content, 'Later note.'),
    '---\nTitle: x\nStatus: done\nBlocked by: none\n---\n\n## Comments\n\nEarlier note.\n\nLater note.\n\n## Blocked by\n\nNothing.\n',
  );
});

test('parseTicketPath splits a ticket path into feature, number, and slug', () => {
  assert.deepEqual(parseTicketPath('.seed/issues/harness-hardening/issues/04-do-the-thing.md'), {
    feature: 'harness-hardening',
    number: '04',
    slug: 'do-the-thing',
  });
});

test('parseTicketPath handles absolute Windows paths', () => {
  assert.deepEqual(parseTicketPath(String.raw`I:\repo\.seed\issues\demo\issues\01-x.md`), {
    feature: 'demo',
    number: '01',
    slug: 'x',
  });
});

test('parseTicketPath returns null for a non-ticket path', () => {
  assert.equal(parseTicketPath('.seed/issues/demo/spec.md'), null);
  assert.equal(parseTicketPath('.claude/skills/seed/docs/issue-tracker.md'), null);
});

test('parseTicketPath returns null for a ticket file with no NN- prefix', () => {
  assert.equal(parseTicketPath('.seed/issues/demo/issues/notes.md'), null);
  assert.equal(parseTicketPath('.seed/issues/demo/issues/05-.md'), null);
});

test('isTicketFilePath matches any .md directly inside an issues directory', () => {
  assert.equal(isTicketFilePath('.seed/issues/demo/issues/01-do-the-thing.md'), true);
  assert.equal(isTicketFilePath(String.raw`I:\repo\.seed\issues\demo\issues\01-x.md`), true);
});

test('isTicketFilePath stays permissive where parseTicketPath does not', () => {
  // The gate must not skip a file just because it lacks a number — see the note in seed-tracker.
  for (const filePath of ['.seed/issues/demo/issues/notes.md', '.seed/issues/demo/issues/05-.md']) {
    assert.equal(isTicketFilePath(filePath), true);
    assert.equal(parseTicketPath(filePath), null);
  }
});

test('isTicketFilePath rejects specs, the index, and files outside an issues directory', () => {
  assert.equal(isTicketFilePath('.seed/issues/demo/spec.md'), false);
  assert.equal(isTicketFilePath('.seed/.local/INDEX.md'), false);
  assert.equal(isTicketFilePath('.seed/issues/demo/issues/nested/01-deep.md'), false);
  assert.equal(isTicketFilePath('.claude/skills/seed/docs/issue-tracker.md'), false);
});

test('checkTicketAcStatus counts boxes under a heading with trailing text, and ignores an inline mention', () => {
  const content =
    formatIssueFrontmatter({ title: 'x', status: 'done', blockedBy: 'none' }) +
    '\nNo `## Acceptance criteria` scaffold here.\n\n## Acceptance criteria (v2)\n\n- [ ] one\n' +
    '\n## Built (first pass)\n\n- `a.mjs` — flat layout\n';
  const result = checkTicketAcStatus(content);
  assert.equal(result.hasAcSection, true);
  assert.equal(result.problem, true);
  assert.equal(result.builtMissing, false);
});
