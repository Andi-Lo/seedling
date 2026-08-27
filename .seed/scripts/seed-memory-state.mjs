#!/usr/bin/env node
// Toggles the agent-memory feature's activation state in one command — the marker, the log's
// git tracking, and the `.gitignore` entry all move together, so no transition ever needs a
// hand-edit of `.gitignore` or the state file on the side. See
// .seed/issues/agent-memory/spec.md ("Activation state") and
// .seed/scripts/lib/seed-memory-state.mjs (the pure transition table this executes).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  DEFAULT_MEMORY_STATE,
  MEMORY_DIR,
  MEMORY_LOG_GITIGNORE_ENTRY,
  MEMORY_LOG_PATH,
  MEMORY_STATES,
  MEMORY_STATE_PATH,
  addGitignoreEntry,
  formatStateFile,
  parseStateFile,
  planMemoryStateTransition,
  removeGitignoreEntry,
} from './lib/seed-memory-state.mjs';
import { git, isTracked, repoRoot } from './lib/seed-git.mjs';

const USAGE =
  'Usage: node .seed/scripts/seed-memory-state.mjs <inactive|active|paused|local> [--override]\n' +
  '  --override  required to go local -> active (re-shares a log written as local-only)';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function main() {
  const args = process.argv.slice(2);
  const override = args.includes('--override');
  const positional = args.filter((arg) => arg !== '--override');

  if (positional.length !== 1) return fail(USAGE);
  const [target] = positional;
  if (!MEMORY_STATES.includes(target)) {
    return fail(`unknown state "${target}"\n\n${USAGE}`);
  }

  const root = repoRoot(process.cwd());
  if (!root) return fail('not a git repository — seed-memory-state tracks/untracks in git');

  const statePath = path.join(root, MEMORY_STATE_PATH);
  const from = existsSync(statePath)
    ? (parseStateFile(readFileSync(statePath, 'utf8')) ?? DEFAULT_MEMORY_STATE)
    : DEFAULT_MEMORY_STATE;

  const plan = planMemoryStateTransition({ from, to: target, override });
  if (plan.refused) return fail(plan.reason);

  const memoryDir = path.join(root, MEMORY_DIR);
  if (!existsSync(memoryDir)) mkdirSync(memoryDir, { recursive: true });
  writeFileSync(statePath, formatStateFile(plan.to));

  // The `.gitignore` edit runs before the `git add` below on purpose: `git add` refuses outright
  // ("The following paths are ignored") on a still-ignored path, so re-tracking the log after a
  // `local` stint has to drop the ignore entry first or the add fails every time.
  const gitignorePath = path.join(root, '.gitignore');
  if (plan.gitignore === 'add') {
    const content = existsSync(gitignorePath) ? readFileSync(gitignorePath, 'utf8') : '';
    writeFileSync(gitignorePath, addGitignoreEntry(content, MEMORY_LOG_GITIGNORE_ENTRY));
  } else if (plan.gitignore === 'remove' && existsSync(gitignorePath)) {
    const content = readFileSync(gitignorePath, 'utf8');
    writeFileSync(gitignorePath, removeGitignoreEntry(content, MEMORY_LOG_GITIGNORE_ENTRY));
  }

  // The log itself may not exist yet (this ticket ships only the skeleton — the file appears
  // the first time `/remember` writes to it), so every git action below is a no-op when there's
  // nothing on disk to track/untrack, and each also checks git's own view of the path first so a
  // marker that's drifted from git's actual state (e.g. hand-edited) doesn't throw.
  const logPath = path.join(root, MEMORY_LOG_PATH);
  if (existsSync(logPath)) {
    if (plan.log === 'untrack' && isTracked(root, MEMORY_LOG_PATH)) {
      git(['rm', '--cached', '--', MEMORY_LOG_PATH], root);
    } else if (plan.log === 'track' && !isTracked(root, MEMORY_LOG_PATH)) {
      git(['add', '--', MEMORY_LOG_PATH], root);
    }
  }

  console.log(`Memory state: ${plan.from} -> ${plan.to}`);
  if (plan.log !== 'none') console.log(`  log:       ${plan.log} (${MEMORY_LOG_PATH})`);
  if (plan.gitignore !== 'none') {
    console.log(`  gitignore: ${plan.gitignore} ${MEMORY_LOG_GITIGNORE_ENTRY}`);
  }
}

main();
