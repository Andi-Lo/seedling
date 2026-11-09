import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countReport, formatSummaryLine, rewriteSeedSyncPin } from './bump-consumers.mjs';

function packageJson(seedSync) {
  return `{\n  "name": "consumer",\n  "scripts": {\n    "test": "node --test",\n    "seed:sync": "${seedSync}"\n  }\n}\n`;
}

test('the pin rewrite moves a v-prefixed ref and keeps every other byte', () => {
  const before = packageJson('npx -y github:Andi-Lo/seedling#v5.1.2 sync --claude --pi');
  const { text, hosts } = rewriteSeedSyncPin(before, 'v5.2.0');
  assert.equal(text, before.replace('#v5.1.2', '#v5.2.0'));
  assert.deepEqual(hosts, ['claude', 'pi']);
});

test('the pin rewrite replaces a ref without the v prefix', () => {
  const before = packageJson('npx -y github:Andi-Lo/seedling#5.1.0 sync --claude --pi');
  assert.equal(rewriteSeedSyncPin(before, 'v5.2.0').text, before.replace('#5.1.0', '#v5.2.0'));
});

test('the pin rewrite reads Host flags in either order', () => {
  const before = packageJson('npx -y github:Andi-Lo/seedling#v5.1.5 sync --pi --claude');
  const { text, hosts } = rewriteSeedSyncPin(before, 'v5.2.0');
  assert.match(text, /#v5\.2\.0 sync --pi --claude"/);
  assert.deepEqual(hosts, ['claude', 'pi']);
});

test('a package.json without a seed:sync script has no pin to rewrite', () => {
  assert.equal(
    rewriteSeedSyncPin('{\n  "scripts": { "test": "node --test" }\n}\n', 'v5.2.0'),
    null,
  );
});

test('the sync report is counted by outcome', () => {
  const output = [
    '> consumer@1.0.0 seed:sync',
    'wrote   .claude/skills/seed/SKILL.md',
    'wrote   .claude/skills/seed/VERSION',
    'created .seed/.gitattributes',
    'removed .claude/skills/seed/old.md',
  ].join('\r\n');
  assert.deepEqual(countReport(output), { wrote: 2, created: 1, removed: 1 });
});

test('a summary line names the status, the reason, the counts, the branch and each warning', () => {
  const line = formatSummaryLine('/work/drafty', {
    status: 'branch-left',
    reason: '/work/drafty has uncommitted changes',
    counts: { wrote: 3, created: 0, removed: 1 },
    branch: 'seedling/v5.2.0',
    warnings: ['unmerged seedling/v5.1.9 left alone'],
  });
  assert.equal(
    line,
    '/work/drafty: branch-left -- /work/drafty has uncommitted changes -- 3 wrote, 0 created, 1 removed' +
      ' -- on seedling/v5.2.0 -- warning: unmerged seedling/v5.1.9 left alone',
  );
});
