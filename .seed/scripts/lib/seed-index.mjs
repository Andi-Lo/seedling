// Builds and writes `.seed/issues/INDEX.md` — the read-and-render logic shared by the
// `seed-index.mjs` CLI and the seed-ui watcher (`../../ui/server.mjs`'s `onIssuesChanged`), so
// neither has to duplicate how a Feature's entry gets built. See `seed-tracker.mjs` for the pure
// formatting/bucketing rules this composes with the disk and git reads below.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  computeBucket,
  formatIndexMarkdown,
  isBlockedValue,
  isResolvedStatus,
  parseFrontmatter,
  readFeatureState,
} from './seed-tracker.mjs';
import { lastActivityTimestamp, repoRoot } from './seed-git.mjs';

function readIssue(issuePath) {
  const content = readFileSync(issuePath, 'utf8');
  const parsed = parseFrontmatter(content);
  if (!parsed) return { title: '', status: '', blockedBy: '' };
  const byKey = Object.fromEntries(parsed.fields.map((f) => [f.key, f.value]));
  return {
    title: byKey['Title'] ?? '',
    status: byKey['Status'] ?? '',
    blockedBy: byKey['Blocked by'] ?? '',
  };
}

// A Feature's State lives on its spec.md — see readFeatureState for the tolerance rules (no
// spec.md, no fence, no State: line all fall back to 'effort').
function readSpecState(featureDir) {
  const specPath = path.join(featureDir, 'spec.md');
  if (!existsSync(specPath)) return readFeatureState(null);
  return readFeatureState(readFileSync(specPath, 'utf8'));
}

function buildEntry(seedDir, name, root, relSeedDir) {
  const featureDir = path.join(seedDir, name);
  const issuesDir = path.join(featureDir, 'issues');
  const issueFiles = existsSync(issuesDir)
    ? readdirSync(issuesDir).filter((f) => f.endsWith('.md'))
    : [];
  const parsedIssues = issueFiles.map((f) => ({
    number: /^(\d+)-/.exec(f)?.[1] ?? '0',
    ...readIssue(path.join(issuesDir, f)),
  }));
  const statuses = parsedIssues.map((i) => i.status);
  const state = readSpecState(featureDir);

  return {
    name,
    bucket: computeBucket(statuses, state),
    doneCount: statuses.filter(isResolvedStatus).length,
    totalCount: statuses.length,
    // Directory-scoped, trailing slash so a feature name that's a prefix of another (there are
    // none today, but nothing rules it out) can't collide — see lastActivityTimestamp.
    lastActivity: lastActivityTimestamp(root, `${relSeedDir}/${name}/`),
    issues: parsedIssues.map((i) => ({
      number: i.number,
      title: i.title,
      status: i.status,
      blocked: isBlockedValue(i.blockedBy),
    })),
  };
}

// Reads every Feature under `seedDir` and renders the INDEX.md markdown. `root` is the repo root
// (for `git log` scoping — see lastActivityTimestamp); `seedDir` and `root` are both absolute, so
// this reads the same regardless of the caller's own `cwd` (the CLI's `process.cwd()`, or the
// seed-ui server's own working directory).
export function buildIndexMarkdown(seedDir, root) {
  const relSeedDir = path.relative(root, seedDir).split(path.sep).join('/');
  const dirs = readdirSync(seedDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const entries = dirs.map((name) => buildEntry(seedDir, name, root, relSeedDir));
  return { markdown: formatIndexMarkdown(entries), featureCount: entries.length };
}

// Regenerates `.seed/issues/INDEX.md` in place, skipping the write when the freshly rendered
// markdown is byte-identical to what's already on disk. Two callers depend on that: seed-close.mjs
// stages INDEX.md on every close, so an unconditional write would show up as a diff with nothing
// in it whenever nothing about the index actually changed; and the seed-ui watcher (server.mjs)
// watches the very directory INDEX.md lives in, so a write that always happens would retrigger
// itself on every regeneration. A ticket edit that actually changes a Feature's status, title, or
// bucket changes what buildIndexMarkdown renders, so it still writes and still regenerates.
export function writeIndex({ seedDir, root } = {}) {
  const resolvedRoot = root ?? repoRoot(process.cwd()) ?? process.cwd();
  const resolvedSeedDir = seedDir ?? path.join(resolvedRoot, '.seed', 'issues');
  const { markdown, featureCount } = buildIndexMarkdown(resolvedSeedDir, resolvedRoot);
  const indexPath = path.join(resolvedSeedDir, 'INDEX.md');
  const previous = existsSync(indexPath) ? readFileSync(indexPath, 'utf8') : null;

  if (previous === markdown) return { path: indexPath, featureCount, wrote: false };
  writeFileSync(indexPath, markdown);
  return { path: indexPath, featureCount, wrote: true };
}
