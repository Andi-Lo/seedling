#!/usr/bin/env node
// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { readFileSync } from 'node:fs';
import { checkTicketAcStatus } from './lib/seed-tracker.mjs';

function main() {
  const [filePath] = process.argv.slice(2);
  if (!filePath) {
    console.error('Usage: node .seed/scripts/seed-check-ticket.mjs <path>');
    process.exitCode = 1;
    return;
  }

  const content = readFileSync(filePath, 'utf8');
  const result = checkTicketAcStatus(content);
  if (!result) {
    console.error(
      `${filePath}: missing frontmatter block (file must start with a --- ... --- fence)`,
    );
    process.exitCode = 1;
    return;
  }

  if (result.hasAcSection) {
    console.log(
      `${filePath}: Status: ${result.status}, Acceptance criteria: ${result.checked}/${result.total} checked`,
    );
  } else {
    console.log(`${filePath}: Status: ${result.status} (no Acceptance criteria section)`);
  }

  if (result.builtMissing) {
    console.error(
      `${filePath}: Status is "${result.status}" but there is no ## Built section. Before closing ` +
        'done, list each file the ticket created with the convention it follows, plus entry ' +
        'points and seams added (format: .seed/agents/docs/issue-tracker.md).',
    );
    process.exitCode = 1;
  }

  if (result.problem) {
    console.error(
      `${filePath}: Status is "${result.status}" but only ${result.checked}/${result.total} ` +
        'acceptance criteria are checked. Check off all boxes before marking done/resolved, ' +
        'or leave Status at a non-terminal value.',
    );
    process.exitCode = 1;
  }
}

main();
