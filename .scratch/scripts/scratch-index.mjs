#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  computeBucket,
  formatIndexMarkdown,
  isBlockedValue,
  isResolvedStatus,
  parseFrontmatter,
} from './lib/scratch-tracker.mjs';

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

function buildEntry(scratchDir, name) {
  const issuesDir = path.join(scratchDir, name, 'issues');
  if (!existsSync(issuesDir)) {
    return { name, bucket: 'open', doneCount: 0, totalCount: 0, issues: [] };
  }

  const issueFiles = readdirSync(issuesDir).filter((f) => f.endsWith('.md'));
  const parsedIssues = issueFiles.map((f) => ({
    number: /^(\d+)-/.exec(f)?.[1] ?? '0',
    ...readIssue(path.join(issuesDir, f)),
  }));
  const statuses = parsedIssues.map((i) => i.status);

  return {
    name,
    bucket: computeBucket(statuses),
    doneCount: statuses.filter(isResolvedStatus).length,
    totalCount: statuses.length,
    issues: parsedIssues.map((i) => ({
      number: i.number,
      title: i.title,
      status: i.status,
      blocked: isBlockedValue(i.blockedBy),
    })),
  };
}

function main() {
  const scratchDir = '.scratch/issues';
  const dirs = readdirSync(scratchDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);

  const entries = dirs.map((name) => buildEntry(scratchDir, name));
  const markdown = formatIndexMarkdown(entries);
  const indexPath = path.join(scratchDir, 'INDEX.md');

  writeFileSync(indexPath, markdown);
  console.log(`Wrote ${indexPath} (${entries.length} feature dir(s)).`);
}

main();
