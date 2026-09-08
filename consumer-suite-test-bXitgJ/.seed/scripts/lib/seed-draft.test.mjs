import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, realpathSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// Shells out to the script itself, matching seed-new-issue.test.mjs's pattern, rather than
// importing it — the behavior under test (dir auto-creation, numbering, the file never getting
// written on a colon-rule failure) is the CLI's, not a lib helper's.

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');
// Absolute so the child process resolves it regardless of the cwd we run it under.
const scriptPath = path.join(repoRoot, '.seed', 'scripts', 'seed-draft.mjs');
const issuesDir = path.join('.seed', 'issues', 'drafts', 'issues');

// A throwaway working root in an OS temp dir, not this repo's own `.seed/issues/` — see
// seed-new-issue.test.mjs for why (a concurrent `node --test` walk of the real tree can race
// this test's cleanup).
let workRoot;

function run(args) {
  return execFileSync('node', [scriptPath, ...args], { cwd: workRoot, encoding: 'utf8' });
}

function runExpectingFailure(args) {
  try {
    run(args);
    assert.fail('expected the script to exit with an error');
  } catch (error) {
    return error;
  }
}

before(() => {
  workRoot = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-draft-')));
});

after(() => {
  rmSync(workRoot, { recursive: true, force: true });
});

test('creates .seed/issues/drafts/issues/ on first use and writes a frontmatter-only 01 file', () => {
  assert.equal(existsSync(path.join(workRoot, issuesDir)), false);

  run(['some idea']);

  const dir = path.join(workRoot, issuesDir);
  assert.equal(existsSync(dir), true);
  const filename = readdirSync(dir).find((f) => f.includes('some-idea'));
  assert.match(filename, /^01-some-idea\.md$/);

  const content = readFileSync(path.join(dir, filename), 'utf8');
  assert.equal(content, '---\nTitle: some idea\nStatus: needs-triage\nBlocked by: none\n---\n');
});

test('a second capture auto-numbers to 02 without touching the first', () => {
  run(['another idea']);

  const dir = path.join(workRoot, issuesDir);
  const files = readdirSync(dir).sort();
  assert.deepEqual(files, ['01-some-idea.md', '02-another-idea.md']);

  const first = readFileSync(path.join(dir, '01-some-idea.md'), 'utf8');
  assert.match(first, /^---\nTitle: some idea\n/);
});

test('an optional body is appended after the frontmatter', () => {
  run(['idea with body', 'some extra context']);

  const dir = path.join(workRoot, issuesDir);
  const filename = readdirSync(dir).find((f) => f.includes('idea-with-body'));
  const content = readFileSync(path.join(dir, filename), 'utf8');
  assert.equal(
    content,
    '---\nTitle: idea with body\nStatus: needs-triage\nBlocked by: none\n---\n\nsome extra context\n',
  );
});

test('a title containing ": " is rejected before any file is written', () => {
  const dir = path.join(workRoot, issuesDir);
  const before = readdirSync(dir);

  const error = runExpectingFailure(['fix: the thing']);
  assert.match(error.stderr.toString(), /must not contain ": "/);

  assert.deepEqual(readdirSync(dir), before);
});
