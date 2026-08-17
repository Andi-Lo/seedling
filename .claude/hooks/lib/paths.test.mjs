import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSlashes, isTicketFilePath } from './paths.mjs';

test('normalizeSlashes converts backslashes to forward slashes', () => {
  assert.equal(normalizeSlashes('I:\\workspace\\seedling\\.env'), 'I:/workspace/seedling/.env');
});

test('normalizeSlashes leaves forward-slash paths unchanged', () => {
  assert.equal(normalizeSlashes('.seed/issues/foo/spec.md'), '.seed/issues/foo/spec.md');
});

test('isTicketFilePath matches a ticket file, forward or backslash', () => {
  assert.equal(isTicketFilePath('.seed/issues/foo/issues/01-bar.md'), true);
  assert.equal(
    isTicketFilePath('I:\\workspace\\seedling\\.seed\\issues\\foo\\issues\\01-bar.md'),
    true,
  );
});

test('isTicketFilePath does not match a spec file', () => {
  assert.equal(isTicketFilePath('.seed/issues/foo/spec.md'), false);
});
