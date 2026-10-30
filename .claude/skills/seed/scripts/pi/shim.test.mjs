/* eslint-disable */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { dispatch } from '../hooks/dispatch.mjs';
import { registerShim } from './shim.mjs';

function fixture(t, runHook = async () => ({})) {
  const cwd = mkdtempSync(path.join(tmpdir(), 'seed-pi-shim-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const handlers = new Map();
  const tools = [];
  const commands = new Map();
  const messages = [];
  const notices = [];
  const calls = [];
  const ctx = {
    cwd,
    hasUI: true,
    ui: { notify: (...args) => notices.push(args) },
    sessionManager: { getSessionId: () => 'pi-session' },
  };
  let spawnHook;
  let executeArgs;
  const pi = {
    on: (event, handler) => handlers.set(event, handler),
    registerTool: (tool) => tools.push(tool),
    registerCommand: (name, command) => commands.set(name, command),
    sendUserMessage: (...args) => messages.push(args),
  };
  registerShim(pi, {
    createBashTool: (root, options) => {
      spawnHook = options.spawnHook;
      return {
        name: 'bash',
        execute: (...args) => {
          executeArgs = args;
          return 'ran';
        },
      };
    },
    runHook: async (...args) => {
      calls.push(args);
      return runHook(...args);
    },
  });
  return {
    ctx,
    handlers,
    tools,
    commands,
    messages,
    notices,
    calls,
    cwd,
    emit: (name, event = {}) => handlers.get(name)?.(event, ctx),
    spawn: (context) => spawnHook(context),
    executeArgs: () => executeArgs,
  };
}

test('the real dispatcher denies env writes, direct ticket creation, and unbounded find', async (t) => {
  const f = fixture(t, (name, payload, env) => dispatch(name, payload, env));
  for (const [toolName, input, reason] of [
    ['write', { path: '.env', content: 'secret' }, /\.env/],
    ['write', { path: '.seed/issues/pi-host/issues/03-new.md', content: '' }, /new-issue/],
    ['bash', { command: 'find . -type f' }, /find/],
  ]) {
    const result = await f.emit('tool_call', { toolName, input, toolCallId: toolName });
    assert.equal(result.block, true);
    assert.match(result.reason, reason);
  }
});

test('session identity reaches hooks and bash, including the execute context', async (t) => {
  const f = fixture(t);
  await f.emit('session_start', { reason: 'startup' });
  const [name, payload, env] = f.calls[0];
  assert.equal(name, 'SessionStart');
  assert.equal(payload.session_id, 'pi-session');
  assert.equal(env.SEED_SESSION_ID, 'pi-session');
  const context = {
    command: 'echo ok',
    cwd: f.cwd,
    env: { PI_SESSION_ID: 'fresh-session', KEEP: 'yes' },
  };
  assert.deepEqual(f.spawn(context), {
    ...context,
    env: { ...context.env, SEED_SESSION_ID: 'fresh-session' },
  });
  const args = ['id', { command: 'pwd' }, undefined, undefined, { env: context.env }];
  assert.equal(await f.tools[0].execute(...args), 'ran');
  assert.deepEqual(f.executeArgs(), args);
  assert.ok(!f.handlers.has('SubagentStart'));
});

test('session context reaches the next run once and notices reach the UI', async (t) => {
  const f = fixture(t, async () => ({
    systemMessage: 'setup notice',
    hookSpecificOutput: { additionalContext: 'setup context' },
  }));
  await f.emit('session_start', { reason: 'reload' });
  assert.deepEqual(f.notices, [['setup notice', 'info']]);
  const result = await f.emit('before_agent_start');
  assert.equal(result.message.content, 'setup context');
  assert.equal(await f.emit('before_agent_start'), undefined);
});

test('command patches preserve other inputs and per-call context survives parallel results', async (t) => {
  const f = fixture(t, async (name, payload) =>
    name === 'PreToolUse'
      ? {
          hookSpecificOutput: {
            updatedInput: { command: 'trimmed' },
            additionalContext: payload.tool_input.command,
          },
        }
      : { decision: 'block', reason: 'post check' },
  );
  const a = { toolName: 'bash', toolCallId: 'a', input: { command: 'first', timeout: 42 } };
  const b = { toolName: 'bash', toolCallId: 'b', input: { command: 'second' } };
  await f.emit('tool_call', a);
  await f.emit('tool_call', b);
  assert.deepEqual(a.input, { command: 'trimmed', timeout: 42 });
  for (const [event, context] of [
    [b, 'second'],
    [a, 'first'],
  ]) {
    const result = await f.emit('tool_result', {
      ...event,
      content: [{ type: 'text', text: 'output' }],
      details: { keep: true },
    });
    assert.deepEqual(result.content, [
      { type: 'text', text: 'output' },
      { type: 'text', text: `${context}\n\npost check` },
    ]);
  }
});

test('post-edit events run the real comment gate and formatter registry', async (t) => {
  const f = fixture(t, (name, payload, env) => dispatch(name, payload, env));
  const content =
    'export const first = 0;\n// header\nexport const next = 0;\n' +
    Array.from({ length: 40 }, () => '// excessive comment').join('\n') +
    '\nexport const x = 1;\n';
  mkdirSync(path.join(f.cwd, 'src'));
  writeFileSync(path.join(f.cwd, 'src', 'x.mjs'), content);
  const result = await f.emit('tool_result', {
    toolName: 'edit',
    toolCallId: 'e',
    input: { path: 'src/x.mjs', edits: [] },
    content: [],
  });
  assert.match(result.content[0].text, /comment/i);
  assert.equal(readFileSync(path.join(f.cwd, 'src', 'x.mjs'), 'utf8'), content);
});

test('session-start runs the real setup check before the next prompt', async (t) => {
  const f = fixture(t, (name, payload, env) => dispatch(name, payload, env));
  writeFileSync(path.join(f.cwd, '.nvmrc'), '999');
  await f.emit('session_start', { reason: 'startup' });
  assert.match((await f.emit('before_agent_start')).message.content, /999/);
  assert.match(f.notices[0][0], /999/);
});

test('post-edit formats with the consumer’s own formatter', async (t) => {
  const f = fixture(t, (name, payload, env) => dispatch(name, payload, env));
  const prettier = path.join(f.cwd, 'node_modules', 'prettier');
  mkdirSync(prettier, { recursive: true });
  writeFileSync(
    path.join(prettier, 'package.json'),
    JSON.stringify({ name: 'prettier', type: 'module', exports: './index.js' }),
  );
  writeFileSync(
    path.join(prettier, 'index.js'),
    'export const getFileInfo = async () => ({ inferredParser: "markdown" }); export const resolveConfig = async () => ({}); export const format = async () => "formatted\\n";',
  );
  writeFileSync(path.join(f.cwd, 'note.md'), 'unformatted');
  await f.emit('tool_result', {
    toolName: 'write',
    toolCallId: 'format',
    input: { path: 'note.md', content: 'unformatted' },
    content: [],
  });
  assert.equal(readFileSync(path.join(f.cwd, 'note.md'), 'utf8'), 'formatted\n');
});

test('a failing Stop gate continues twice, then prints its output and settles', async (t) => {
  const f = fixture(t, async () => ({ decision: 'block', reason: 'lint failed' }));
  await f.emit('input', { source: 'interactive', text: 'work' });
  for (let i = 0; i < 2; i++) {
    const result = await f.emit('agent_before_settle', { outcome: 'completed', entries: [] });
    assert.equal(result.continue, true);
    assert.equal(result.entries[0].content, 'lint failed');
  }
  assert.equal(
    await f.emit('agent_before_settle', { outcome: 'completed', entries: [] }),
    undefined,
  );
  assert.deepEqual(f.notices, [['lint failed', 'error']]);
  assert.deepEqual(
    f.calls.map(([, p]) => p.stop_hook_active),
    [false, true, true],
  );
  await f.emit('input', { source: 'extension', text: 'internal' });
  assert.equal(await f.emit('agent_before_settle', { outcome: 'completed' }), undefined);
  await f.emit('input', { source: 'rpc', text: 'retry' });
  assert.equal(
    (await f.emit('agent_before_settle', { outcome: 'completed', entries: [] })).continue,
    true,
  );
});

test('passing gates, aborted runs, and throwing hooks never force a continuation', async (t) => {
  const f = fixture(t);
  assert.equal(await f.emit('agent_before_settle', { outcome: 'completed' }), undefined);
  const count = f.calls.length;
  await f.emit('agent_before_settle', { outcome: 'aborted' });
  await f.emit('agent_before_settle', { outcome: 'error' });
  assert.equal(f.calls.length, count);
  const broken = fixture(t, async () => {
    throw new Error('broken');
  });
  for (const [name, event] of [
    ['session_start', { reason: 'startup' }],
    ['tool_call', { toolName: 'write', input: { path: 'x' } }],
    ['tool_result', { toolName: 'write', input: { path: 'x' }, content: [] }],
    ['agent_before_settle', { outcome: 'completed' }],
  ])
    assert.equal(await broken.emit(name, event), undefined);
});

test('session startup exposes the native command only in TUI mode and invocation resets the Stop cap', async (t) => {
  const f = fixture(t, async (name) =>
    name === 'Stop' ? { decision: 'block', reason: 'gate failed' } : {},
  );
  f.ctx.mode = 'tui';
  await f.emit('session_start', { reason: 'startup' });
  const command = f.commands.get('seed');
  assert.deepEqual(
    command.getArgumentCompletions('re').map((item) => item.value),
    ['research', 'review', 'remember'],
  );
  await f.emit('agent_before_settle', { outcome: 'completed' });
  await f.emit('agent_before_settle', { outcome: 'completed' });
  await command.handler('review master');
  assert.equal((await f.emit('agent_before_settle', { outcome: 'completed' })).continue, true);
  assert.deepEqual(f.messages, [
    ['/skill:seed review master', { expandPromptTemplates: true, deliverAs: 'followUp' }],
  ]);
  for (const mode of ['print', 'json', 'rpc']) {
    const headless = fixture(t);
    headless.ctx.mode = mode;
    await headless.emit('session_start', { reason: 'startup' });
    assert.equal(headless.commands.size, 0);
    assert.deepEqual(await headless.emit('input', { text: '/seed help', source: 'rpc' }), {
      action: 'transform',
      text: '/skill:seed help',
    });
  }
});

test('/seed requests Pi skill expansion through input; native spelling is untouched', async (t) => {
  const f = fixture(t);
  assert.deepEqual(await f.emit('input', { text: '/seed help', source: 'rpc' }), {
    action: 'transform',
    text: '/skill:seed help',
  });
  assert.equal(
    await f.emit('input', { text: '/skill:seed help', source: 'interactive' }),
    undefined,
  );
});
