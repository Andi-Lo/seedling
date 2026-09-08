#!/usr/bin/env node
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  VALID_STATUSES,
  VALID_TICKET_TYPES,
  appendBlockedBy,
  defaultStatusForType,
  formatIssueFrontmatter,
  formatWayfinderBody,
  isResolvedStatus,
  issueFilename,
  nextIssueNumber,
  parseFrontmatter,
  setFrontmatterBlockedBy,
  validateIssueFrontmatter,
} from './lib/seed-tracker.mjs';

function parseArgs(argv) {
  const positional = [];
  let status;
  let blockedBy = 'none';
  let type;
  let blocks;

  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--status') {
      status = argv[++i];
    } else if (argv[i] === '--blocked-by') {
      blockedBy = argv[++i];
    } else if (argv[i] === '--blocks') {
      blocks = argv[++i];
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
  return { featureSlug, title, status, blockedBy, type, blocks };
}

function findIssueFilename(filenames, targetNumber) {
  return filenames.find((f) => {
    const match = /^(\d+)-/.exec(f);
    return match && Number(match[1]) === Number(targetNumber);
  });
}

// Resolves every number in a `--blocks` list against the feature's existing tickets, refusing
// (returning `errors`, not `targets`) if any is missing or already terminal — the new ticket
// can't gate work that's already settled. Nothing is written by this function; it only reads,
// so `main` can validate the whole `--blocks` list before touching disk.
function resolveBlocksTargets(issuesDir, filenames, blocks) {
  const errors = [];
  const targets = [];

  for (const rawNumber of blocks.split(',').map((n) => n.trim())) {
    const filename = findIssueFilename(filenames, rawNumber);
    if (!filename) {
      errors.push(`--blocks "${rawNumber}" does not name an existing ticket in this feature`);
      continue;
    }

    const filePath = path.join(issuesDir, filename);
    const content = readFileSync(filePath, 'utf8');
    const parsed = parseFrontmatter(content);
    const byKey = Object.fromEntries((parsed?.fields ?? []).map((f) => [f.key, f.value]));

    if (isResolvedStatus(byKey['Status'])) {
      errors.push(
        `--blocks "${rawNumber}" (${filename}) is already ${byKey['Status']} — can't add a blocker to a terminal ticket`,
      );
      continue;
    }

    targets.push({ filePath, content, blockedBy: byKey['Blocked by'] ?? 'none' });
  }

  return { errors, targets };
}

function main() {
  const { featureSlug, title, status, blockedBy, type, blocks } = parseArgs(process.argv.slice(2));

  if (!featureSlug || !title) {
    console.error(
      'Usage: node .seed/scripts/seed-new-issue.mjs <feature-slug> <title> [--status <status>] [--blocked-by <NN,NN>] [--blocks <NN,NN>] [--type <research|prototype|grilling|task>]',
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

  const filenames = readdirSync(issuesDir);

  // Resolved (and validated) before anything is written — a bad --blocks list must refuse the
  // whole command, not create the new ticket and then fail partway through rewriting the
  // tickets it's meant to block.
  let blocksTargets = [];
  if (blocks !== undefined) {
    const resolved = resolveBlocksTargets(issuesDir, filenames, blocks);
    if (resolved.errors.length > 0) {
      for (const error of resolved.errors) console.error(error);
      process.exitCode = 1;
      return;
    }
    blocksTargets = resolved.targets;
  }

  const number = nextIssueNumber(filenames);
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

  for (const target of blocksTargets) {
    const newBlockedBy = appendBlockedBy(target.blockedBy, number);
    writeFileSync(target.filePath, setFrontmatterBlockedBy(target.content, newBlockedBy));
    console.log(`Updated ${target.filePath} — Blocked by: ${newBlockedBy}`);
  }
}

main();
