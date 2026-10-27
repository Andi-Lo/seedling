/* eslint-disable */
// Covers the PostToolUse glue's stdin/stdout contract, which was previously only verifiable by
// hand (see "Manually verifying a hook's stdin/stdout wiring" in .seed/agents/docs/quality-gate-hooks.md).
// Fixtures live in a temp directory rather than under this repo's own .seed/issues/, so the
// deliberately unnumbered ticket below can't be picked up by anything scanning real tickets.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..', '..', '..', '..');
const seedEntry = path.resolve(import.meta.dirname, '..', '..', 'seed.mjs');

let issuesDir;
let scratch;

before(() => {
  scratch = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-hook-')));
  issuesDir = path.join(scratch, '.seed', 'issues', 'demo', 'issues');
  mkdirSync(issuesDir, { recursive: true });
});

after(() => {
  rmSync(scratch, { recursive: true, force: true });
});

function writeTicket(name, content) {
  const filePath = path.join(issuesDir, name);
  writeFileSync(filePath, content);
  return filePath;
}

// The hook shells out to `node .claude/skills/seed/scripts/seed.mjs check-ticket` by relative path, so it has to
// run from the repo root; the ticket itself is addressed absolutely.
function runHook(payload) {
  return JSON.parse(
    execFileSync('node', [seedEntry, 'check-ticket-hook'], {
      cwd: repoRoot,
      input: JSON.stringify(payload),
      encoding: 'utf8',
      stdio: ['pipe', 'pipe', 'pipe'],
    }),
  );
}

function ticket({ status, checked, built = true }) {
  return (
    `---\nTitle: Do the thing\nStatus: ${status}\nBlocked by: none\n---\n\n` +
    `## Acceptance criteria\n\n- [${checked ? 'x' : ' '}] the thing\n` +
    (built ? '\n## Built\n\n- `thing.mjs` — flat layout\n' : '')
  );
}

test('blocks the edit that sets Status: done while an AC box is unchecked', () => {
  const filePath = writeTicket('01-drifted.md', ticket({ status: 'done', checked: false }));
  const decision = runHook({
    tool_input: { file_path: filePath, new_string: 'Status: done\n' },
  });
  assert.equal(decision.decision, 'block');
  assert.match(decision.reason, /0\/1/);
});

test('passes when the same edit lands on a ticket with every box checked', () => {
  const filePath = writeTicket('02-clean.md', ticket({ status: 'done', checked: true }));
  assert.deepEqual(
    runHook({ tool_input: { file_path: filePath, new_string: 'Status: done\n' } }),
    {},
  );
});

test('blocks the edit that sets Status: done on a ticket without a Built section', () => {
  const filePath = writeTicket(
    '04-unbuilt.md',
    ticket({ status: 'done', checked: true, built: false }),
  );
  const decision = runHook({
    tool_input: { file_path: filePath, new_string: 'Status: done\n' },
  });
  assert.equal(decision.decision, 'block');
  assert.match(decision.reason, /## Built/);
});

test('passes when this edit is not the one introducing the terminal status', () => {
  const filePath = writeTicket('03-drifted.md', ticket({ status: 'done', checked: false }));
  assert.deepEqual(
    runHook({ tool_input: { file_path: filePath, new_string: 'some unrelated prose\n' } }),
    {},
  );
});

test('passes for a file outside an issues directory', () => {
  const filePath = path.join(scratch, '.seed', 'issues', 'demo', 'spec.md');
  writeFileSync(filePath, ticket({ status: 'done', checked: false }));
  assert.deepEqual(
    runHook({ tool_input: { file_path: filePath, new_string: 'Status: done\n' } }),
    {},
  );
});

// The gate matches ticket paths permissively on purpose — see the note in lib/seed-tracker.mjs.
// A file with no NN- prefix is one parseTicketPath cannot name, and exactly the kind the AC/status
// gate must still inspect rather than silently wave through.
test('still guards a ticket file whose name has no NN- prefix', () => {
  const filePath = writeTicket('notes.md', ticket({ status: 'done', checked: false }));
  const decision = runHook({
    tool_input: { file_path: filePath, new_string: 'Status: done\n' },
  });
  assert.equal(decision.decision, 'block');
});

test('passes on a malformed payload, a missing file_path, and a nonexistent file', () => {
  assert.deepEqual(runHook({}), {});
  assert.deepEqual(runHook({ tool_input: {} }), {});
  assert.deepEqual(runHook({ tool_input: { file_path: path.join(issuesDir, '99-gone.md') } }), {});
});
