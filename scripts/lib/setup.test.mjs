import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import {
  meetsRequiredNodeVersion,
  nodeUpgradeGuidance,
  detectPlatform,
  installSteps,
  setupSteps,
  runSteps,
  resolveConsumerRoot,
  loadConsumerSteps,
} from './setup.mjs';

test('meetsRequiredNodeVersion compares major versions only', () => {
  assert.equal(meetsRequiredNodeVersion('v22.1.0', '22'), true);
  assert.equal(meetsRequiredNodeVersion('v22.1.0', '22.9.0'), true);
  assert.equal(meetsRequiredNodeVersion('v23.0.0', '22'), true);
  assert.equal(meetsRequiredNodeVersion('v20.11.0', '22'), false);
  assert.equal(meetsRequiredNodeVersion('v18.0.0', '22'), false);
});

test('nodeUpgradeGuidance names nvm-windows on windows and nvm.sh elsewhere', () => {
  assert.match(nodeUpgradeGuidance('windows', '22', 'v18.0.0'), /nvm-windows/);
  assert.match(nodeUpgradeGuidance('windows', '22', 'v18.0.0'), /nvm install 22/);
  assert.match(nodeUpgradeGuidance('posix', '22', 'v18.0.0'), /nvm-sh/);
  assert.match(nodeUpgradeGuidance('posix', '22', 'v18.0.0'), /Found v18\.0\.0/);
});

test('detectPlatform maps win32 to windows and everything else to posix', () => {
  assert.equal(detectPlatform('win32'), 'windows');
  assert.equal(detectPlatform('darwin'), 'posix');
  assert.equal(detectPlatform('linux'), 'posix');
});

test('runSteps runs each step in order and stops at the first failure', () => {
  const calls = [];
  const spawnSync = (command, args, opts) => {
    calls.push({ command, args, cwd: opts.cwd });
    return { status: command === 'fails' ? 1 : 0 };
  };

  assert.throws(
    () =>
      runSteps(
        [
          { label: 'first', command: 'ok', args: [], cwd: '/a' },
          { label: 'second', command: 'fails', args: [], cwd: '/b' },
          { label: 'third', command: 'ok', args: [], cwd: '/c' },
        ],
        { spawnSync },
      ),
    /second failed/,
  );
  assert.deepEqual(
    calls.map((c) => c.command),
    ['ok', 'fails'],
  );
});

test('resolveConsumerRoot returns what repoRoot reports for the given cwd', () => {
  const repoRoot = (cwd) => {
    assert.equal(cwd, '/consumer/nested');
    return '/consumer';
  };

  assert.equal(resolveConsumerRoot('/consumer/nested', { repoRoot }), '/consumer');
});

test('resolveConsumerRoot falls back to cwd when repoRoot reports null (e.g. outside a repo)', () => {
  const repoRoot = () => null;

  assert.equal(resolveConsumerRoot('/somewhere', { repoRoot }), '/somewhere');
});

test('setupSteps runs seedling steps first, then the consumer steps, in order', () => {
  const consumerSteps = [{ label: 'consumer a' }, { label: 'consumer b' }];
  assert.deepEqual(setupSteps('/repo', { consumerSteps }), [
    ...installSteps('/repo'),
    ...consumerSteps,
  ]);
});

test('setupSteps defaults to seedling steps alone when no consumer steps are given', () => {
  assert.deepEqual(setupSteps('/repo'), installSteps('/repo'));
});

test('loadConsumerSteps returns setup.steps from .seed/config.json', async () => {
  const readFile = (filePath) => {
    assert.match(filePath, /config\.json$/);
    return JSON.stringify({ setup: { steps: [{ label: 'a' }, { label: 'b' }] } });
  };
  const result = await loadConsumerSteps('/consumer', { readFile });
  assert.deepEqual(result, { ok: true, steps: [{ label: 'a' }, { label: 'b' }] });
});

test('loadConsumerSteps runs no consumer steps when the config file or its key is absent', async () => {
  const missing = () => {
    throw new Error('ENOENT');
  };
  assert.deepEqual(await loadConsumerSteps('/consumer', { readFile: missing }), {
    ok: true,
    steps: [],
  });
  assert.deepEqual(await loadConsumerSteps('/consumer', { readFile: () => '{}' }), {
    ok: true,
    steps: [],
  });
});

test('loadConsumerSteps reports failure, naming the path, for unreadable JSON or a non-array', async () => {
  for (const raw of ['{ not json', JSON.stringify({ setup: { steps: 'npm ci' } })]) {
    const errors = [];
    const result = await loadConsumerSteps('/consumer', {
      readFile: () => raw,
      reportError: (message) => errors.push(message),
    });
    assert.deepEqual(result, { ok: false, steps: [] });
    assert.equal(errors.length, 1);
    assert.match(
      errors[0],
      new RegExp(path.join('consumer', '.seed', 'config.json').replace(/[\\.]/g, '\\$&')),
    );
  }
});
