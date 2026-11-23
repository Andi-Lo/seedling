#!/usr/bin/env node
import { repoRoot } from '../.claude/skills/seed/scripts/tracker/git.mjs';
import { HOST_FLAGS, formatReport, parseHostFlags, sync } from './sync.mjs';

const [, , command, ...args] = process.argv;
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
} else {
  console.error(`Usage: seedling sync [${HOST_FLAGS.join('] [')}]`);
  process.exitCode = 1;
}
