/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  GOOGLE_TOOL_MATCHER,
  MAX_FORCED_CONTINUES,
  buildDispatcherPayload,
  interpretPostToolUse,
  interpretPreToolUse,
  interpretSessionStart,
  interpretStop,
  shouldSkipPostToolDispatch,
  shouldSkipStopGate,
} from './translate.mjs';

const BASE = {
  conversationId: 'conv-1',
  rootConversationId: 'conv-1',
  cwd: '/repo',
  workspacePaths: ['/repo'],
};

test('buildDispatcherPayload maps a subagent SessionStart to SubagentStart and preserves main SessionStart', () => {
  assert.equal(buildDispatcherPayload('SessionStart', BASE).hook_event_name, 'SessionStart');
  const sub = buildDispatcherPayload('SessionStart', {
    conversationId: 'sub-1',
    rootConversationId: 'conv-1',
    cwd: '/repo',
  });
  assert.equal(sub.hook_event_name, 'SubagentStart');
  assert.equal(sub.agent_id, 'sub-1');
  assert.equal(
    buildDispatcherPayload('PreToolUse', {
      conversationId: 'sub-1',
      rootConversationId: 'conv-1',
    }).hook_event_name,
    'PreToolUse',
  );
});

test('GOOGLE_TOOL_MATCHER covers every translated Antigravity tool', () => {
  assert.deepEqual(GOOGLE_TOOL_MATCHER.split('|'), [
    'run_command',
    'read_file',
    'view_file',
    'write_file',
    'write_to_file',
    'edit_file',
    'replace_file_content',
    'multi_replace_file_content',
  ]);
});

test('buildDispatcherPayload maps Antigravity tools and legacy IDE tools to Claude names', () => {
  const pre = (toolCall, extra = {}) =>
    buildDispatcherPayload('PreToolUse', { ...BASE, toolCall, ...extra });

  assert.deepEqual(pre({ id: 't1', name: 'run_command', args: { CommandLine: 'npm test' } }), {
    hook_event_name: 'PreToolUse',
    cwd: '/repo',
    tool_name: 'Bash',
    tool_input: { command: 'npm test' },
    tool_use_id: 't1',
  });
  assert.deepEqual(pre({ id: 't2', name: 'read_file', args: { Path: '/repo/a.mjs' } }).tool_input, {
    file_path: '/repo/a.mjs',
  });
  assert.equal(pre({ name: 'read_file', args: { Path: 'a.mjs' } }).tool_name, 'Read');
  assert.deepEqual(pre({ name: 'view_file', args: { AbsolutePath: '/repo/a.mjs' } }).tool_input, {
    file_path: '/repo/a.mjs',
  });
  assert.deepEqual(
    pre({ name: 'write_file', args: { Path: '/repo/a.mjs', Content: 'hi' } }).tool_input,
    { file_path: '/repo/a.mjs', content: 'hi' },
  );
  assert.deepEqual(
    pre({ name: 'write_to_file', args: { TargetFile: '/repo/a.mjs', CodeContent: 'hi' } })
      .tool_input,
    { file_path: '/repo/a.mjs', content: 'hi' },
  );
  assert.deepEqual(
    pre({
      name: 'edit_file',
      args: { Path: '/repo/a.mjs', Target: 'old', Replacement: 'new' },
    }).tool_input,
    { file_path: '/repo/a.mjs', old_string: 'old', new_string: 'new' },
  );
  assert.deepEqual(
    pre({
      name: 'edit_file',
      args: {
        Path: '/repo/a.mjs',
        Edits: [
          { Target: 'a', Replacement: 'b' },
          { Target: 'c', Replacement: 'd' },
        ],
      },
    }).tool_input,
    { file_path: '/repo/a.mjs', old_string: 'a\nc', new_string: 'b\nd' },
  );
  assert.deepEqual(
    pre({
      name: 'replace_file_content',
      args: { TargetFile: '/repo/a.mjs', TargetContent: 'a', ReplacementContent: 'b' },
    }).tool_input,
    { file_path: '/repo/a.mjs', old_string: 'a', new_string: 'b' },
  );
  const multi = pre({
    name: 'multi_replace_file_content',
    args: {
      TargetFile: '/repo/a.mjs',
      ReplacementChunks: [
        { TargetContent: 'a', ReplacementContent: 'b' },
        { TargetContent: 'c', ReplacementContent: 'd' },
      ],
    },
  });
  assert.equal(multi.tool_name, 'MultiEdit');
  assert.deepEqual(multi.tool_input, {
    file_path: '/repo/a.mjs',
    old_string: 'a\nc',
    new_string: 'b\nd',
  });
  assert.equal(pre({ name: 'search_web', args: { query: 'x' } }).tool_name, 'search_web');
});

test('buildDispatcherPayload falls back to Target/Replacement when edit_file passes an empty Edits array', () => {
  const translated = buildDispatcherPayload('PostToolUse', {
    ...BASE,
    toolCall: {
      id: 'e1',
      name: 'edit_file',
      args: {
        Path: '/repo/.seed/issues/demo/issues/01-x.md',
        Target: 'Status: claimed',
        Replacement: 'Status: done',
        Edits: [],
      },
    },
  });
  assert.deepEqual(translated.tool_input, {
    file_path: '/repo/.seed/issues/demo/issues/01-x.md',
    old_string: 'Status: claimed',
    new_string: 'Status: done',
  });
});

