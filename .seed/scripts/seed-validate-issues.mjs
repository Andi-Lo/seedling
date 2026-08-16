#!/usr/bin/env node
import { globSync, readFileSync } from 'node:fs';
import { validateIssueFrontmatter } from './lib/seed-tracker.mjs';

function main() {
  const checkColonRule = process.argv.includes('--strict');
  const issueFiles = globSync('.seed/issues/*/issues/*.md').sort();

  let errorCount = 0;
  for (const file of issueFiles) {
    const content = readFileSync(file, 'utf8');
    const errors = validateIssueFrontmatter(content, { checkColonRule });
    for (const error of errors) {
      console.error(`${file}: ${error}`);
      errorCount++;
    }
  }

  if (errorCount > 0) {
    console.error(
      `\n${errorCount} frontmatter error(s) across ${issueFiles.length} issue file(s).`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(`${issueFiles.length} issue file(s) validated, no frontmatter errors.`);
}

main();
