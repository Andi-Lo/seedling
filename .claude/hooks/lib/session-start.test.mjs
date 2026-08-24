import { test } from 'node:test';
import assert from 'node:assert/strict';
import { meetsRequiredNodeVersion, planSessionStart } from './session-start.mjs';

test('meetsRequiredNodeVersion compares major versions only', () => {
  assert.equal(meetsRequiredNodeVersion('v22.1.0', '22'), true);
  assert.equal(meetsRequiredNodeVersion('v20.0.0', '22'), false);
});

test('meetsRequiredNodeVersion is permissive when either version fails to parse', () => {
  assert.equal(meetsRequiredNodeVersion('not-a-version', '22'), true);
  assert.equal(meetsRequiredNodeVersion('v22.1.0', 'not-a-version'), true);
});

test('ok when Node version satisfies .nvmrc and the dependency probe resolves', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v22.1.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {},
  });
  assert.deepEqual(result, { ok: true });
});

test('reports a stale Node version and names npm run setup', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v18.0.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {},
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /Node 22\+ is required.*v18\.0\.0/);
  assert.match(result.message, /npm run setup/);
});

test('reports missing dependencies when the probe throws', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v22.1.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {
      throw new Error("Cannot find package 'prettier'");
    },
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /Dependencies are not installed/);
  assert.match(result.message, /npm run setup/);
});

test('reports both problems together when both are present', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v18.0.0',
    requiredNodeVersion: '22',
    probeDependency: async () => {
      throw new Error('nope');
    },
  });
  assert.equal(result.ok, false);
  assert.match(result.message, /Node 22\+ is required/);
  assert.match(result.message, /Dependencies are not installed/);
});

test('skips the Node version check when no required version is given', async () => {
  const result = await planSessionStart({
    nodeVersion: 'v18.0.0',
    requiredNodeVersion: null,
    probeDependency: async () => {},
  });
  assert.deepEqual(result, { ok: true });
});
