// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Argument parsing and message shaping for `seed-close.mjs` — the parts worth unit-testing on
// their own, kept out of the CLI so the CLI is only orchestration.
import { VALID_STATUSES, isResolvedStatus } from './seed-tracker.mjs';

export const TERMINAL_STATUSES = VALID_STATUSES.filter(isResolvedStatus);

export const CLOSE_USAGE =
  'Usage: node .seed/scripts/seed-close.mjs <ticket-path> [--status <status>] ' +
  '[--message <subject>] [--note-file <path>]';

// A Closure note arrives as a file path, never as the text itself. `npm run` forwards arguments
// through a shell that truncates any value at its first newline, silently — so a multi-paragraph
// note (the only kind worth writing) lost everything after paragraph one, in both the ticket and
// the commit body, with no error. `--note` is kept only to say that, since the docs and every
// agent that read them name the old flag.
export function parseCloseArgs(argv) {
  const positional = [];
  const errors = [];
  let status = 'done';
  let message;
  let noteFile;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--status' || arg === '-s') status = argv[++i];
    else if (arg === '--message' || arg === '-m') message = argv[++i];
    else if (arg === '--note-file') noteFile = argv[++i];
    else if (arg === '--note' || arg === '-n') {
      i++;
      errors.push(
        '--note is gone: `npm run` silently truncates an argument at its first newline, which ' +
          'dropped every paragraph but the first. Write the note to a file and pass ' +
          '--note-file <path>.',
      );
    } else if (arg.startsWith('-')) errors.push(`unknown option "${arg}"`);
    else positional.push(arg);
  }

  if (positional.length === 0) errors.push('missing <ticket-path>');
  if (positional.length > 1) errors.push(`expected one ticket path, got ${positional.length}`);
  if (!TERMINAL_STATUSES.includes(status)) {
    errors.push(
      `invalid --status "${status}" — closing sets a terminal status, one of: ` +
        TERMINAL_STATUSES.join(', '),
    );
  }
  if (message !== undefined && !message.trim()) errors.push('--message needs a subject');
  if (noteFile !== undefined && !noteFile.trim()) errors.push('--note-file needs a path');

  return { ticketPath: positional[0], status, message, noteFile, errors };
}

// Refuses a ticket that is already closed. A closed ticket is a historical record: anything found
// afterwards is a new ticket referencing it, never an amendment to this one (see CLAUDE.md). The
// message names the two real recovery paths, because the one case where re-closing is legitimate —
// a close whose git step failed partway, leaving the status set but nothing committed — otherwise
// looks identical from here.
export function terminalStatusRefusal({ ticket, status }) {
  if (!isResolvedStatus(status)) return null;
  return (
    `${ticket}: Status is already "${status}" — a closed ticket is a record, not a place to ` +
    'add to. Found something new? `npm run seed:new-issue` and close that instead. Recovering ' +
    'from a close whose commit failed? Set Status back by hand first.'
  );
}

// A Closure note splits the commit (see CONTEXT.md), so the second commit needs its own subject.
// Modelled on this repo's existing split closures ("Close ticket 05 now that ...").
export function closureCommitSubject({ number, title }) {
  return `Close ticket ${number}: ${title}`;
}

// Closing stages everything dirty, so a live foreign claim alone must not refuse it — only dirty
// paths outside the closing ticket's own bookkeeping (the ticket file, the session store, an
// optional note file) mean someone else's work is sitting in the same tree. `seed:close`
// has no way to attribute a dirty path to a ticket, so any such path is treated as unrelated,
// even if it is really this ticket's own unfinished work.
export function planCloseGuard({ foreignTicket, dirtyPaths, excludedPaths }) {
  if (!foreignTicket) return { refuse: false };
  const excluded = new Set(excludedPaths);
  const unrelated = dirtyPaths.filter((filePath) => !excluded.has(filePath));
  return unrelated.length === 0 ? { refuse: false } : { refuse: true, unrelated };
}

// Known machine droppings that land in trees mid-session — a Chromium crashpad `debug.log`
// was swept into a ticket commit here once (93d7c31) and repeatedly nearly so in a consumer.
// Nothing attributes an untracked file to a session, so close cannot tell cruft from work in
// general (that would need per-session touched-path tracking, deliberately not built — see
// ticket 26); what it can do is refuse the names that are never work, and let a human decide.
//
// Takes `untrackedPaths`, not the full `dirtyPaths` — a repo that deliberately *tracks* a
// denylist-matching path (a vendored `crashpad/` source tree, a `Thumbs.db` test fixture) has
// already made that call once, on purpose; it shouldn't be permanently unable to close any
// ticket that touches it just because the name matches. Narrowing to untracked droppings still
// covers every incident this guard was built for (ticket 26's were all untracked) and leaves a
// later *edit* to an already-tracked match sweepable again, which is consistent: tracking it in
// the first place was the human decision this guard defers to (ticket 29).
const CRUFT_BASENAMES = new Set(['debug.log', '.ds_store', 'thumbs.db', 'nul']);
const CRUFT_SEGMENTS = new Set(['crashpad']);

export function cruftPaths(untrackedPaths) {
  return untrackedPaths.filter((filePath) => {
    const segments = filePath.toLowerCase().split('/');
    return (
      CRUFT_BASENAMES.has(segments[segments.length - 1]) ||
      segments.some((segment) => CRUFT_SEGMENTS.has(segment))
    );
  });
}

export function cruftRefusal({ ticket, cruft }) {
  return (
    `${ticket}: refusing to close — the tree holds machine cruft that staging would sweep into ` +
    `this ticket's commit: ${cruft.join(', ')}. Delete it (or add it to .gitignore), then retry.`
  );
}

// Scopes what a close stages to what changed since this ticket's claim, plus its own bookkeeping
// — see ticket-closure/05. A `baseline` path is withheld even when this ticket itself later edits
// it, because close has no way to tell that edit apart from a peer's (same trade planCloseGuard
// makes above, applied per-path instead of to the whole close). `bookkeeping` paths (the ticket
// file) stage regardless of the baseline, since claiming is itself what dirtied them. `exclude`
// paths (the session store, an out-of-repo note file) neither stage nor get reported — they were
// never eligible to be swept in the first place.
export function planStagedPaths({ baseline, dirty, bookkeeping, exclude = [] }) {
  const baselineSet = new Set(baseline);
  const bookkeepingSet = new Set(bookkeeping);
  const excludeSet = new Set(exclude);
  const staged = [];
  const withheld = [];
  for (const filePath of dirty) {
    if (excludeSet.has(filePath)) continue;
    if (bookkeepingSet.has(filePath) || !baselineSet.has(filePath)) staged.push(filePath);
    else withheld.push(filePath);
  }
  return { staged, withheld };
}

export function foreignClaimRefusal({ ticket, foreignTicket, unrelated }) {
  return (
    `${ticket}: refusing to close — ticket ${foreignTicket} has a live claim on this tree, and ` +
    `these paths don't belong to this ticket's own close: ${unrelated.join(', ')}. Wait for that ` +
    'session to close, or resolve these paths by hand, then retry.'
  );
}
