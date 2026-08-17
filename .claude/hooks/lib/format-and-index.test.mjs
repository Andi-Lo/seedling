import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planFormatAndIndex } from './format-and-index.mjs';

test('formats any file but only lints .ts/.mjs/.js', () => {
  assert.deepEqual(planFormatAndIndex('README.md'), {
    format: true,
    lint: false,
    regenIndex: false,
  });
  assert.deepEqual(planFormatAndIndex('scripts/build.mjs'), {
    format: true,
    lint: true,
    regenIndex: false,
  });
});

test('regenerates the index for a ticket file, forward or backslash', () => {
  assert.equal(planFormatAndIndex('.seed/issues/foo/issues/01-bar.md').regenIndex, true);
  assert.equal(
    planFormatAndIndex('I:\\workspace\\seedling\\.seed\\issues\\foo\\issues\\01-bar.md').regenIndex,
    true,
  );
});

test('does not regenerate the index for a spec file', () => {
  assert.equal(planFormatAndIndex('.seed/issues/foo/spec.md').regenIndex, false);
});

test('no-ops when no path given', () => {
  assert.deepEqual(planFormatAndIndex(undefined), {
    format: false,
    lint: false,
    regenIndex: false,
  });
});
