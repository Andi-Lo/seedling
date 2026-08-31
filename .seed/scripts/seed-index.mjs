#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  computeBucket,
  formatIndexMarkdown,
  isBlockedValue,
  isResolvedStatus,
  parseFrontmatter,
  readFeatureState,
} from './lib/seed-tracker.mjs';
import { lastActivityTimestamp, repoRoot } from './lib/seed-git.mjs';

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

function buildEntry(seedDir, name, root) {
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
    lastActivity: lastActivityTimestamp(root, `${seedDir}/${name}/`),
    issues: parsedIssues.map((i) => ({
      number: i.number,
      title: i.title,
      status: i.status,
      blocked: isBlockedValue(i.blockedBy),
    })),
  };
}

function main() {
  const seedDir = '.seed/issues';
  const root = repoRoot(process.cwd()) ?? process.cwd();
  const dirs = readdirSync(seedDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  const entries = dirs.map((name) => buildEntry(seedDir, name, root));
  const markdown = formatIndexMarkdown(entries);
  const indexPath = path.join(seedDir, 'INDEX.md');

  writeFileSync(indexPath, markdown);
  console.log(`Wrote ${indexPath} (${entries.length} feature dir(s)).`);
}

main();
