import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { countReport, formatSummaryLine, readConsumerList } from './bump-consumers.mjs';

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
}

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

test('a worktree reads the consumer list from the main checkout', (t) => {
  const seedling = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'bump-seedling-')));
  const worktree = path.join(
    realpathSync.native(mkdtempSync(path.join(tmpdir(), 'bump-wt-'))),
    'wt',
  );
  t.after(() => rmSync(seedling, { recursive: true, force: true }));
  git(['init', '-q', '-b', 'main'], seedling);
  git(
    [
      '-c',
      'user.email=t@example.com',
      '-c',
      'user.name=T',
      'commit',
      '-q',
      '--allow-empty',
      '-m',
      'Initial',
    ],
    seedling,
  );
  git(['worktree', 'add', '-q', '-b', 'work', worktree], seedling);

  const empty = readConsumerList(worktree);
  assert.deepEqual(empty.paths, []);
  assert.ok(
    empty.hint.includes(
      `Copy consumers.example.json to consumers.json in ${seedling.replace(/\\/g, '/')}`,
    ),
    empty.hint,
  );

  writeFileSync(path.join(seedling, 'consumers.json'), JSON.stringify(['/work/drafty']));
  assert.deepEqual(readConsumerList(worktree), { paths: ['/work/drafty'], hint: null });
});
