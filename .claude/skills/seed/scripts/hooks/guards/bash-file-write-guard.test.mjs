/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planBashFileWriteGuard } from './bash-file-write-guard.mjs';

function assertDenied(command, form) {
  const plan = planBashFileWriteGuard(command);
  assert.equal(plan.deny, true, `expected a deny: ${command}`);
  assert.ok(plan.reason.includes(form), `expected the reason to name ${form}: ${plan.reason}`);
}

function assertAllowed(command) {
  assert.equal(planBashFileWriteGuard(command).deny, false, `expected no deny: ${command}`);
}

const HEREDOC = 'a heredoc or here-string into a file';
const CAT = '`cat` into a file';
const TEE = '`tee` fed from the command';
const ECHO = '`echo`/`printf` into a file';

test('denies a heredoc into a file, with the redirect before or after the marker', () => {
  assertDenied("cat > notes.md <<'EOF'\nhello\nEOF", HEREDOC);
  assertDenied('cat <<EOF > notes.md\nhello\nEOF', HEREDOC);
  assertDenied("cat >> notes.md <<'EOF'\nmore\nEOF", HEREDOC);
  assertDenied('cat <<-EOF >notes.md\n\thello\n\tEOF', HEREDOC);
  assertDenied('sort <<EOF > sorted.txt\nb\na\nEOF', HEREDOC);
});

test('denies a here-string into a file', () => {
  assertDenied('cmd <<< "x" > out.txt', HEREDOC);
});

test('denies a heredoc whose text holds backticks and ${...}', () => {
  assertDenied(
    "cat > README.md <<'EOF'\nRun `npm test` with ${HOME} set, then `git push`.\nEOF",
    HEREDOC,
  );
});

test('denies a heredoc writing source text with a \\n escape', () => {
  assertDenied(
    String.raw`cat > src/join.mjs <<'EOF'
export const join = (lines) => lines.join('\n');
EOF`,
    HEREDOC,
  );
});

test('denies a heredoc into a file after another command in the chain', () => {
  assertDenied("mkdir -p docs && cat > docs/a.md <<'EOF'\nx\nEOF\nls docs", HEREDOC);
});

test('denies cat with no file operand into a file', () => {
  assertDenied('cat > notes.md', CAT);
  assertDenied('echo x | cat - >> notes.md', CAT);
});

test('denies tee fed by a heredoc, a here-string, or an upstream echo, printf or heredoc-fed cat', () => {
  assertDenied("tee notes.md <<'EOF'\nhello\nEOF", TEE);
  assertDenied('tee -a notes.md <<< "hello"', TEE);
  assertDenied('echo "hello" | tee notes.md', TEE);
  assertDenied("printf 'a\\nb\\n' | tee -a notes.md > /dev/null", TEE);
  assertDenied("cat <<'EOF' | tee notes.md\nhello\nEOF", TEE);
});

test('denies echo and printf with every file redirect operator', () => {
  for (const redirect of ['>', '>>', '&>', '&>>', '1>', '2>>']) {
    assertDenied(`echo "hello" ${redirect} notes.md`, ECHO);
  }
  assertDenied("printf '%s\\n' a b >> notes.md", ECHO);
  assertDenied('echo hi>notes.md', ECHO);
});

test('a command word counts after assignments and as a path to the binary', () => {
  assertDenied('LANG=C FOO="a b" echo hi > notes.md', ECHO);
  assertDenied("/usr/bin/printf 'x' > notes.md", ECHO);
  assertDenied('if true; then echo hi > notes.md; fi', ECHO);
});

test('the reason names the rule and both routes, ends with the command, and names no config key', () => {
  const command = "cat > notes.md <<'EOF'\nhello\nEOF";
  const { reason } = planBashFileWriteGuard(command);
  assert.match(reason, /a file's text goes through the Write or Edit tool/i);
  assert.match(reason, /Bash only redirects a program's output/);
  assert.match(reason, /Write a script file and run it with node/);
  assert.match(reason, /skips the edit hooks/);
  assert.ok(reason.endsWith(`: ${command}`));
  assert.doesNotMatch(reason, /config|guards|bashFileWrite/);
});

test("allows a program's output into a file", () => {
  assertAllowed('npm test > log.txt 2>&1');
  assertAllowed('git diff > x.patch');
  assertAllowed('ls > files.txt');
});

test('allows redirects to /dev/null, /dev/stdout and /dev/stderr, and descriptor duplication', () => {
  assertAllowed('echo hi > /dev/null');
  assertAllowed('echo hi >/dev/stderr');
  assertAllowed('printf x 1>/dev/stdout');
  assertAllowed('cmd 2>/dev/null');
  assertAllowed('cmd &>/dev/null');
  assertAllowed('echo oops >&2');
  assertAllowed('echo oops 1>&2');
});

test('allows the commit idioms, whatever the message mentions', () => {
  assertAllowed("git commit -F - <<'EOF'\nSubject\n\nBody with echo x > f and sed -i.\nEOF");
  assertAllowed('git commit -F msg.txt');
  assertAllowed(
    `git commit -m "$(cat <<'EOF'\nDeny sed -i and echo x > f\n\nNo writeFileSync, no \`cat > f\`.\nEOF\n)"`,
  );
  assertAllowed(`git add -A && git commit -m "$(cat <<'EOF'\nSubject\nEOF\n)" && git log -1`);
});

test('allows a quoted > and a command word that is only an argument', () => {
  assertAllowed('grep "a > b" f');
  assertAllowed("grep 'echo x > f' notes.md");
  assertAllowed('grep -rn "printf" src > hits.txt');
  assertAllowed('git log --grep=cat > log.txt');
});

test('allows copying files with cat, tee on program output, and running a script file', () => {
  assertAllowed('cat a b > c');
  assertAllowed('cat < a.txt > b.txt');
  assertAllowed('npm test | tee log.txt');
  assertAllowed('node script.mjs');
  assertAllowed('echo hello');
  assertAllowed("cat <<'EOF'\nprinted only\nEOF");
});

test('no-ops when no command is given', () => {
  assertAllowed(undefined);
  assertAllowed('');
});
