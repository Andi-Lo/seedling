#!/usr/bin/env node
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  computeBucket,
  formatIndexMarkdown,
  isResolvedStatus,
  parseFrontmatter,
} from './lib/scratch-tracker.mjs';

function statusOf(issuePath) {
  const content = readFileSync(issuePath, 'utf8');
  const parsed = parseFrontmatter(content);
  if (!parsed) return '';
  return parsed.fields.find((field) => field.key === 'Status')?.value ?? '';
}

function buildEntry(scratchDir, name) {
  const issuesDir = path.join(scratchDir, name, 'issues');
  if (!existsSync(issuesDir)) {
    return { name, bucket: 'open', doneCount: 0, totalCount: 0 };
  }

  const issueFiles = readdirSync(issuesDir).filter((f) => f.endsWith('.md'));
  const statuses = issueFiles.map((f) => statusOf(path.join(issuesDir, f)));

  return {
    name,
    bucket: computeBucket(statuses),
    doneCount: statuses.filter(isResolvedStatus).length,
    totalCount: statuses.length,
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
