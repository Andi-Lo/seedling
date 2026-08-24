// Argument parsing and message shaping for `seed-close.mjs` — the parts worth unit-testing on
// their own, kept out of the CLI so the CLI is only orchestration.
import { VALID_STATUSES, isResolvedStatus } from './seed-tracker.mjs';

export const TERMINAL_STATUSES = VALID_STATUSES.filter(isResolvedStatus);

export const CLOSE_USAGE =
  'Usage: node .seed/scripts/seed-close.mjs <ticket-path> [--status <status>] ' +
  '[--message <subject>] [--note <text>]';

export function parseCloseArgs(argv) {
  const positional = [];
  const errors = [];
  let status = 'done';
  let message;
  let note;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--status' || arg === '-s') status = argv[++i];
    else if (arg === '--message' || arg === '-m') message = argv[++i];
    else if (arg === '--note' || arg === '-n') note = argv[++i];
    else if (arg.startsWith('-')) errors.push(`unknown option "${arg}"`);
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
  if (note !== undefined && !note.trim()) errors.push('--note needs text');

  return { ticketPath: positional[0], status, message, note, errors };
}

// A Closure note splits the commit (see CONTEXT.md), so the second commit needs its own subject.
// Modelled on this repo's existing split closures ("Close ticket 05 now that ...").
export function closureCommitSubject({ number, title }) {
  return `Close ticket ${number}: ${title}`;
}
