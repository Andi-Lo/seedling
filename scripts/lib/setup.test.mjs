import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  meetsRequiredNodeVersion,
  nodeUpgradeGuidance,
  detectPlatform,
  runSteps,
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
