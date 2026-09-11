// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isResolvedStatus, parseFrontmatter } from '../scripts/lib/seed-tracker.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..', '..');
export const seedDir = join(repoRoot, '.seed', 'issues');
const outFile = join(__dirname, 'public', 'data.json');

const ISSUE_FILENAME_RE = /^(\d+)-(.+)\.md$/;

// Mirrors parseFrontmatter's own fence detection (scripts/lib/seed-tracker.mjs)
// to pull out the raw `--- ... ---` block verbatim, for display as-is in the UI.
function extractFrontmatterBlock(content) {
  const normalized = content.replace(/\r\n/g, '\n');
  const closeIndex = normalized.indexOf('\n---', 4);
  return normalized.slice(0, closeIndex + 4);
}

function listFeatureSlugs() {
  return readdirSync(seedDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function parseIssueFile(feature, issuesDir, filename) {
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

function collectIssues() {
  const issues = [];
  for (const feature of listFeatureSlugs()) {
    const issuesDir = join(seedDir, feature, 'issues');
    let entries;
    try {
      entries = readdirSync(issuesDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      if (!entry.isFile()) continue;
      const issue = parseIssueFile(feature, issuesDir, entry.name);
      if (issue) issues.push(issue);
    }
  }

  issues.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  return issues;
}

export function generateData() {
  const issues = collectIssues();
  writeFileSync(outFile, JSON.stringify(issues, null, 2));
  console.log(`seed-ui: wrote ${issues.length} issue(s) to ${outFile}`);
  return issues;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  generateData();
}
