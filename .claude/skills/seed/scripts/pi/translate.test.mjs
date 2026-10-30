/* eslint-disable */
// The Host shim's translation (pi-host spec, seam 2): a fake pi event goes in and the Claude-shaped
// payload the dispatcher reads comes out; the dispatcher's answer goes in and pi's result comes out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOOK_EVENTS } from '../hooks/dispatch.mjs';
import {
  MAX_FORCED_CONTINUES,
  aliasInput,
  buildPayload,
  interpretPostToolUse,
  interpretPreToolUse,
  interpretSessionStart,
  interpretStop,
  piEventFor,
} from './translate.mjs';

const BASE = { sessionId: 'pi-session', cwd: '/repo' };

test('every dispatcher event maps to a pi event or is skipped, and an unknown event is skipped', () => {
  assert.deepEqual(Object.fromEntries(HOOK_EVENTS.map((event) => [event, piEventFor(event)])), {
    SessionStart: 'session_start',
    SubagentStart: null,
    PreToolUse: 'tool_call',
    PostToolUse: 'tool_result',
    Stop: 'agent_before_settle',
  });
  assert.equal(piEventFor('SomeFutureEvent'), null);
});

test('every payload names the session, the working directory, and the event', () => {
  for (const event of ['SessionStart', 'PreToolUse', 'PostToolUse', 'Stop']) {
    const payload = buildPayload(event, {
      ...BASE,
      toolName: 'bash',
      toolInput: { command: 'ls' },
    });
    assert.equal(payload.session_id, 'pi-session');
    assert.equal(payload.cwd, '/repo');
    assert.equal(payload.hook_event_name, event);
  }
});

test('a pi tool call becomes the Claude tool name and input the hooks match on', () => {
  const payloadFor = (toolName, toolInput) =>
    buildPayload('PreToolUse', { ...BASE, toolName, toolInput });
  assert.deepEqual(payloadFor('bash', { command: 'ls', timeout: 5 }).tool_name, 'Bash');
  assert.deepEqual(payloadFor('bash', { command: 'ls', timeout: 5 }).tool_input, {
    command: 'ls',
    timeout: 5,
  });
  assert.deepEqual(payloadFor('write', { path: 'a.txt', content: 'x' }), {
    session_id: 'pi-session',
    cwd: '/repo',
    hook_event_name: 'PreToolUse',
    tool_name: 'Write',
    tool_input: { file_path: 'a.txt', content: 'x' },
  });
  const edit = payloadFor('edit', {
    path: 'a.txt',
    edits: [
      { oldText: 'one', newText: 'uno' },
      { oldText: 'two', newText: 'dos' },
    ],
  });
  assert.equal(edit.tool_name, 'Edit');
  assert.deepEqual(edit.tool_input, {
    file_path: 'a.txt',
    old_string: 'one\ntwo',
    new_string: 'uno\ndos',
  });
  assert.deepEqual(payloadFor('read', { path: 'a.txt' }).tool_input, { file_path: 'a.txt' });
  assert.equal(payloadFor('find', { pattern: '*.js' }).tool_name, 'Glob');
  assert.equal(payloadFor('grep', { pattern: 'x' }).tool_name, 'Grep');
  assert.equal(payloadFor('my_tool', { a: 1 }).tool_name, 'my_tool');
  assert.deepEqual(payloadFor('my_tool', { a: 1 }).tool_input, { a: 1 });
});

test('a SessionStart payload carries the source Claude Code would name', () => {
  const sourceFor = (reason) => buildPayload('SessionStart', { ...BASE, reason }).source;
  assert.equal(sourceFor('startup'), 'startup');
  assert.equal(sourceFor('reload'), 'startup');
  assert.equal(sourceFor('new'), 'clear');
  assert.equal(sourceFor('resume'), 'resume');
  assert.equal(sourceFor('fork'), 'resume');
});

test('a Stop payload says whether an earlier Stop already forced a continue', () => {
  assert.equal(buildPayload('Stop', { ...BASE, forced: 0 }).stop_hook_active, false);
  assert.equal(buildPayload('Stop', { ...BASE, forced: 1 }).stop_hook_active, true);
});

test('a deny blocks the pi tool call with the reason', () => {
  const output = {
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: 'Do not edit .env',
    },
  };
  assert.deepEqual(interpretPreToolUse(output, 'write'), {
    block: true,
    reason: 'Do not edit .env',
  });
});

test('an allow with an updated Bash command patches the pi input; context and notices pass through', () => {
  const trimmed = {
    hookSpecificOutput: {
      permissionDecision: 'allow',
      updatedInput: { command: 'npm test | tail -n 40', timeout: 9 },
    },
  };
  assert.deepEqual(interpretPreToolUse(trimmed, 'bash'), {
    input: { command: 'npm test | tail -n 40' },
  });
  assert.deepEqual(interpretPreToolUse(trimmed, 'write'), {});
  assert.deepEqual(
    interpretPreToolUse(
      { hookSpecificOutput: { permissionDecision: 'allow', additionalContext: 'tracker rules' } },
      'bash',
    ),
    { context: 'tracker rules' },
  );
  assert.deepEqual(interpretPreToolUse({ systemMessage: 'heads up' }, 'bash'), {
    notice: 'heads up',
  });
  assert.deepEqual(interpretPreToolUse({}, 'bash'), {});
});

test('a PostToolUse block becomes text appended to the tool result', () => {
  assert.deepEqual(interpretPostToolUse({ decision: 'block', reason: 'too many comments' }), {
    appendedText: 'too many comments',
  });
  assert.deepEqual(interpretPostToolUse({}), {});
});

test('a SessionStart answer becomes a notice for the user and context for the agent', () => {
  assert.deepEqual(
    interpretSessionStart({
      systemMessage: 'run npm install',
      hookSpecificOutput: { additionalContext: 'run npm install' },
    }),
    { notice: 'run npm install', context: 'run npm install' },
  );
  assert.deepEqual(interpretSessionStart({}), {});
});

test('a Stop block forces a continue until the cap, then prints the failing output and settles', () => {
  const block = { decision: 'block', reason: 'step "test:scripts" failed' };
  assert.equal(MAX_FORCED_CONTINUES, 2);
  assert.deepEqual(interpretStop(block, 0), { forceContinue: 'step "test:scripts" failed' });
  assert.deepEqual(interpretStop(block, 1), { forceContinue: 'step "test:scripts" failed' });
  assert.deepEqual(interpretStop(block, 2), {
    notice: 'step "test:scripts" failed',
    level: 'error',
  });
});

test('a passing Stop forces nothing, and a Stop reminder is a notice', () => {
  assert.deepEqual(interpretStop({}, 0), {});
  assert.deepEqual(interpretStop({ systemMessage: 'ticket still open' }, 0), {
    notice: 'ticket still open',
    level: 'info',
  });
});

test('/seed is an alias for /skill:seed, with arguments kept and nothing else touched', () => {
  assert.equal(aliasInput('/seed'), '/skill:seed');
  assert.equal(aliasInput('/seed help what next'), '/skill:seed help what next');
  assert.equal(aliasInput('/skill:seed help'), null);
  assert.equal(aliasInput('/seeded'), null);
  assert.equal(aliasInput('please run /seed'), null);
});
