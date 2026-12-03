/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCommitChainGuard } from './commit-chain-guard.mjs';

function assertDenied(command, offender) {
  const plan = planCommitChainGuard(command);
  assert.equal(plan.deny, true, `expected a deny: ${command}`);
  assert.ok(
    plan.reason.includes('seed.mjs gate'),
    `the reason names the gate command: ${plan.reason}`,
  );
  assert.match(plan.reason, /in a call of its own/);
  assert.ok(
    plan.reason.includes(`\`${offender}\``),
    `the reason quotes ${offender}: ${plan.reason}`,
  );
}

function assertAllowed(command) {
  assert.equal(planCommitChainGuard(command).deny, false, `expected no deny: ${command}`);
}

test('denies a commit that follows a check, whatever joins them', () => {
  assertDenied('npm run lint; git commit -m x', 'npm run lint');
  assertDenied('node --test x.test.mjs && git commit -m x', 'node --test x.test.mjs');
  assertDenied('npm test | tail -5 && git commit -m x', 'npm test');
  assertDenied('npx tsc || git commit -m x', 'npx tsc');
  assertDenied('npm run lint\ngit commit -m x', 'npm run lint');
});

test('denies a commit that follows a staging command and then a check', () => {
  assertDenied('git add -A && npm test && git commit -m x', 'npm test');
});

test('denies a later commit that follows a check after an earlier commit', () => {
  assertDenied('git commit -m a && npm test && git commit --amend --no-edit', 'npm test');
});

test('denies a commit under an env assignment, a path or an .exe suffix', () => {
  assertDenied('npm test && FOO=1 git commit -m x', 'npm test');
  assertDenied('npm test && /usr/bin/git commit -m x', 'npm test');
  assertDenied('npm test && git.exe commit -m x', 'npm test');
});

test('denies a check run inside a subshell before the commit', () => {
  assertDenied('(cd sub && npm test) && git commit -m x', 'npm test');
});

test('allows a commit alone, and one after staging or inspecting commands', () => {
  assertAllowed('git commit -m x');
  assertAllowed('git commit');
  assertAllowed('git add -A && git commit -m x');
  assertAllowed('git status && git commit -m x');
  assertAllowed('git diff --stat; git log --oneline -3; git commit -m x');
  assertAllowed('git restore --staged a.txt && git commit -m x');
  assertAllowed('git rm old.txt && git mv a b && git commit -m x');
  assertAllowed('cd some/dir && git commit -m x');
  assertAllowed('cd some/dir && git add . && git commit -m x');
});

test('allows commands that follow the commit', () => {
  assertAllowed('git commit -m x && git log -1');
  assertAllowed('git add -A && git commit -m x && npm test');
});

test('allows a commit whose message comes from a heredoc, a substitution or a pipe', () => {
  assertAllowed("git commit -F - <<'EOF'\nsubject\n\nbody\nEOF");
  assertAllowed('git add -A && git commit -m "$(cat <<\'EOF\'\nsubject\n\nbody\nEOF\n)"');
  assertAllowed('git commit -m "$(printf \'subject\')"');
  assertAllowed("printf 'subject' | git commit -F -");
});

test('does not treat git commit inside a quoted message, a heredoc body or an echo as a commit', () => {
  assertAllowed('npm test && echo "git commit -m x"');
  assertAllowed("npm test && echo 'run git commit later'");
  assertAllowed("cat <<'EOF'\ngit commit -m x\nEOF");
  assertAllowed('npm test; git log --grep="git commit"');
  assertAllowed('npm test && node -e "console.log(\'git commit\')"');
});

test('does not treat other git subcommands as a commit', () => {
  assertAllowed('npm test && git status');
  assertAllowed('npm test && git commit-tree HEAD^{tree}');
  assertAllowed('npm test && git push');
});

test('misses the forms the docs list', () => {
  assertAllowed('npm test && git -c user.name=x commit -m x');
  assertAllowed('npm test && git -C sub commit -m x');
  assertAllowed('npm test && sh -c "git commit -m x"');
  assertAllowed('npm test && ./commit.sh');
});

test('an empty command is allowed', () => {
  assertAllowed('');
  assertAllowed(undefined);
});

test('the reason names no config key', () => {
  assert.doesNotMatch(
    planCommitChainGuard('npm test && git commit').reason,
    /config|guards|commitChain/,
  );
});
