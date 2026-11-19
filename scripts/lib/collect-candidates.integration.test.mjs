// The collection across consumer checkouts (improvement-cycle spec, seam 4), against scratch
// repositories standing in for two consumers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  cleanup,
  git,
  makeRepo,
  run,
} from '../../.claude/skills/seed/scripts/tracker/start/ritual-fixture.integration.test.mjs';
import { collectCandidates } from './collect-candidates.mjs';

function consumerWithLesson(version, appliedTimes) {
  const repo = makeRepo();
  run('memory-state', ['active'], repo);
  const entry = path.join(repo, 'entry.json');
  writeFileSync(
    entry,
    JSON.stringify({
      type: 'gotcha',
      feature: 'demo',
      content: 'When: closing. Do: stage it. Check: it is staged. Because: close commits it.',
    }),
  );
  const id = run('remember', ['--file', entry], repo).match(/Appended gotcha (\S+)/)[1];
  mkdirSync(path.join(repo, '.claude/skills/seed'), { recursive: true });
  writeFileSync(path.join(repo, '.claude/skills/seed/VERSION'), `${version}\n`);
  git(['add', '-A'], repo);
  git(['commit', '-qm', 'lesson'], repo);
  for (let i = 0; i < appliedTimes; i += 1) {
    git(
      ['commit', '-q', '--allow-empty', '-m', `Use\n\nLesson ${id.slice(0, 8)} applied: x.`],
      repo,
    );
  }
  return { repo, id8: id.slice(0, 8) };
}

function snapshot(repo) {
  return [
    git(['rev-parse', 'HEAD'], repo),
    git(['status', '--porcelain', '--ignored', '--untracked-files=all'], repo),
  ];
}

test('two consumers yield one ranked list tagged by consumer; a missing checkout is reported', () => {
  const quiet = consumerWithLesson('v5.1.0', 0);
  const busy = consumerWithLesson('v5.2.0', 2);
  const missing = path.join(path.dirname(quiet.repo), 'no-such-consumer-checkout');
  const before = [snapshot(quiet.repo), snapshot(busy.repo)];
  try {
    const { candidates, reports } = collectCandidates([missing, quiet.repo, busy.repo]);
    assert.deepEqual(
      candidates.map(({ id, consumer, branch, version, applied }) => [
        id,
        consumer,
        branch,
        version,
        applied,
      ]),
      [
        [busy.id8, path.basename(busy.repo), 'main', 'v5.2.0', 2],
        [quiet.id8, path.basename(quiet.repo), 'main', 'v5.1.0', 0],
      ],
    );
    assert.match(reports[0].error, /no checkout/);
    assert.deepEqual(
      reports.slice(1).map(({ count, branch }) => [count, branch]),
      [
        [1, 'main'],
        [1, 'main'],
      ],
    );
    assert.deepEqual([snapshot(quiet.repo), snapshot(busy.repo)], before);
  } finally {
    cleanup(quiet.repo);
    cleanup(busy.repo);
  }
});

test('a consumer with memory inactive is reported and contributes no candidate', () => {
  const repo = makeRepo();
  try {
    const { candidates, reports } = collectCandidates([repo]);
    assert.deepEqual(candidates, []);
    assert.equal(reports[0].inactive, true);
  } finally {
    cleanup(repo);
  }
});
