// Maintainer-side guard, not part of either shipped bundle. `.claude/hooks/lib/paths.mjs` and
// `.seed/scripts/lib/seed-tracker.mjs` each carry their own copy of "is this path a ticket file",
// deliberately — they ship as separately copyable bundles, so neither may import the other (see
// the note in paths.mjs). This test is what makes that duplication safe: it lives in seedling's
// own source tree, where both bundles are present, and fails the moment the two disagree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { isTicketFilePath as hookMatcher } from '../../.claude/hooks/lib/paths.mjs';
import {
  isTicketFilePath as trackerMatcher,
  parseTicketPath,
} from '../../.seed/scripts/lib/seed-tracker.mjs';

const CASES = [
  // Real shapes, both separator styles.
  '.seed/issues/demo/issues/01-do-the-thing.md',
  String.raw`I:\repo\.seed\issues\demo\issues\01-do-the-thing.md`,
  '/home/me/repo/.seed/issues/demo/issues/100-a-very-late-ticket.md',
  // Unnumbered and oddly-named files that are still inside an issues/ directory: both matchers
  // must agree these are ticket files, even though parseTicketPath cannot name a number for them.
  '.seed/issues/demo/issues/notes.md',
  '.seed/issues/demo/issues/05-.md',
  // Not ticket files.
  '.seed/issues/demo/spec.md',
  '.seed/issues/INDEX.md',
  '.seed/issues/demo/issues/01-do-the-thing.txt',
  '.seed/issues/demo/issues/nested/01-deep.md',
  'docs/agents/issue-tracker.md',
  'README.md',
  '',
];

test('both bundles agree on every ticket-path case', () => {
  for (const filePath of CASES) {
    assert.equal(
      trackerMatcher(filePath),
      hookMatcher(filePath),
      `disagreement on ${JSON.stringify(filePath)} — the two copies of the pattern have drifted`,
    );
  }
});

test('both bundles agree on every ticket file actually in this repo', () => {
  const realTickets = globSync('.seed/issues/*/issues/*.md');
  assert.ok(realTickets.length > 0, 'expected this repo to contain ticket files');

  for (const filePath of realTickets) {
    assert.equal(trackerMatcher(filePath), true, `${filePath} should match`);
    assert.equal(hookMatcher(filePath), true, `${filePath} should match`);
  }
});

test('every ticket file in this repo carries the numbered shape parseTicketPath needs', () => {
  // The permissive matcher above is the gate; this asserts the stricter parser is not quietly
  // failing on real files. If this ever fails, a ticket was created outside seed-new-issue.mjs.
  for (const filePath of globSync('.seed/issues/*/issues/*.md')) {
    assert.notEqual(parseTicketPath(filePath), null, `${filePath} has no NN- prefix`);
  }
});
