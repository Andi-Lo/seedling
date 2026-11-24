#!/usr/bin/env node
/* eslint-disable */
import { globSync, readFileSync } from 'node:fs';
import {
  parseFrontmatter,
  parseTicketPath,
  validateBlockedByEdges,
  validateIssueFrontmatter,
  validateSpecFrontmatter,
} from '../tracker.mjs';
import {
  CONSUMER_CONFIG_PATH,
  readConsumerConfigFile,
  unknownDocsKeyWarnings,
} from '../../gate/config.mjs';

function main() {
  const checkColonRule = process.argv.includes('--strict');
  const issueFiles = globSync('.seed/issues/*/issues/*.md').sort();
  // spec.md is a different frontmatter shape (State: only, no required-field-order rule — see
  // validateSpecFrontmatter) and is checked as a sibling pass in this same script, not folded
  // into the issueFiles glob/validateIssueFrontmatter above.
  const specFiles = globSync('.seed/issues/*/spec.md').sort();

  let errorCount = 0;
  // Grouped by Feature alongside the per-file frontmatter pass below, so the Blocked-by edge
  // check (existence + cycles — see validateBlockedByEdges) runs once per Feature afterwards,
  // rather than re-reading every issue file a second time.
  const ticketsByFeature = new Map();

  for (const file of issueFiles) {
    const content = readFileSync(file, 'utf8');
    const errors = validateIssueFrontmatter(content, { checkColonRule });
    for (const error of errors) {
      console.error(`${file}: ${error}`);
      errorCount++;
    }

    const ticketPath = parseTicketPath(file);
    const parsed = parseFrontmatter(content);
    if (ticketPath && parsed) {
      const blockedBy = parsed.fields.find((f) => f.key === 'Blocked by')?.value ?? '';
      const tickets = ticketsByFeature.get(ticketPath.feature) ?? [];
      tickets.push({ number: ticketPath.number, blockedBy });
      ticketsByFeature.set(ticketPath.feature, tickets);
    }
  }

  for (const [feature, tickets] of ticketsByFeature) {
    for (const error of validateBlockedByEdges(tickets)) {
      console.error(`.seed/issues/${feature}/issues: ${error}`);
      errorCount++;
    }
  }

  for (const file of specFiles) {
    const content = readFileSync(file, 'utf8');
    const errors = validateSpecFrontmatter(content);
    for (const error of errors) {
      console.error(`${file}: ${error}`);
      errorCount++;
    }
  }

  warnOnUnknownDocsKeys();

  const fileCount = issueFiles.length + specFiles.length;
  if (errorCount > 0) {
    console.error(`\n${errorCount} frontmatter error(s) across ${fileCount} file(s).`);
    process.exitCode = 1;
    return;
  }

  console.log(`${fileCount} file(s) validated, no frontmatter errors.`);
}

// A warning, never an error: the tracker is sound either way. An unreadable config is left to
// the gate, which reports it by name.
function warnOnUnknownDocsKeys() {
  let fileConfig;
  try {
    fileConfig = readConsumerConfigFile(process.cwd());
  } catch {
    return;
  }
  for (const warning of unknownDocsKeyWarnings(fileConfig)) {
    console.warn(`${CONSUMER_CONFIG_PATH}: warning: ${warning}`);
  }
}

main();
