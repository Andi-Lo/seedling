/* eslint-disable */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runHook } from './run-hook.mjs';

test('the subprocess sends the payload through the real dispatcher', async () => {
  const output = await runHook(
    'PreToolUse',
    {
      cwd: process.cwd(),
      session_id: 'pi-hook-process',
      tool_name: 'Write',
      tool_input: { file_path: '.env' },
    },
    process.env,
  );
  assert.equal(output.hookSpecificOutput.permissionDecision, 'deny');
  assert.match(output.hookSpecificOutput.permissionDecisionReason, /\.env/);
});

test('a failed dispatcher or spawn contributes nothing', async () => {
  assert.deepEqual(
    await runHook('Unknown', { cwd: process.cwd(), session_id: 'pi-hook-process' }, process.env),
    {},
  );
  assert.deepEqual(
    await runHook(
      'PreToolUse',
      { cwd: '/seed-nonexistent-directory', session_id: 'pi-hook-process' },
      process.env,
    ),
    {},
  );
});
