import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs';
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

// --blocks: the late-prerequisite move — the new ticket gets the next number as usual, and every
// ticket named in --blocks gets it added to its own Blocked by, in the same run. By this point
// in the file, tickets 01 ("Research the thing", ready-for-agent) and 03 ("AFK task thing",
// ready-for-agent) both exist with Blocked by: none from earlier tests above.

test('--blocks appends the new ticket to Blocked by on each named ticket, replacing "none"', () => {
  run([featureSlug, 'Late prerequisite', '--blocks', '1,3']);
  const newFilename = readdirSync(issuesDir).find((f) => f.includes('late-prerequisite'));
  const newNumber = /^(\d+)-/.exec(newFilename)[1];

  const ticket01 = readFileSync(
    path.join(
      issuesDir,
      readdirSync(issuesDir).find((f) => f.startsWith('01-')),
    ),
    'utf8',
  );
  const ticket03 = readFileSync(
    path.join(
      issuesDir,
      readdirSync(issuesDir).find((f) => f.startsWith('03-')),
    ),
    'utf8',
  );

  assert.match(ticket01, new RegExp(`\\nBlocked by: ${newNumber}\\n`));
  assert.match(ticket03, new RegExp(`\\nBlocked by: ${newNumber}\\n`));
});

test('--blocks appends to an existing Blocked by list rather than replacing it', () => {
  run([featureSlug, 'Ticket with existing blocker', '--blocked-by', '01']);
  const targetFilename = readdirSync(issuesDir).find((f) =>
    f.includes('ticket-with-existing-blocker'),
  );
  const targetNumber = /^(\d+)-/.exec(targetFilename)[1];

  run([featureSlug, 'Even later prerequisite', '--blocks', targetNumber]);
  const newFilename = readdirSync(issuesDir).find((f) => f.includes('even-later-prerequisite'));
  const newNumber = /^(\d+)-/.exec(newFilename)[1];

  const content = readFileSync(path.join(issuesDir, targetFilename), 'utf8');
  assert.match(content, new RegExp(`\\nBlocked by: 01, ${newNumber}\\n`));
});

test('--blocks naming a ticket number that does not exist in the feature refuses and writes nothing', () => {
  const before = readdirSync(issuesDir).sort();
  const error = runExpectingFailure([featureSlug, 'Should not exist', '--blocks', '99']);
  assert.match(error.stderr.toString(), /--blocks "99" does not name an existing ticket/);
  assert.deepEqual(readdirSync(issuesDir).sort(), before, 'no file should be created or modified');
});

test('--blocks naming an already-terminal ticket refuses and writes nothing', () => {
  const doneFilename = readdirSync(issuesDir).find((f) => f.startsWith('02-'));
  const doneFilePath = path.join(issuesDir, doneFilename);
  const original = readFileSync(doneFilePath, 'utf8');
  writeFileSync(doneFilePath, original.replace('Status: needs-triage', 'Status: done'));

  try {
    const before = readdirSync(issuesDir).sort();
    const error = runExpectingFailure([featureSlug, 'Should not exist either', '--blocks', '2']);
    assert.match(error.stderr.toString(), /--blocks "2" \(.*\) is already done/);
    assert.deepEqual(
      readdirSync(issuesDir).sort(),
      before,
      'no file should be created or modified',
    );
  } finally {
    writeFileSync(doneFilePath, original);
  }
});
