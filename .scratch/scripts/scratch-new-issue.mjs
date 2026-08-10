#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  VALID_STATUSES,
  formatIssueFrontmatter,
  issueFilename,
  nextIssueNumber,
  validateIssueFrontmatter,
} from './lib/scratch-tracker.mjs';

function parseArgs(argv) {
  const positional = [];
  let status = 'needs-triage';
  let blockedBy = 'none';

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--status') {
      status = argv[++i];
    } else if (argv[i] === '--blocked-by') {
      blockedBy = argv[++i];
    } else {
      positional.push(argv[i]);
    }
  }

  const [featureSlug, title] = positional;
  return { featureSlug, title, status, blockedBy };
}

function main() {
  const { featureSlug, title, status, blockedBy } = parseArgs(process.argv.slice(2));

  if (!featureSlug || !title) {
    console.error(
      'Usage: node .scratch/scripts/scratch-new-issue.mjs <feature-slug> <title> [--status <status>] [--blocked-by <NN,NN>]',
    );
    process.exitCode = 1;
    return;
  }

  if (!VALID_STATUSES.includes(status)) {
    console.error(`Invalid --status "${status}" — must be one of: ${VALID_STATUSES.join(', ')}`);
    process.exitCode = 1;
    return;
  }

  const featureDir = path.join('.scratch', 'issues', featureSlug);
  if (!existsSync(featureDir)) {
    console.error(
      `${featureDir} does not exist — create the feature's spec.md first (see docs/agents/issue-tracker.md).`,
    );
    process.exitCode = 1;
    return;
  }

  const issuesDir = path.join(featureDir, 'issues');
  mkdirSync(issuesDir, { recursive: true });

  const number = nextIssueNumber(readdirSync(issuesDir));
  const filename = issueFilename(number, title);
  const filePath = path.join(issuesDir, filename);

  const content =
    formatIssueFrontmatter({ title, status, blockedBy }) +
    '\n## What to build\n\nTODO\n\n## Acceptance criteria\n\n- [ ] TODO\n';

  const errors = validateIssueFrontmatter(content);
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
    return;
  }

  writeFileSync(filePath, content);
  console.log(`Created ${filePath}`);
}

main();
