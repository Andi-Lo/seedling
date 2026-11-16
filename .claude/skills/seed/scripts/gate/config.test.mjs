/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DEFAULT_CONFIG, mergeConsumerConfig, readConsumerConfig } from './config.mjs';

test('a missing config file takes every default', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'seed-config-'));
  try {
    assert.deepEqual(readConsumerConfig(root), DEFAULT_CONFIG);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('a key the file omits takes its default, section by section', () => {
  const merged = mergeConsumerConfig({
    commentRatio: { ratio: 5 },
    gate: { steps: [{ name: 'x' }] },
  });
  assert.deepEqual(merged.commentRatio, { minRunLines: 6, ratio: 5, exemptFiles: [] });
  assert.deepEqual(merged.gate.steps, [{ name: 'x' }]);
  assert.deepEqual(merged.structure, DEFAULT_CONFIG.structure);
  assert.deepEqual(merged.setup, { steps: [] });
});

test('no improve section reads as land off', () => {
  assert.deepEqual(mergeConsumerConfig({}).improve, { land: false, bundleSource: false });
});

test('setting improve.land keeps every other default', () => {
  const merged = mergeConsumerConfig({ improve: { land: true } });
  assert.deepEqual(merged.improve, { land: true, bundleSource: false });
  for (const section of Object.keys(DEFAULT_CONFIG).filter((name) => name !== 'improve')) {
    assert.deepEqual(merged[section], DEFAULT_CONFIG[section], section);
  }
});

test('an unreadable config file names itself', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'seed-config-'));
  try {
    mkdirSync(path.join(root, '.seed'));
    writeFileSync(path.join(root, '.seed', 'config.json'), '{ nope');
    assert.throws(() => readConsumerConfig(root), /\.seed[\\/]config\.json is not valid JSON/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
