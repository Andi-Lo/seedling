// Maintainer-side guards over seedling's own tracker data and the one status list
// skills-contract.mjs keeps beside the tracker's, because it still ships through `apply`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import {
  isTicketFilePath,
  parseTicketPath,
  VALID_STATUSES as trackerStatuses,
} from '../../.claude/skills/seed/scripts/tracker/tracker.mjs';
import { VALID_STATUSES as skillsContractStatuses } from './skills-contract.mjs';

test('every ticket file in this repo matches the ticket-path pattern and carries an NN- prefix', () => {
  const realTickets = globSync('.seed/issues/*/issues/*.md');
  assert.ok(realTickets.length > 0, 'expected this repo to contain ticket files');
  for (const filePath of realTickets) {
    assert.equal(isTicketFilePath(filePath), true, `${filePath} should match`);
    assert.notEqual(parseTicketPath(filePath), null, `${filePath} has no NN- prefix`);
  }
});

test("the skills contract's status list matches the tracker's", () => {
  assert.deepEqual(skillsContractStatuses, trackerStatuses);
});
