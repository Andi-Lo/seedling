/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planEnvBlock } from './env-block.mjs';

test('denies a root .env file', () => {
  const plan = planEnvBlock('.env');
  assert.equal(plan.deny, true);
  assert.match(plan.reason, /Editing env files is blocked: \.env/);
});

test('denies a nested .env.local file with forward slashes', () => {
  assert.equal(planEnvBlock('config/.env.local').deny, true);
});

test('denies a nested .env file with backslashes', () => {
  assert.equal(planEnvBlock('I:\\workspace\\seedling\\config\\.env').deny, true);
});

test('allows a file that merely contains "env" in its name', () => {
  assert.equal(planEnvBlock('src/environment.ts').deny, false);
});

test('allows a file with no path given', () => {
  assert.equal(planEnvBlock(undefined).deny, false);
});
