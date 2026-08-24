import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  VALID_STATUSES,
  VALID_TICKET_TYPES,
  parseFrontmatter,
  formatIssueFrontmatter,
  formatWayfinderBody,
  defaultStatusForType,
  validateIssueFrontmatter,
  computeBucket,
  nextIssueNumber,
  slugify,
  issueFilename,
  formatIndexMarkdown,
  isResolvedStatus,
  isBlockedValue,
  checkTicketAcStatus,
  setFrontmatterStatus,
  appendClosureNote,
  parseTicketPath,
  isTicketFilePath,
} from './seed-tracker.mjs';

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

test('computeBucket returns open for no issues', () => {
  assert.equal(computeBucket([]), 'open');
});

test('computeBucket returns open when nothing is done or wontfix', () => {
  assert.equal(computeBucket(['needs-triage', 'ready-for-agent']), 'open');
});

test('computeBucket returns wip when some but not all are done/wontfix', () => {
  assert.equal(computeBucket(['done', 'ready-for-agent']), 'wip');
  assert.equal(computeBucket(['done', 'wontfix', 'needs-triage']), 'wip');
});

test('computeBucket returns done when all are done or wontfix', () => {
  assert.equal(computeBucket(['done', 'done']), 'done');
  assert.equal(computeBucket(['done', 'wontfix']), 'done');
  assert.equal(computeBucket(['wontfix']), 'done');
});

test('computeBucket treats resolved and superseded as resolved too', () => {
  assert.equal(computeBucket(['resolved', 'superseded']), 'done');
  assert.equal(computeBucket(['resolved', 'ready-for-agent']), 'wip');
});

test('isResolvedStatus is true for done/wontfix/resolved/superseded, false otherwise', () => {
  assert.equal(isResolvedStatus('done'), true);
  assert.equal(isResolvedStatus('wontfix'), true);
  assert.equal(isResolvedStatus('resolved'), true);
  assert.equal(isResolvedStatus('superseded'), true);
  assert.equal(isResolvedStatus('ready-for-agent'), false);
  assert.equal(isResolvedStatus('needs-triage'), false);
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

test('formatIndexMarkdown groups entries under Open/In progress/Done headings', () => {
  const md = formatIndexMarkdown([
    { name: 'zeta-feature', bucket: 'open', doneCount: 0, totalCount: 3 },
    { name: 'alpha-feature', bucket: 'wip', doneCount: 2, totalCount: 5 },
    { name: 'beta-feature', bucket: 'done', doneCount: 4, totalCount: 4 },
  ]);
  assert.match(md, /## Open\n\n- \*\*zeta-feature\*\* — 0\/3 done/);
  assert.match(md, /## In progress\n\n- \*\*alpha-feature\*\* — 2\/5 done/);
  assert.match(md, /## Done\n\n- \*\*beta-feature\*\* — 4\/4 done/);
});

test('formatIndexMarkdown sorts entries alphabetically within a group', () => {
  const md = formatIndexMarkdown([
    { name: 'zebra', bucket: 'open', doneCount: 0, totalCount: 1 },
    { name: 'apple', bucket: 'open', doneCount: 0, totalCount: 1 },
  ]);
  const appleIndex = md.indexOf('apple');
  const zebraIndex = md.indexOf('zebra');
  assert.ok(appleIndex < zebraIndex);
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
  });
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
  assert.equal(parseTicketPath('docs/agents/issue-tracker.md'), null);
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
  assert.equal(isTicketFilePath('.seed/issues/INDEX.md'), false);
  assert.equal(isTicketFilePath('.seed/issues/demo/issues/nested/01-deep.md'), false);
  assert.equal(isTicketFilePath('docs/agents/issue-tracker.md'), false);
});
