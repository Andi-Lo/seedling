/* eslint-disable */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..', '..', '..', '..');
const seedEntry = path.resolve(import.meta.dirname, '..', '..', 'seed.mjs');
// Scratch tickets live in an OS temp dir, not under `.seed/issues/`, so that a
// concurrent `node --test` run walking `.seed/issues/` (e.g. dist-build's real-build
// tests) can't trip over this suite creating and removing files mid-walk. The script
// under test reads whatever path it's handed, so the location is irrelevant to it.
let scratchRoot;
let issuesDir;

function writeTicket(name, content) {
  const filePath = path.join(issuesDir, name);
  writeFileSync(filePath, content);
  return filePath;
}

function run(filePath) {
  return execFileSync('node', [seedEntry, 'check-ticket', filePath], {
    cwd: repoRoot,
    encoding: 'utf8',
  });
}

function runExpectingFailure(filePath) {
  try {
    run(filePath);
    assert.fail('expected the script to exit with an error');
  } catch (error) {
    return error;
  }
}

before(() => {
  scratchRoot = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-check-ticket-')));
  issuesDir = path.join(scratchRoot, 'issues');
  mkdirSync(issuesDir, { recursive: true });
});

after(() => {
  rmSync(scratchRoot, { recursive: true, force: true });
});

test('exits non-zero and names Status + checked/total when done has unchecked AC boxes', () => {
  const filePath = writeTicket(
    '01-drifted.md',
    '---\nTitle: Drifted\nStatus: done\nBlocked by: none\n---\n\n' +
      '## Acceptance criteria\n\n- [x] one\n- [ ] two\n',
  );
  const error = runExpectingFailure(filePath);
  const output = error.stdout.toString() + error.stderr.toString();
  assert.match(output, /Status: done/);
  assert.match(output, /1\/2 checked/);
});

test('exits 0 when done has every AC box checked', () => {
  const filePath = writeTicket(
    '02-clean.md',
    '---\nTitle: Clean\nStatus: done\nBlocked by: none\n---\n\n' +
      '## Acceptance criteria\n\n- [x] one\n- [x] two\n\n## Built\n\n- `a.mjs` — flat layout\n',
  );
  const output = run(filePath);
  assert.match(output, /Status: done, Acceptance criteria: 2\/2 checked/);
});

test('exits 0 for wontfix/superseded regardless of AC checkbox state', () => {
  for (const status of ['wontfix', 'superseded']) {
    const filePath = writeTicket(
      `03-${status}.md`,
      `---\nTitle: ${status} thing\nStatus: ${status}\nBlocked by: none\n---\n\n` +
        '## Acceptance criteria\n\n- [ ] one\n',
    );
    run(filePath);
  }
});

test('exits 0 (no-op) for tickets with no Acceptance criteria section', () => {
  const filePath = writeTicket(
    '04-wayfinder.md',
    '---\nTitle: Research thing\nStatus: resolved\nBlocked by: none\n---\n\n' +
      'Type: research\n\n## Question\n\nWhat?\n\n## Answer\n\nBecause.\n',
  );
  const output = run(filePath);
  assert.match(output, /no Acceptance criteria section/);
});

test('exits non-zero and names the missing section when done has no Built section', () => {
  const filePath = writeTicket(
    '05-unbuilt.md',
    '---\nTitle: Unbuilt\nStatus: done\nBlocked by: none\n---\n\n' +
      '## Acceptance criteria\n\n- [x] one\n',
  );
  const error = runExpectingFailure(filePath);
  assert.match(error.stderr.toString(), /Status is "done" but there is no ## Built section/);
});

test('exits 0 for wontfix, superseded, and resolved without a Built section', () => {
  for (const status of ['wontfix', 'superseded', 'resolved']) {
    const filePath = writeTicket(
      `06-${status}.md`,
      `---\nTitle: ${status} thing\nStatus: ${status}\nBlocked by: none\n---\n\n` +
        '## Acceptance criteria\n\n- [x] one\n',
    );
    run(filePath);
  }
});
