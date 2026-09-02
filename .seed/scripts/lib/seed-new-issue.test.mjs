import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

// These tests shell out to the script itself (rather than just its lib
// helpers) because --type is parsed and dispatched in seed-new-issue.mjs's
// CLI layer, not in seed-tracker.mjs.

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');
// Absolute so the child process resolves it regardless of the cwd we run it under.
const scriptPath = path.join(repoRoot, '.seed', 'scripts', 'seed-new-issue.mjs');
const featureSlug = 'seed-new-issue-test-scratch';
// The script writes to `.seed/issues/<slug>/` under its cwd, so we give it a throwaway
// working root in an OS temp dir rather than this repo's own `.seed/issues/`. Writing into
// the real tree let a concurrent `node --test` walk of `.seed/issues/` (dist-build's
// real-build tests) race the `after` cleanup and throw ENOENT mid-scandir.
let workRoot;
let issuesDir;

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
  workRoot = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-new-issue-')));
  issuesDir = path.join(workRoot, '.seed', 'issues', featureSlug, 'issues');
  mkdirSync(issuesDir, { recursive: true });
});

after(() => {
  rmSync(workRoot, { recursive: true, force: true });
});

test('--type research scaffolds Type: research, a ## Question body, and Status: ready-for-agent', () => {
  run([featureSlug, 'Research the thing', '--type', 'research']);
  const [filename] = readdirSync(issuesDir);
  const content = readFileSync(path.join(issuesDir, filename), 'utf8');
  assert.match(
    content,
    /^---\nTitle: Research the thing\nStatus: ready-for-agent\nBlocked by: none\n---\n/,
  );
  assert.match(content, /\nType: research\n\n## Question\n\nTODO\n/);
});

test('--type grilling scaffolds Status: needs-triage', () => {
  run([featureSlug, 'Grill the thing', '--type', 'grilling']);
  const filename = readdirSync(issuesDir).find((f) => f.includes('grill-the-thing'));
  const content = readFileSync(path.join(issuesDir, filename), 'utf8');
  assert.match(content, /Status: needs-triage/);
  assert.match(content, /Type: grilling/);
});

test('--type task --status ready-for-agent overrides the type-derived default', () => {
  run([featureSlug, 'AFK task thing', '--type', 'task', '--status', 'ready-for-agent']);
  const filename = readdirSync(issuesDir).find((f) => f.includes('afk-task-thing'));
  const content = readFileSync(path.join(issuesDir, filename), 'utf8');
  assert.match(content, /Status: ready-for-agent/);
  assert.match(content, /Type: task/);
});

test('an invalid --type value fails with a clear error', () => {
  const error = runExpectingFailure([featureSlug, 'Bad type thing', '--type', 'nonsense']);
  assert.match(error.stderr.toString(), /Invalid --type "nonsense"/);
});

test('omitting --type keeps the to-tickets shape and needs-triage default (regression)', () => {
  run([featureSlug, 'Plain build thing']);
  const filename = readdirSync(issuesDir).find((f) => f.includes('plain-build-thing'));
  const content = readFileSync(path.join(issuesDir, filename), 'utf8');
  assert.match(content, /Status: needs-triage/);
  assert.match(content, /## What to build\n\nTODO\n\n## Acceptance criteria\n\n- \[ \] TODO\n/);
  assert.doesNotMatch(content, /Type:/);
});

// The colon rule is off by default in `validateIssueFrontmatter` so that
// validating an *existing* corpus stays lenient about tickets that predate it.
// A ticket being scaffolded right now has no such legacy excuse, so the CLI
// opts in — otherwise it writes a title that breaks GitHub's YAML frontmatter
// parser and only `seed-validate-issues.mjs --strict` ever notices, long after
// the fact.
test('a title containing ": " is refused rather than scaffolded', () => {
  const error = runExpectingFailure([featureSlug, 'Complete the tokens: radius, shadow, motion']);
  assert.match(error.stderr.toString(), /Title must not contain ": "/);
  assert.equal(
    readdirSync(issuesDir).find((f) => f.includes('complete-the-tokens')),
    undefined,
    'no file should be written when the frontmatter is invalid',
  );
});

test('a --blocked-by containing ": " is refused rather than scaffolded', () => {
  const error = runExpectingFailure([
    featureSlug,
    'Blocked thing',
    '--blocked-by',
    'see ticket 02: the reducer',
  ]);
  assert.match(error.stderr.toString(), /Blocked by must not contain ": "/);
  assert.equal(
    readdirSync(issuesDir).find((f) => f.includes('blocked-thing')),
    undefined,
    'no file should be written when the frontmatter is invalid',
  );
});
