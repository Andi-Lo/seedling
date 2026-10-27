/* eslint-disable */
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { repoRoot as gitRepoRoot } from '../tracker/git.mjs';
import { localStatePath } from '../tracker/local-state.mjs';
import { isResolvedStatus, parseFrontmatter } from '../tracker/tracker.mjs';

export function invokingRepoRoot() {
  return gitRepoRoot(process.cwd()) ?? process.cwd();
}

export function issuesDirOf(repoRoot) {
  return join(repoRoot, '.seed', 'issues');
}

export function dataFileOf(repoRoot) {
  return localStatePath(repoRoot, 'data.json');
}

const ISSUE_FILENAME_RE = /^(\d+)-(.+)\.md$/;

// Mirrors parseFrontmatter's own fence detection (scripts/lib/seed-tracker.mjs)
// to pull out the raw `--- ... ---` block verbatim, for display as-is in the UI.
function extractFrontmatterBlock(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const closeIndex = normalized.indexOf('\n---', 4);
  return normalized.slice(0, closeIndex + 4);
}

function listFeatureSlugs(seedDir) {
  return readdirSync(seedDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function parseIssueFile(repoRoot, feature, issuesDir, filename) {
  const match = ISSUE_FILENAME_RE.exec(filename);
  if (!match) return null;

  const filePath = join(issuesDir, filename);
  const content = readFileSync(filePath, 'utf8');
  const parsed = parseFrontmatter(content);
  if (!parsed) return null;

  const byKey = Object.fromEntries(parsed.fields.map((field) => [field.key, field.value]));
  const birthtime = statSync(filePath).birthtime;

  return {
    feature,
    number: match[1],
    slug: match[2],
    title: byKey['Title'] ?? '',
    status: byKey['Status'] ?? '',
    closed: isResolvedStatus(byKey['Status']),
    blockedBy: byKey['Blocked by'] || 'none',
    frontmatter: extractFrontmatterBlock(content),
    body: parsed.body.trim(),
    createdAt: birthtime.toISOString(),
    relativePath: relative(repoRoot, filePath).split(sep).join('/'),
    fileName: filename,
  };
}

function collectIssues(repoRoot) {
  const seedDir = issuesDirOf(repoRoot);
  const issues = [];
  for (const feature of listFeatureSlugs(seedDir)) {
    const issuesDir = join(seedDir, feature, 'issues');
    let entries;
    try {
      entries = readdirSync(issuesDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const issue = parseIssueFile(repoRoot, feature, issuesDir, entry.name);
      if (issue) issues.push(issue);
    }
  }

  issues.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return issues;
}

export function generateData(repoRoot = invokingRepoRoot()) {
  const issues = collectIssues(repoRoot);
  const outFile = dataFileOf(repoRoot);
  writeFileSync(outFile, JSON.stringify(issues, null, 2));
  console.log(`seed-ui: wrote ${issues.length} issue(s) to ${outFile}`);
  return issues;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  generateData();
}
