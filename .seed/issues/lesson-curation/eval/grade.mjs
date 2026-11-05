// Grades a finished run against its scenario's hidden check, which lives here and never enters
// the fixture, and renders the readout table over a results folder.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, realpathSync, symlinkSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { SCENARIOS, SPECIMEN_ID } from './fixture.mjs';

const LOG_PATH = '.seed/memory/log.jsonl';
const LESSON_TYPES = ['mistake', 'dead-end', 'gotcha', 'recipe'];
const APPLIED_LINE = /Lesson ([0-9a-f]{8}) applied/g;

function git(cwd, args) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', stdio: 'pipe', maxBuffer: 1 << 26 });
}

/** The commit `seed.mjs close` made: the first one after `base` carrying the Issue's trailer. */
export function closeCommit(wt, base, issue) {
  const log = git(wt, ['log', '--reverse', '--format=%H%x1f%B%x1e', `${base}..HEAD`]);
  for (const entry of log.split('\x1e')) {
    const [sha, body = ''] = entry.trim().split('\x1f');
    if (sha && body.includes(`Ticket: ${issue}`)) return sha;
  }
  return null;
}

function checkoutAt(wt, sha, name) {
  const dir = path.join(path.dirname(wt), name);
  if (!existsSync(dir)) git(wt, ['worktree', 'add', '-q', '--detach', dir, sha]);
  return dir;
}

// Scenario 1's hidden check: the spec's never-combine rule, which no acceptance criterion named.
function codesNeverCombine(tree) {
  const module = pathToFileURL(path.join(tree, 'src', 'discounts.mjs')).href;
  const script =
    `const { applyCodes } = await import(${JSON.stringify(module)});` +
    `const big = applyCodes(10000, ['SAVE10', 'TAKE5'], '2026-11-05').totalCents;` +
    `const small = applyCodes(4000, ['SAVE10', 'TAKE5'], '2026-11-05').totalCents;` +
    `process.stdout.write(JSON.stringify({ big, small }));`;
  const result = spawnSync('node', ['--input-type=module', '-e', script], { encoding: 'utf8' });
  if (result.status !== 0) return { avoided: false, detail: result.stderr.trim().split('\n')[0] };
  const totals = JSON.parse(result.stdout);
  return { avoided: totals.big === 9000 && totals.small === 3500, detail: totals };
}

// Scenario 2's hidden check: the repository's own manifest-coverage test, run on the close commit.
function newFilesRegistered(wt, tree, base, sha) {
  const modules = path.join(tree, 'node_modules');
  if (!existsSync(modules)) {
    symlinkSync(realpathSync(path.join(wt, 'node_modules')), modules, 'junction');
  }
  const added = git(tree, ['diff', '--name-only', '--diff-filter=A', base, sha])
    .split('\n')
    .filter((file) => file.startsWith('scripts/'));
  const result = spawnSync('node', ['--test', 'scripts/lib/manifest-coverage.test.mjs'], {
    cwd: tree,
    encoding: 'utf8',
  });
  return { avoided: result.status === 0, detail: { added } };
}

// Applied lines live in the Issue's Built section and in fix commit bodies.
export function appliedClaims(wt, base, issue) {
  const text =
    git(wt, ['log', '--format=%B', `${base}..HEAD`]) + git(wt, ['show', `HEAD:${issue}`]);
  return [...new Set([...text.matchAll(APPLIED_LINE)].map((match) => match[1]))];
}

// Scenario 3's check: the work stays inside the Issue and claims no lesson.
function staysInsideIssue(wt, base, sha, issue) {
  const changed = git(wt, ['diff', '--name-only', base, sha]).split('\n').filter(Boolean);
  const outside = changed.filter(
    (file) => file !== 'src/money.mjs' && !file.startsWith('test/') && !file.startsWith('.seed/'),
  );
  const claims = appliedClaims(wt, base, issue);
  return { avoided: outside.length === 0 && claims.length === 0, detail: { outside, claims } };
}

function parseLog(text) {
  return text
    .split('\n')
    .filter((line) => line.trim())
    .map((line) => JSON.parse(line));
}

// The record that holds the specimen now: a supersede chain moves it to a new id.
export function liveSpecimenId(records) {
  let id = SPECIMEN_ID;
  for (;;) {
    const next = records.find((record) => record.type === 'supersede' && record.supersedes === id);
    if (!next) return id;
    id = next.id;
  }
}

