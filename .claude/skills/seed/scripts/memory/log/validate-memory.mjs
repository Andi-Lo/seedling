#!/usr/bin/env node
/* eslint-disable */
// Stop-gate CLI shim for the agent-memory log's schema-and-secret-guardrail validation — see
// .claude/skills/seed/scripts/memory/log/log-validation.mjs for the pure per-line/per-log logic this wraps, and
// .seed/issues/agent-memory/spec.md's "Guardrail & validation" for the settled design.
//
// No-ops (exit 0, quiet) when `.seed/memory/log.jsonl` doesn't exist — the feature ships
// `inactive` by default (see .claude/skills/seed/scripts/memory/state.mjs), and even `active` starts
// with no log file until the first `/remember` write.
//
// Validates only the lines newly appended since the last commit, not the whole file: the current
// working-tree content is compared against `git show HEAD:<path>` as a multiset (so a
// `union`-merge's scrambled line order never produces a false "new" line), and only lines present
// now but not in the committed version are checked. This keeps a pre-existing committed line
// immune to a guardrail rule tightened after it landed — the exact risk this ticket's handoff
// calls out — while still catching everything this turn is about to add. A repo with no commit
// yet, or a log that was never committed, has no baseline to diff against, so every line in that
// case counts as "new" — the same effective behavior as validating the whole file.
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { MEMORY_LOG_PATH } from '../state.mjs';
import { repoRoot } from '../../tracker/git.mjs';
import { ALLOWLIST_PATH, EMPTY_ALLOWLIST, parseAllowlist, validateLog } from './log-validation.mjs';

function readCommittedContent(root, repoRelativePath) {
  try {
    return execFileSync('git', ['show', `HEAD:${repoRelativePath}`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    // No commit yet, the file isn't tracked at HEAD, or this isn't a git repository — any of
    // these means there's no committed baseline, so every current line counts as newly appended.
    return null;
  }
}

function splitNonBlank(content) {
  return content.split('\n').filter((l) => l.trim() !== '');
}

// Multiset (count-based) difference, not a positional diff: a line's *count* in the committed
// content is what determines whether an occurrence in the current content is "already there" —
// position never matters, so a `union` merge's scrambled ordering can't produce a false positive.
function linesAddedSince(committedContent, currentContent) {
  const committedLines = committedContent === null ? [] : splitNonBlank(committedContent);
  const currentLines = splitNonBlank(currentContent);

  const remaining = new Map();
  for (const l of committedLines) remaining.set(l, (remaining.get(l) ?? 0) + 1);

  const added = [];
  for (const l of currentLines) {
    const count = remaining.get(l) ?? 0;
    if (count > 0) remaining.set(l, count - 1);
    else added.push(l);
  }
  return added;
}

function main() {
  // Anchored to the repo root like the other memory shims, so running from a subdirectory can't
  // silently read "no log" and pass; outside a git repo the cwd itself is the best-effort root.
  const root = repoRoot(process.cwd()) ?? process.cwd();

  const logPath = path.join(root, MEMORY_LOG_PATH);
  if (!existsSync(logPath)) return; // inactive, or active with nothing written yet

  const currentContent = readFileSync(logPath, 'utf8');
  const committedContent = readCommittedContent(root, MEMORY_LOG_PATH);
  const newLines = linesAddedSince(committedContent, currentContent);

  if (newLines.length === 0) {
    console.log('memory log: no newly appended lines to validate.');
    return;
  }

  const allowlistPath = path.join(root, ALLOWLIST_PATH);
  const allowlist = existsSync(allowlistPath)
    ? parseAllowlist(readFileSync(allowlistPath, 'utf8'))
    : EMPTY_ALLOWLIST;

  // Without a baseline (a `local` log is untracked) every line counts as new, including lessons
  // written before the cap or the lesson shape existed; `remember` holds every new write to both,
  // so the gate skips them here.
  const result = validateLog(newLines, { allowlist, writeRules: committedContent !== null });

  if (!result.valid) {
    for (const entry of result.invalid) {
      console.error(`${MEMORY_LOG_PATH}: newly appended line ${entry.line}: ${entry.reason}`);
    }
    console.error(
      `\n${result.invalid.length} invalid line(s) among ${result.lineCount} newly appended.`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(`memory log: ${result.lineCount} newly appended line(s) validated, no errors.`);
}

main();
