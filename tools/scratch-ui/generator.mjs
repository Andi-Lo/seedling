import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isResolvedStatus, parseFrontmatter } from '../../scripts/lib/scratch-tracker.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(__dirname, '..', '..');
const scratchDir = join(repoRoot, '.scratch');
const outFile = join(__dirname, 'public', 'data.json');

const ISSUE_FILENAME_RE = /^(\d+)-(.+)\.md$/;
const COMMENTS_HEADING_RE = /\n## Comments\n/;

function listFeatureSlugs() {
  return readdirSync(scratchDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
}

function splitComments(body) {
  const match = COMMENTS_HEADING_RE.exec(body);
  if (!match) return { description: body.trim(), comments: '' };
  return {
    description: body.slice(0, match.index).trim(),
    comments: body.slice(match.index + match[0].length).trim(),
  };
}

function parseIssueFile(feature, issuesDir, filename) {
  const match = ISSUE_FILENAME_RE.exec(filename);
  if (!match) return null;

  const filePath = join(issuesDir, filename);
  const content = readFileSync(filePath, 'utf8');
  const parsed = parseFrontmatter(content);
  if (!parsed) return null;

  const byKey = Object.fromEntries(parsed.fields.map((field) => [field.key, field.value]));
  const { description, comments } = splitComments(parsed.body);
  const birthtime = statSync(filePath).birthtime;

  return {
    feature,
    number: match[1],
    slug: match[2],
    title: byKey['Title'] ?? '',
    status: byKey['Status'] ?? '',
    closed: isResolvedStatus(byKey['Status']),
    blockedBy: byKey['Blocked by'] || 'none',
    body: description,
    comments,
    createdAt: birthtime.toISOString(),
  };
}

function collectIssues() {
  const issues = [];
  for (const feature of listFeatureSlugs()) {
    const issuesDir = join(scratchDir, feature, 'issues');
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

const issues = collectIssues();
writeFileSync(outFile, JSON.stringify(issues, null, 2));
console.log(`scratch-ui: wrote ${issues.length} issue(s) to ${outFile}`);