test('buildDispatcherPayload leaves session_id unset, falls back to workspacePaths, and tags subagents', () => {
  const start = buildDispatcherPayload('SessionStart', {
    conversationId: 'conv-1',
    rootConversationId: 'conv-1',
    cwd: '',
    workspacePaths: ['/ws'],
  });
  assert.equal(start.session_id, undefined);
  assert.equal(start.agent_id, undefined);
  assert.equal(start.cwd, '/ws');
  assert.equal(start.source, 'clear');

  const sub = buildDispatcherPayload('PreToolUse', {
    conversationId: 'sub-9',
    rootConversationId: 'conv-1',
    cwd: '/ws',
    toolCall: { id: 't1', name: 'read_file', args: { Path: '/ws/README.md' } },
  });
  assert.equal(sub.session_id, undefined);
  assert.equal(sub.agent_id, 'sub-9');
});

test('interpretSessionStart injects deduplicated systemMessage steps and returns {} when empty', () => {
  assert.deepEqual(interpretSessionStart({}), {});
  assert.deepEqual(
    interpretSessionStart({
      systemMessage: 'run npm run setup',
      hookSpecificOutput: { additionalContext: 'run npm run setup' },
    }),
    { injectSteps: [{ systemMessage: { systemMessage: 'run npm run setup' } }] },
  );
  assert.deepEqual(
    interpretSessionStart({
      systemMessage: 'setup notice',
      hookSpecificOutput: { additionalContext: 'lesson catalog' },
    }),
    { injectSteps: [{ systemMessage: { systemMessage: 'setup notice\n\nlesson catalog' } }] },
  );
});

test('interpretPreToolUse maps denies, POSIX command overwrites, and stashed context', () => {
  assert.deepEqual(
    interpretPreToolUse({
      hookSpecificOutput: {
        permissionDecision: 'deny',
        permissionDecisionReason: 'Do not edit .env',
      },
    }),
    { response: { decision: 'deny', reason: 'Do not edit .env' } },
  );

  const runCmd = { toolCall: { name: 'run_command', args: { CommandLine: 'npm test' } } };
  const trimmed = {
    hookSpecificOutput: {
      permissionDecision: 'allow',
      updatedInput: { command: 'npm test 2>&1 | tail -n 150' },
    },
  };
  assert.deepEqual(interpretPreToolUse(trimmed, runCmd, { platform: 'linux' }), {
    response: { decision: 'allow', overwrite: { CommandLine: 'npm test 2>&1 | tail -n 150' } },
  });
  assert.deepEqual(interpretPreToolUse(trimmed, runCmd, { platform: 'win32' }), {
    response: {},
  });

  assert.deepEqual(
    interpretPreToolUse(
      { hookSpecificOutput: { additionalContext: 'Lesson [gotcha 12345678]' } },
      { toolCall: { name: 'read_file', args: { Path: 'a.mjs' } } },
    ),
    { response: {}, context: 'Lesson [gotcha 12345678]' },
  );
});

test('interpretPostToolUse appends stashed context and block reasons via overwriteResult', () => {
  assert.deepEqual(interpretPostToolUse({}, { result: 'ok' }), {});
  assert.deepEqual(
    interpretPostToolUse(
      { decision: 'block', reason: 'too many comments' },
      { result: 'Edited file', pendingContext: 'Lesson [gotcha 12345678]' },
    ),
    { overwriteResult: 'Edited file\n\nLesson [gotcha 12345678]\n\ntoo many comments' },
  );
  assert.deepEqual(
    interpretPostToolUse({ decision: 'block', reason: 'unchecked AC' }, { result: '' }),
    { overwriteResult: 'unchecked AC' },
  );
});

test('shouldSkipPostToolDispatch skips failed calls and unrelated tools', () => {
  assert.equal(
    shouldSkipPostToolDispatch({ error: 'exit status 1', toolCall: { name: 'run_command' } }),
    true,
  );
  assert.equal(shouldSkipPostToolDispatch({ error: '', toolCall: { name: 'edit_file' } }), false);
  assert.equal(shouldSkipPostToolDispatch({ toolCall: { name: 'search_web' } }), true);
});

test('shouldSkipStopGate skips subagents, non-idle loops, and non-normal terminations', () => {
  assert.equal(
    shouldSkipStopGate({ ...BASE, fullyIdle: true, terminationReason: 'NO_TOOL_CALL' }),
    false,
  );
  assert.equal(
    shouldSkipStopGate({ conversationId: 'sub-1', rootConversationId: 'conv-1', fullyIdle: true }),
    true,
  );
  assert.equal(shouldSkipStopGate({ ...BASE, fullyIdle: false }), true);
  assert.equal(
    shouldSkipStopGate({ ...BASE, fullyIdle: true, terminationReason: 'USER_CANCELED' }),
    true,
  );
  assert.equal(shouldSkipStopGate({ ...BASE, fullyIdle: true, terminationReason: 'ERROR' }), true);
});

test('interpretStop continues until MAX_FORCED_CONTINUES, then allows and reports cappedNotice', () => {
  const block = { decision: 'block', reason: 'lint failed' };
  assert.equal(MAX_FORCED_CONTINUES, 2);
  assert.deepEqual(interpretStop(block, { executionNum: 0 }), {
    response: { decision: 'continue', reason: 'lint failed' },
  });
  assert.deepEqual(interpretStop(block, { executionNum: 1 }), {
    response: { decision: 'continue', reason: 'lint failed' },
  });
  assert.deepEqual(interpretStop(block, { executionNum: 2 }), {
    response: { decision: 'allow' },
    cappedNotice: 'lint failed',
  });
  assert.deepEqual(interpretStop(block, { continuationActive: true }), {
    response: { decision: 'allow' },
    cappedNotice: 'lint failed',
  });
  assert.deepEqual(interpretStop({ systemMessage: 'ticket still open' }, { executionNum: 0 }), {
    response: { decision: 'allow' },
  });
});
