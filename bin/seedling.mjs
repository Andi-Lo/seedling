#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { repoRoot } from '../.claude/skills/seed/scripts/tracker/git.mjs';
import { formatReport, sync } from './sync.mjs';

const [, , command] = process.argv;
const applyEntry = new URL('./apply.mjs', import.meta.url);

if (command === 'sync') {
  try {
    console.log(formatReport(sync({ targetDir: repoRoot(process.cwd()) ?? process.cwd() })));
  } catch (error) {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  }
} else if (existsSync(applyEntry)) {
  await import(applyEntry.href);
} else {
  console.error('Usage: seedling sync');
  process.exitCode = 1;
}
