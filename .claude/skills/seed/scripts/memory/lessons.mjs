#!/usr/bin/env node
/* eslint-disable */
// `seed.mjs lessons [--candidates] [<feature>]`: lists each live lesson with how often it was
// shown, applied, and found wrong, so a maintainer can see whether memory is used and which lessons
// earn their place; `--candidates` prints the same counts as JSON records ranked by the evidence
// that a lesson calls for a change. Read-only; the counting lives in `applied.mjs`, the ranking in
// `candidates.mjs`. Without a feature it lists every scope.
import { execFileSync } from 'node:child_process';
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { countApplied, formatLessons } from './applied.mjs';
import { candidateRecord, formatCandidates, rankCandidates } from './candidates.mjs';
import { VERDICT_LINE } from './verdicts.mjs';
import { readLessons, readMemoryState } from './state.mjs';
import { repoRoot } from '../tracker/git.mjs';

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
  const candidates = args.includes('--candidates');
  const rest = args.filter((arg) => arg !== '--candidates');
  if (rest.length > 1 || rest.some((arg) => arg.startsWith('--'))) {
    console.error('Usage: seed.mjs lessons [--candidates] [<feature>]');
    process.exitCode = 1;
    return;
  }
  const root = repoRoot(process.cwd()) ?? process.cwd();
  if (readMemoryState(root) === 'inactive') {
    console.log('memory: inactive — there are no lessons to list.');
    return;
  }
  const entries = readLessons(root, { feature: rest[0] ?? null }) ?? [];
  const rows = countApplied(entries, appliedSources(root));
  if (candidates) {
    const text = formatCandidates(rankCandidates(rows.map(candidateRecord)));
    if (text) console.log(text);
    return;
  }
  console.log(formatLessons(rows));
}

main();
