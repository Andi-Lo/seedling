#!/usr/bin/env node
/* eslint-disable */
// `seed.mjs lessons [<feature>]`: lists each live lesson with how often it was applied, so a
// maintainer can see whether memory is used and which lessons earn their place. Read-only; the
// counting lives in `applied.mjs`. Without a feature it lists every scope.
import { execFileSync } from 'node:child_process';
import { existsSync, globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { buildDigest } from './digest.mjs';
import { countApplied, formatLessons } from './applied.mjs';
import { VERDICT_LINE } from './verdicts.mjs';
import { MEMORY_LOG_PATH, readMemoryState } from './state.mjs';
import { markStale } from './recall/paths.mjs';
import { repoRoot, trackedFiles } from '../tracker/git.mjs';

function git(root, args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
    maxBuffer: 1 << 28,
  });
}

// Commit bodies carry close's `Lessons-shown:` trailers and the verdicts of Batch-review fixes;
// Issue files carry the Built ones, dated by their last commit, or today when not yet committed.
// `--grep` keeps the read to the commits that cite a lesson, however long the history.
function appliedSources(root) {
  const sources = git(root, [
    'log',
    '-E',
    `--grep=${VERDICT_LINE.source}`,
    '--grep=^Lessons-shown:',
    '--format=%cI%x1f%B%x1e',
  ])
    .split('\x1e')
    .map((entry) => entry.trim().split('\x1f'))
    .filter(([date, body]) => date && body)
    .map(([date, body]) => ({ date, text: body }));
  for (const file of globSync('.seed/issues/*/issues/*.md', { cwd: root })) {
    const text = readFileSync(path.join(root, file), 'utf8');
    if (!new RegExp(VERDICT_LINE.source).test(text)) continue;
    const date =
      git(root, ['log', '-1', '--format=%cI', '--', file]).trim() || new Date().toISOString();
    sources.push({ date, text });
  }
  return sources;
}

function main() {
  const args = process.argv.slice(2);
  if (args.length > 1) {
    console.error('Usage: seed.mjs lessons [<feature>]');
    process.exitCode = 1;
    return;
  }
  const root = repoRoot(process.cwd()) ?? process.cwd();
  if (readMemoryState(root) === 'inactive') {
    console.log('memory: inactive — there are no lessons to list.');
    return;
  }
  const logPath = path.join(root, MEMORY_LOG_PATH);
  const log = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
  const entries = markStale(buildDigest(log, { feature: args[0] ?? null }), () =>
    trackedFiles(root),
  );
  console.log(formatLessons(countApplied(entries, appliedSources(root))));
}

main();
