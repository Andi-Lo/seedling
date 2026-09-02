#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  VALID_STATUSES,
  VALID_TICKET_TYPES,
  defaultStatusForType,
  formatIssueFrontmatter,
  formatWayfinderBody,
  issueFilename,
  nextIssueNumber,
  validateIssueFrontmatter,
} from './lib/seed-tracker.mjs';

function parseArgs(argv) {
  const positional = [];
  let status;
  let blockedBy = 'none';
  let type;

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--status') {
      status = argv[++i];
    } else if (argv[i] === '--blocked-by') {
      blockedBy = argv[++i];
    } else if (argv[i] === '--type') {
      type = argv[++i];
    } else {
      positional.push(argv[i]);
    }
  }

  const [featureSlug, title] = positional;
  if (status === undefined) {
    status = type ? defaultStatusForType(type) : 'needs-triage';
  }
  return { featureSlug, title, status, blockedBy, type };
}

function main() {
  const { featureSlug, title, status, blockedBy, type } = parseArgs(process.argv.slice(2));

  if (!featureSlug || !title) {
    console.error(
      'Usage: node .seed/scripts/seed-new-issue.mjs <feature-slug> <title> [--status <status>] [--blocked-by <NN,NN>] [--type <research|prototype|grilling|task>]',
    );
    process.exitCode = 1;
    return;
  }

  if (type !== undefined && !VALID_TICKET_TYPES.includes(type)) {
    console.error(`Invalid --type "${type}" — must be one of: ${VALID_TICKET_TYPES.join(', ')}`);
    process.exitCode = 1;
    return;
  }

  if (!VALID_STATUSES.includes(status)) {
    console.error(`Invalid --status "${status}" — must be one of: ${VALID_STATUSES.join(', ')}`);
    process.exitCode = 1;
    return;
  }

  const featureDir = path.join('.seed', 'issues', featureSlug);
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
    (type
      ? formatWayfinderBody(type)
      : '\n## What to build\n\nTODO\n\n## Acceptance criteria\n\n- [ ] TODO\n');

  // `checkColonRule` is opt-in because validating an existing corpus must stay
  // lenient about tickets that predate the rule. A ticket being created right now
  // has no such excuse, so scaffolding always holds to it — catching a
  // YAML-breaking title here rather than leaving it for a later --strict run.
  const errors = validateIssueFrontmatter(content, { checkColonRule: true });
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    process.exitCode = 1;
    return;
  }

  writeFileSync(filePath, content);
  console.log(`Created ${filePath}`);
}

main();
