/* eslint-disable */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planUnboundedFindGuard } from './unbounded-find-guard.mjs';

test('denies the reported drive-root find, piped and stderr-redirected', () => {
  const plan = planUnboundedFindGuard(
    'find / -ipath "*tauri-plugin-dialog*permissions*" 2>/dev/null | head -30',
  );
  assert.equal(plan.deny, true);
  assert.match(plan.reason, /Glob tool/);
});

test('denies the reported subdirectory-scoped find with no -maxdepth', () => {
  const plan = planUnboundedFindGuard(
    'find "<worktree>\\src-tauri" -iname "*dialog*permission*" -o -iname "*dialog*" -path "*gen*" 2>/dev/null | head -30',
  );
  assert.equal(plan.deny, true);
});

test('does not deny a scoped find with -maxdepth', () => {
  const plan = planUnboundedFindGuard("find ./src -maxdepth 2 -name '*.ts'");
  assert.equal(plan.deny, false);
});

test('denies a bare drive-letter path even with -maxdepth', () => {
  assert.equal(planUnboundedFindGuard('find C:\\ -maxdepth 5 -name "*.log"').deny, true);
});

test('denies find with no path argument at all', () => {
  assert.equal(planUnboundedFindGuard('find -name "*.log"').deny, true);
});

test('denies a scoped find missing -maxdepth', () => {
  assert.equal(planUnboundedFindGuard('find ./src -name "*.ts"').deny, true);
});

test('does not deny find as a mere argument to another command', () => {
  assert.equal(planUnboundedFindGuard('cat find-guard.mjs').deny, false);
});

test('does not deny findstr', () => {
  assert.equal(planUnboundedFindGuard('findstr /s "TODO" *.ts').deny, false);
});

test('detects find after a shell operator, not just at the start', () => {
  assert.equal(planUnboundedFindGuard('cd /tmp && find / -maxdepth 3').deny, true);
});

test('a -maxdepth in a later chained command does not exempt an unbounded find', () => {
  assert.equal(planUnboundedFindGuard('find ./src -name x; echo -maxdepth 1').deny, true);
});

test('is case-sensitive: Windows Find/FIND is not the same risk surface', () => {
  assert.equal(planUnboundedFindGuard('Find / -iname "*.ts"').deny, false);
  assert.equal(planUnboundedFindGuard('FIND / -iname "*.ts"').deny, false);
});

test('no-ops when no command given', () => {
  assert.equal(planUnboundedFindGuard(undefined).deny, false);
});
