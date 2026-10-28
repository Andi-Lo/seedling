#!/usr/bin/env node
/* eslint-disable */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  formatIssueFrontmatter,
  issueFilename,
  nextIssueNumber,
  validateIssueFrontmatter,
} from '../tracker.mjs';

// Zero-decision ticket capture: `npm run seed:draft -- "the thing"`. No feature slug, no body,
// no status choice — see .seed/issues/tracker-lifecycle/issues/02-zero-decision-ticket-capture.md
// and the **Draft** term in CONTEXT.md. Deliberately its own script rather than a flag on
// seed-new-issue.mjs: the behavior diverges too much to bolt on (no feature argument, the
// drafts directory is auto-created unconditionally instead of erroring, fixed frontmatter
// values, no flags at all).
function main() {
  const [title, body] = process.argv.slice(2);

  if (!title) {
    console.error('Usage: seed.mjs draft "<title>" ["<body>"]');
    process.exitCode = 1;
    return;
  }

  const content =
    formatIssueFrontmatter({ title, status: 'needs-triage', blockedBy: 'none' }) +
    (body ? `\n${body}\n` : '');

  const errors = validateIssueFrontmatter(content, { checkColonRule: true });
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
    return;
  }

  const issuesDir = path.join('.seed', 'issues', 'drafts', 'issues');
  mkdirSync(issuesDir, { recursive: true });

  const number = nextIssueNumber(readdirSync(issuesDir));
  const filename = issueFilename(number, title);
  const filePath = path.join(issuesDir, filename);

  writeFileSync(filePath, content);
  console.log(`Created ${filePath}`);
}

main();
