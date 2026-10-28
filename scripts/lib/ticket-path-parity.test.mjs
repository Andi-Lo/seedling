// Maintainer-side guard over seedling's own tracker data.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globSync } from 'node:fs';
import {
  isTicketFilePath,
  parseTicketPath,
} from '../../.claude/skills/seed/scripts/tracker/tracker.mjs';

test('every ticket file in this repo matches the ticket-path pattern and carries an NN- prefix', () => {
  const realTickets = globSync('.seed/issues/*/issues/*.md');
  assert.ok(realTickets.length > 0, 'expected this repo to contain ticket files');
  for (const filePath of realTickets) {
    assert.equal(isTicketFilePath(filePath), true, `${filePath} should match`);
    assert.notEqual(parseTicketPath(filePath), null, `${filePath} has no NN- prefix`);
  }
});
