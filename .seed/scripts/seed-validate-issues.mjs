#!/usr/bin/env node
import { globSync, readFileSync } from 'node:fs';
import { validateIssueFrontmatter, validateSpecFrontmatter } from './lib/seed-tracker.mjs';

function main() {
  const checkColonRule = process.argv.includes('--strict');
  const issueFiles = globSync('.seed/issues/*/issues/*.md').sort();
  // spec.md is a different frontmatter shape (State: only, no required-field-order rule — see
  // validateSpecFrontmatter) and is checked as a sibling pass in this same script, not folded
  // into the issueFiles glob/validateIssueFrontmatter above.
  const specFiles = globSync('.seed/issues/*/spec.md').sort();

  let errorCount = 0;
  for (const file of issueFiles) {
    const content = readFileSync(file, 'utf8');
    const errors = validateIssueFrontmatter(content, { checkColonRule });
    for (const error of errors) {
      console.error(`${file}: ${error}`);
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

  const fileCount = issueFiles.length + specFiles.length;
  if (errorCount > 0) {
    console.error(`\n${errorCount} frontmatter error(s) across ${fileCount} file(s).`);
    process.exitCode = 1;
    return;
  }

  console.log(`${fileCount} file(s) validated, no frontmatter errors.`);
}

main();
