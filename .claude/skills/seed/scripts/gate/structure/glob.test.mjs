/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { globToRegExp } from './glob.mjs';

const matches = (glob, path) => globToRegExp(glob).test(path);

test('a single star and a question mark stop at a slash', () => {
  assert.ok(matches('scripts/*.mjs', 'scripts/a.mjs'));
  assert.ok(!matches('scripts/*.mjs', 'scripts/lib/a.mjs'));
  assert.ok(matches('a?.md', 'ab.md'));
  assert.ok(!matches('a?.md', 'a/.md'));
});

test('a double star crosses slashes, and a trailing one matches the folder too', () => {
  assert.ok(matches('scripts/**/*.mjs', 'scripts/a.mjs'));
  assert.ok(matches('scripts/**/*.mjs', 'scripts/lib/deep/a.mjs'));
  assert.ok(matches('.seed/issues/**', '.seed/issues'));
  assert.ok(matches('.seed/issues/**', '.seed/issues/a/b.md'));
});

test('an exact path matches only itself, dots included', () => {
  assert.ok(matches('scripts/lib/dist-apply.mjs', 'scripts/lib/dist-apply.mjs'));
  assert.ok(!matches('scripts/lib/dist-apply.mjs', 'scripts/lib/dist-applyXmjs'));
});
