// Maintainer-side guard over seedling's own .claude/settings.json: the Frozen hook block is one
// entry per event, and each command still finds the bundle after a session cds into a subdirectory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { HOOK_EVENTS } from '../../.claude/skills/seed/scripts/hooks/dispatch.mjs';

const checkout = path.resolve(import.meta.dirname, '..', '..');
const settings = JSON.parse(readFileSync(path.join(checkout, '.claude', 'settings.json'), 'utf8'));
const commandOf = (event) => settings.hooks[event][0].hooks[0].command;

test('the Frozen hook block carries one matcher-free entry per event, located from the git root', () => {
  assert.deepEqual(Object.keys(settings.hooks).sort(), [...HOOK_EVENTS].sort());
  for (const event of HOOK_EVENTS) {
    assert.equal(settings.hooks[event].length, 1);
    assert.equal(settings.hooks[event][0].matcher, undefined);
    assert.equal(
      commandOf(event),
      `node "$(git rev-parse --show-toplevel)/.claude/skills/seed/scripts/seed.mjs" hook ${event}`,
    );
  }
});

// Claude Code runs a hook command in the session's current directory, which follows an agent's cd.
test('a hook command still runs after the session cds into a subdirectory', () => {
  const subdirectory = path.join(checkout, 'scripts', 'lib');
  const result = spawnSync(commandOf('PreToolUse'), {
    shell: true,
    cwd: subdirectory,
    input: JSON.stringify({ cwd: subdirectory, tool_name: 'Read', tool_input: {} }),
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {});
});
