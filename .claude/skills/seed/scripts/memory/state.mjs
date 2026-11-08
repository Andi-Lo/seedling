/* eslint-disable */
// Pure decision logic for the agent-memory feature's four-state lifecycle
// (`inactive`/`active`/`paused`/`local`) — the transition table and the small text edits that
// implement it. `seed-memory-state.mjs` is the thin I/O shim that reads the current state off
// disk, calls `planMemoryStateTransition`, and executes the plan (write the marker, `git`
// track/untrack the log, edit `.gitignore`). See .seed/issues/agent-memory/spec.md's
// "Activation state" section for the settled design this mirrors.
//
// Exceptions to pure: `readMemoryState`, the shared marker reader every shim resolves state
// through, and `readActiveLog`/`readLessons`, the readers behind it — same lib-owned-I/O
// precedent as `seed-session.mjs`'s store readers.
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { liveLessons } from './digest.mjs';
import { markStale } from './recall/paths.mjs';
import { trackedFiles } from '../tracker/git.mjs';

export const MEMORY_DIR = '.seed/memory';
export const MEMORY_STATE_PATH = '.seed/memory/state.json';
export const MEMORY_LOG_PATH = '.seed/memory/log.jsonl';

// The `.gitignore` line added while (and only while) the state is `local`. Anchored like this
// repo's existing single-file entries (e.g. `/.seed/.local/sessions.json`) rather than a bare
// filename, so it can't accidentally match a same-named file elsewhere in the tree.
export const MEMORY_LOG_GITIGNORE_ENTRY = `/${MEMORY_LOG_PATH}`;

export const MEMORY_STATES = ['inactive', 'active', 'paused', 'local'];

// The feature ships off: a fresh `.seed/memory/state.json` (or one missing/unparseable) is
// always read as `inactive`, never as an error — see spec "the feature ships inactive by default".
export const DEFAULT_MEMORY_STATE = 'inactive';

// Renders the marker file's canonical content for a state — pretty-printed JSON with a trailing
// newline, exactly what `parseStateFile` reads back.
export function formatStateFile(state) {
  return JSON.stringify({ state }, null, 2) + '\n';
}

// Returns the recorded state, or null for anything that isn't a well-formed marker (missing
// file, invalid JSON, unknown state value) — callers fall back to `DEFAULT_MEMORY_STATE`.
export function parseStateFile(content) {
  try {
    const parsed = JSON.parse(content);
    if (parsed && MEMORY_STATES.includes(parsed.state)) return parsed.state;
  } catch {
    // an unparseable marker is indistinguishable from a missing one — both mean "no recorded state"
  }
  return null;
}

// Reads the state marker under `root`, treating a missing or unreadable marker as
// `DEFAULT_MEMORY_STATE` — the single resolution rule every consumer shares.
export function readMemoryState(root) {
  const statePath = path.join(root, MEMORY_STATE_PATH);
  if (!existsSync(statePath)) return DEFAULT_MEMORY_STATE;
  return parseStateFile(readFileSync(statePath, 'utf8')) ?? DEFAULT_MEMORY_STATE;
}

// The log's text for a reader, or null while memory is `inactive` or the log does not exist. The
// state is read first, so an inactive memory never opens the log.
export function readActiveLog(root) {
  if (readMemoryState(root) === 'inactive') return null;
  const logPath = path.join(root, MEMORY_LOG_PATH);
  return existsSync(logPath) ? readFileSync(logPath, 'utf8') : null;
}

// The live lessons, `stale` marked, with a `feature` keeping that feature's and the repo-global
// ones; null under the same conditions as `readActiveLog`.
export function readLessons(root, { feature = null } = {}) {
  const log = readActiveLog(root);
  if (log === null) return null;
  return markStale(liveLessons(log, { feature }), () => trackedFiles(root));
}

// Given the current state and the requested one, decides what the CLI shim needs to do:
// whether the log should be tracked/untracked in git, whether the `.gitignore` entry should be
// added/removed, and whether the transition is refused outright. Never touches disk or git
// itself — every effect here is a plain string the shim executes, so the whole table is testable
// without a real repo.
//
// The table (spec.md "Activation state", ticket 10):
//   active <-> paused         log untouched — still tracked, appends just stop being accepted
//   active/paused -> inactive log stays tracked and frozen — no deletion, no archiving
//   active/paused -> local    untrack the log (bytes kept), add the ignore entry
//   local -> active           refused unless `override` — re-tracks the log and drops the ignore
//                             entry, since it changes the sharing assumption content was written
//                             under
//   local -> paused/inactive  not called out separately by the ticket; derived from the same two
//                             principles below (no separate guard — only local -> active changes
//                             what "committed and shared" means going forward)
//
// Two principles cover every cell that isn't the guarded one: the ignore entry is present iff
// the target state is `local`, and the log is tracked in git unless the target state is `local`.
// Neither principle ever calls for deleting the log's bytes.
export function planMemoryStateTransition({ from, to, override = false }) {
  if (!MEMORY_STATES.includes(from)) {
    return {
      refused: true,
      reason: `unknown current state "${from}" — must be one of: ${MEMORY_STATES.join(', ')}`,
    };
  }
  if (!MEMORY_STATES.includes(to)) {
    return {
      refused: true,
      reason: `unknown target state "${to}" — must be one of: ${MEMORY_STATES.join(', ')}`,
    };
  }

  if (from === 'local' && to === 'active' && !override) {
    return {
      refused: true,
      reason:
        "refusing local -> active: this changes the sharing assumption the local log's content " +
        'was written under — a lesson jotted down assuming "this never leaves my machine" would ' +
        'become committed and shared. Pass an explicit override to proceed; it re-tracks the log ' +
        'and removes the .gitignore entry.',
    };
  }

  const log =
    from === 'local' && to !== 'local'
      ? 'track'
      : to === 'local' && from !== 'local'
        ? 'untrack'
        : 'none';
  const gitignore =
    to === 'local' && from !== 'local'
      ? 'add'
      : from === 'local' && to !== 'local'
        ? 'remove'
        : 'none';

  return { refused: false, from, to, log, gitignore };
}

// `.gitignore` line editing, kept pure so the transition's text effects are testable without a
// real file. Idempotent: adding an entry already present, or removing one that's absent, is a
// no-op that returns the input unchanged (byte-for-byte, so callers can skip writing when the
// content didn't change).
export function addGitignoreEntry(content, entry) {
  if (content.split('\n').includes(entry)) return content;
  const trimmed = content.replace(/\n+$/, '');
  return trimmed === '' ? `${entry}\n` : `${trimmed}\n${entry}\n`;
}

export function removeGitignoreEntry(content, entry) {
  if (!content.split('\n').includes(entry)) return content;
  return content
    .split('\n')
    .filter((line) => line !== entry)
    .join('\n');
}
