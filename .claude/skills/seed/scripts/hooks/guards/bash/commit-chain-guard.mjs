/* eslint-disable */
// PreToolUse Bash: deny a command that runs `git commit` after another command, so a check's exit
// code and output are read before the commit runs, never inside the same call. Pure decision
// function over the command's text — see `hooks/registry.mjs` for where it runs. It reads the
// command with the file-write guard's splitter and never runs the gate, so it holds no opinion
// about the tree, the index or a peer's dirty files.

import { commandOf, parseSegments } from './bash-file-write-guard.mjs';

const STAGING_AND_INSPECTION = new Set(['add', 'status', 'diff', 'log', 'rm', 'mv']);
const MESSAGE_FEEDERS = new Set(['echo', 'printf', 'cat']);

function isGit(command, subcommand) {
  return command.name === 'git' && command.args[0] === subcommand;
}

function isCommit(segment) {
  return isGit(commandOf(segment), 'commit');
}

function isAllowedBeforeCommit(segment) {
  const command = commandOf(segment);
  if (command.name === null || command.name === 'cd') return true;
  if (isGit(command, 'restore')) return command.args.some((arg) => /^(--staged|-S)$/.test(arg));
  return command.name === 'git' && STAGING_AND_INSPECTION.has(command.args[0]);
}

function messageFeeders(commit) {
  const feeders = [];
  for (let upstream = commit.pipedFrom; upstream; upstream = upstream.pipedFrom) {
    if (MESSAGE_FEEDERS.has(commandOf(upstream).name)) feeders.push(upstream);
  }
  return feeders;
}

function sourceOf(segment) {
  return segment.words.map((word) => word.raw).join(' ');
}

function firstOffenderBefore(segments, index) {
  const feeders = messageFeeders(segments[index]);
  return segments
    .slice(0, index)
    .find(
      (segment) =>
        !isCommit(segment) && !feeders.includes(segment) && !isAllowedBeforeCommit(segment),
    );
}

export function planCommitChainGuard(command) {
  if (!command) return { deny: false };

  const segments = parseSegments(command).filter((segment) => !segment.nested);
  for (const [index, segment] of segments.entries()) {
    if (!isCommit(segment)) continue;
    const offender = firstOffenderBefore(segments, index);
    if (!offender) continue;
    return {
      deny: true,
      reason:
        `Commit-chain guard: this call runs \`${sourceOf(offender)}\` before \`git commit\`, so ` +
        'its exit code and output cannot stop the commit and a trimmed output hides its failure. ' +
        'Run `node .claude/skills/seed/scripts/seed.mjs gate` in a call of its own, read its ' +
        'output, then commit in the next call. `git add`, `status`, `diff`, `log`, `rm`, `mv`, ' +
        '`restore --staged` and `cd` may share the commit call.',
    };
  }
  return { deny: false };
}
