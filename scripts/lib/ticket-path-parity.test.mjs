// Maintainer-side guard, not part of either shipped bundle: `.claude/hooks/lib/paths.mjs` and
// `.claude/skills/seed/scripts/tracker/tracker.mjs` deliberately duplicate the ticket-path pattern instead of
// importing across bundles (see paths.mjs). This catches drift between the two copies.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import { isTicketFilePath as hookMatcher } from '../../.claude/hooks/lib/paths.mjs';
import {
  isTicketFilePath as trackerMatcher,
  parseTicketPath,
  VALID_STATUSES as trackerStatuses,
} from '../../.claude/skills/seed/scripts/tracker/tracker.mjs';
import { VALID_STATUSES as skillsContractStatuses } from './skills-contract.mjs';

const CASES = [
  '.seed/issues/demo/issues/01-do-the-thing.md',
  String.raw`I:\repo\.seed\issues\demo\issues\01-do-the-thing.md`,
  '/home/me/repo/.seed/issues/demo/issues/100-a-very-late-ticket.md',
  // Both matchers must agree these are ticket files, even though parseTicketPath can't name a
  // number for them.
  '.seed/issues/demo/issues/notes.md',
  '.seed/issues/demo/issues/05-.md',
  '.seed/issues/demo/spec.md',
  '.seed/.local/INDEX.md',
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
  // Guards against a ticket created outside seed-new-issue.mjs, which the permissive matcher
  // above would still accept.
  for (const filePath of globSync('.seed/issues/*/issues/*.md')) {
    assert.notEqual(parseTicketPath(filePath), null, `${filePath} has no NN- prefix`);
  }
});

test("the skills contract's status list matches the tracker's", () => {
  assert.deepEqual(skillsContractStatuses, trackerStatuses);
});
