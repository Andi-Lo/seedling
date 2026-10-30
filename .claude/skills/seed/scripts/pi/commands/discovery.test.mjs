/* eslint-disable */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { commandCompletions, registerSeedCommand } from './discovery.mjs';

const router = `---
name: seed
---

## Commands

| Command | Reference | Does |
| ------- | --------- | ---- |
| \`plan\` | [plan.md](reference/plan.md) | Plan the work. |
| \`build\` | [build.md](reference/build.md) | Build the result. |

## Methods

| Method | Reference |
| ------ | --------- |
| \`testing\` | [testing.md](reference/testing.md) |
`;

test('command completions carry names and descriptions from the router, not Methods', () => {
  assert.deepEqual(commandCompletions(router, ''), [
    { value: 'plan', label: 'plan', description: 'Plan the work.' },
    { value: 'build', label: 'build', description: 'Build the result.' },
  ]);
  assert.deepEqual(commandCompletions(router.replaceAll('build', 'ship'), 's'), [
    { value: 'ship', label: 'ship', description: 'Build the result.' },
  ]);
  assert.deepEqual(commandCompletions(router.replaceAll('\n', '\r\n'), 'pl'), [
    { value: 'plan', label: 'plan', description: 'Plan the work.' },
  ]);
});

test('partial prefixes filter the command token and other input falls through to Pi', () => {
  assert.equal(commandCompletions(router, 'unknown'), null);
  assert.equal(commandCompletions(router, 'testing'), null);
  assert.equal(commandCompletions(router, 'build '), null);
  assert.equal(commandCompletions(router, 'build src/'), null);
  assert.equal(commandCompletions('# Empty router', ''), null);
});

function recorder() {
  const commands = new Map();
  const messages = [];
  let invoked = 0;
  return {
    commands,
    messages,
    onInvoke: () => {
      invoked += 1;
    },
    invocations: () => invoked,
    pi: {
      registerCommand: (name, command) => commands.set(name, command),
      sendUserMessage: (...args) => messages.push(args),
    },
  };
}

test('TUI registration exposes seed and completions from the shipped router', async () => {
  const f = recorder();
  registerSeedCommand(f.pi, 'tui', f.onInvoke);
  const command = f.commands.get('seed');
  assert.match(command.description, /Seedling/);
  const completions = command.getArgumentCompletions('re');
  assert.deepEqual(
    completions.map((item) => item.value),
    ['research', 'review', 'remember'],
  );
  assert.ok(completions.every((item) => item.description.length > 0));
  assert.equal(command.getArgumentCompletions('codebase-design'), null);
  for (const args of ['', 'help', 'implement #2 "path with spaces"']) {
    await command.handler(args);
  }
  assert.deepEqual(f.messages, [
    ['/skill:seed', { expandPromptTemplates: true, deliverAs: 'followUp' }],
    ['/skill:seed help', { expandPromptTemplates: true, deliverAs: 'followUp' }],
    [
      '/skill:seed implement #2 "path with spaces"',
      { expandPromptTemplates: true, deliverAs: 'followUp' },
    ],
  ]);
  assert.equal(f.invocations(), 3);
});

test('print, JSON, RPC, and unknown modes leave command dispatch to the existing input alias', () => {
  for (const mode of ['print', 'json', 'rpc', undefined]) {
    const f = recorder();
    registerSeedCommand(f.pi, mode, f.onInvoke);
    assert.equal(f.commands.size, 0);
    assert.equal(f.messages.length, 0);
  }
});
