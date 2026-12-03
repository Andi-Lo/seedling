/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTicketCreationGuard } from './ticket-creation-guard.mjs';

const notExists = () => false;
const exists = () => true;

test('denies creating a new ticket file outside seed.mjs new-issue', () => {
  const plan = planTicketCreationGuard('.seed/issues/foo/issues/01-bar.md', notExists);
  assert.equal(plan.deny, true);
  assert.match(plan.reason, /seed\.mjs new-issue/);
});

test('denies with backslash-separated path', () => {
  const plan = planTicketCreationGuard(
    'I:\\workspace\\seedling\\.seed\\issues\\foo\\issues\\01-bar.md',
    notExists,
  );
  assert.equal(plan.deny, true);
});

test('allows when the ticket file already exists (editing, not creating)', () => {
  const plan = planTicketCreationGuard('.seed/issues/foo/issues/01-bar.md', exists);
  assert.equal(plan.deny, false);
});

test('allows a non-ticket path', () => {
  assert.equal(planTicketCreationGuard('.seed/issues/foo/spec.md', notExists).deny, false);
});

test('allows when no path given', () => {
  assert.equal(planTicketCreationGuard(undefined, notExists).deny, false);
});
