/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  DEFAULT_CONFIG,
  mergeConsumerConfig,
  readConsumerConfig,
  unknownDocsKeyWarnings,
} from './config.mjs';

test('a docs key Seedling does not read is warned about, naming the keys it reads', () => {
  assert.deepEqual(
    unknownDocsKeyWarnings({
      docs: { architecture: 'docs/ARCHITECTURE.md', ADR: 'docs/adr/*.md', adr: 'decisions' },
    }),
    ['docs.ADR is not a key Seedling reads; it reads docs.architecture and docs.adr.'],
  );
});

test('a docs value that is not an object is warned about', () => {
  for (const docs of ['docs/ARCHITECTURE.md', ['docs/adr'], null]) {
    assert.deepEqual(unknownDocsKeyWarnings({ docs }), [
      'docs must be an object; Seedling reads docs.architecture and docs.adr.',
    ]);
  }
});

test('a config without docs, or with only read docs keys, gets no warning', () => {
  assert.deepEqual(unknownDocsKeyWarnings({}), []);
  assert.deepEqual(unknownDocsKeyWarnings('not a config'), []);
  assert.deepEqual(unknownDocsKeyWarnings({ docs: { architecture: 'A.md', adr: 'adr' } }), []);
});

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
