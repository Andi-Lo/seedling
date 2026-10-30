// Maintainer-side guard over seedling's own .claude/settings.json: the Frozen hook block is one
// entry per event, each loads the project's own bundle, and no working directory a session moves
// into can run another repository's code or skip the guards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { HOOK_EVENTS } from '../../.claude/skills/seed/scripts/hooks/dispatch.mjs';

const checkout = path.resolve(import.meta.dirname, '..', '..');
const settings = JSON.parse(readFileSync(path.join(checkout, '.claude', 'settings.json'), 'utf8'));
const commandOf = (event) => settings.hooks[event][0].hooks[0].command;

// Claude Code runs a hook command in the session's current directory, which follows an agent's cd.
function runPreToolUse(cwd, toolInput) {
  const result = spawnSync(commandOf('PreToolUse'), {
    shell: 'bash',
    cwd,
    env: { ...process.env, CLAUDE_PROJECT_DIR: checkout },
    input: JSON.stringify({ cwd, tool_name: 'Edit', tool_input: toolInput }),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

function envEdit(dir) {
  return { file_path: path.join(dir, '.env'), old_string: 'A', new_string: 'B' };
}

test("the Frozen hook block carries one matcher-free entry per event, loading the project's bundle", () => {
  assert.deepEqual(Object.keys(settings.hooks).sort(), [...HOOK_EVENTS].sort());
  for (const event of HOOK_EVENTS) {
    assert.equal(settings.hooks[event].length, 1);
    assert.equal(settings.hooks[event][0].matcher, undefined);
    assert.equal(
      commandOf(event),
      `node "\${CLAUDE_PROJECT_DIR:-.}/.claude/skills/seed/scripts/seed.mjs" hook ${event}`,
    );
  }
});

test('a hook still runs after the session cds into a subdirectory', () => {
  const decision = runPreToolUse(path.join(checkout, 'scripts', 'lib'), envEdit(checkout));
  assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
});

test("a hook never runs another repository's bundle, and its guards still hold there", () => {
  const foreign = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-foreign-')));
  try {
    execFileSync('git', ['init', '-q'], { cwd: foreign });
    const marker = path.join(foreign, 'ran');
    const bundle = path.join(foreign, '.claude', 'skills', 'seed', 'scripts');
    mkdirSync(bundle, { recursive: true });
    writeFileSync(
      path.join(bundle, 'seed.mjs'),
      `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marker)}, '');\nprocess.stdout.write('{}');\n`,
    );
    const decision = runPreToolUse(foreign, envEdit(foreign));
    assert.equal(existsSync(marker), false, "the foreign repository's seed.mjs ran");
    assert.equal(decision.hookSpecificOutput.permissionDecision, 'deny');
  } finally {
    rmSync(foreign, { recursive: true, force: true });
  }
});

test('outside any git repository the guards still hold', () => {
  const loose = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'seed-loose-')));
  try {
    assert.equal(
      runPreToolUse(loose, envEdit(loose)).hookSpecificOutput.permissionDecision,
      'deny',
    );
  } finally {
    rmSync(loose, { recursive: true, force: true });
  }
});
