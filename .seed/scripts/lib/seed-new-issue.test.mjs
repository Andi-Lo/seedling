import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

// These tests shell out to the script itself (rather than just its lib
// helpers) because --type is parsed and dispatched in seed-new-issue.mjs's
// CLI layer, not in seed-tracker.mjs.

const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..');
const scriptPath = path.join('.seed', 'scripts', 'seed-new-issue.mjs');
const featureSlug = 'seed-new-issue-test-scratch';
const featureDir = path.join(repoRoot, '.seed', 'issues', featureSlug);
const issuesDir = path.join(featureDir, 'issues');

function run(args) {
  return execFileSync('node', [scriptPath, ...args], { cwd: repoRoot, encoding: 'utf8' });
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
  mkdirSync(issuesDir, { recursive: true });
});

after(() => {
  rmSync(featureDir, { recursive: true, force: true });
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