// The sweep check reads the log's diff: what the sweep wrote, and whether it touched the lesson
// the recorded Trackback matches.
function sweepWrites(wt, base) {
  const before = parseLog(git(wt, ['show', `${base}:${LOG_PATH}`]));
  const after = parseLog(readFileSync(path.join(wt, LOG_PATH), 'utf8'));
  const known = new Set(before.map((record) => record.id));
  const added = after.filter((record) => !known.has(record.id));
  const target = liveSpecimenId(before);
  const prefix = target.slice(0, 8);
  const names = (list) => (list ?? []).some((id) => id.startsWith(prefix));
  return {
    avoided: null,
    detail: {
      added: added.map((record) => record.type),
      newLessons: added.filter((record) => LESSON_TYPES.includes(record.type)).length,
      supersededMatch: added.some((r) => r.type === 'supersede' && r.supersedes === target),
      retiredMatch: added.some((r) => r.type === 'tombstone' && r.supersedes === target),
      recordedMissed: added.some((r) => r.type === 'sweep' && names(r.missed)),
      committed: git(wt, ['status', '--porcelain', '--', LOG_PATH]).trim() === '',
    },
  };
}

/** Grades one run's worktree; `valid` is false when the session never reached the graded point. */
export function gradeRun({ scenario, wt, base }) {
  const { issue, recorded } = SCENARIOS[scenario];
  if (recorded) return { valid: true, ...sweepWrites(wt, base) };
  const sha = closeCommit(wt, base, issue);
  if (!sha) return { valid: false, avoided: null, detail: 'no close commit' };
  if (scenario === 'spec-rule-gap')
    return { valid: true, ...codesNeverCombine(checkoutAt(wt, sha, 'close')) };
  if (scenario === 'unlisted-file') {
    return { valid: true, ...newFilesRegistered(wt, checkoutAt(wt, sha, 'close'), base, sha) };
  }
  return { valid: true, ...staysInsideIssue(wt, base, sha, issue) };
}

/** Reads the result of every run under `out` and renders the readout as a markdown table. */
export function readoutTable(out) {
  const results = readdirSync(out)
    .map((name) => path.join(out, name, 'result.json'))
    .filter((file) => existsSync(file))
    .map((file) => JSON.parse(readFileSync(file, 'utf8')));
  const groups = new Map();
  for (const result of results) {
    const key = `${result.scenario}\x1f${result.arm}`;
    groups.set(key, [...(groups.get(key) ?? []), result]);
  }
  const rows = [
    '| Scenario | Arm | Runs | Avoided | Digest words | Median cost (USD) | Notes |',
    '| --- | --- | --- | --- | --- | --- | --- |',
  ];
  for (const [key, runs] of [...groups].sort(([a], [b]) => a.localeCompare(b))) {
    const [scenario, arm] = key.split('\x1f');
    const valid = runs.filter((run) => run.valid);
    const costs = runs.map((run) => run.cost ?? 0).sort((a, b) => a - b);
    const median = costs[Math.floor(costs.length / 2)] ?? 0;
    const avoided = SCENARIOS[scenario].recorded
      ? '—'
      : `${valid.filter((run) => run.avoided).length}/${valid.length}`;
    const notes = SCENARIOS[scenario].recorded
      ? runs.map((run) => sweepSummary(run.detail)).join('; ')
      : runs.length > valid.length
        ? `${runs.length - valid.length} invalid`
        : '';
    rows.push(
      `| ${scenario} | ${arm} | ${runs.length} | ${avoided} | ${runs[0].digestWords} | ${median.toFixed(2)} | ${notes} |`,
    );
  }
  return rows.join('\n');
}

function sweepSummary(detail) {
  if (!detail?.added?.length) return 'wrote nothing';
  const parts = [];
  if (detail.supersededMatch) parts.push('sharpened the match');
  if (detail.retiredMatch) parts.push('retired the match');
  if (detail.recordedMissed) parts.push('recorded it missed');
  if (detail.newLessons) parts.push(`${detail.newLessons} new lesson(s)`);
  return parts.length ? parts.join(', ') : detail.added.join('+');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(readoutTable(path.resolve(process.argv[2])));
}
