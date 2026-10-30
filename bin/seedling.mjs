#!/usr/bin/env node
import { existsSync } from 'node:fs';
import { repoRoot } from '../.claude/skills/seed/scripts/tracker/git.mjs';
import { HOST_FLAGS, formatReport, parseHostFlags, sync } from './sync.mjs';

const [, , command, ...args] = process.argv;
// `migrate claude-md` is v4's own command, which `apply.mjs` still serves.
const V4_CLAUDE_MD_COMMAND = 'claude-md';
const applyEntry = new URL('./apply.mjs', import.meta.url);
const installRoot = () => repoRoot(process.cwd()) ?? process.cwd();

async function run(task) {
  try {
    await task();
  } catch (error) {
    console.error(`error: ${error.message}`);
    process.exitCode = 1;
  }
}

if (command === 'sync') {
  await run(() =>
    console.log(formatReport(sync({ targetDir: installRoot(), hosts: parseHostFlags(args) }))),
  );
} else if (command === 'migrate' && args[0] !== V4_CLAUDE_MD_COMMAND) {
  await run(async () => {
    const { migrate } = await import('./migrate/migrate.mjs');
    const write = args.includes('--write');
    const { report } = await migrate({ targetDir: installRoot(), write });
    console.log(
      report.length === 0
        ? 'Nothing to migrate: this project has no v4 install.'
        : formatReport(report),
    );
    if (!write && report.length > 0)
      console.log('\nDry run: nothing changed. Re-run with --write to apply.');
  });
} else if (existsSync(applyEntry)) {
  await import(applyEntry.href);
} else {
  console.error(`Usage: seedling sync [${HOST_FLAGS.join('] [')}] | seedling migrate [--write]`);
  process.exitCode = 1;
}
