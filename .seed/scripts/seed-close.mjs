#!/usr/bin/env node
// Closes work on a ticket in one command: verifies the acceptance criteria with the existing
// single-ticket checker, sets the terminal status, regenerates and stages the tracker index,
// stages the work, and commits it with a `Ticket:` trailer. A Closure note (`--note-file`) is the
// one exception to bundling — it splits the closure into its own commit. See CONTEXT.md and
// docs/agents/issue-tracker.md.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { appendClosureNote, setFrontmatterStatus } from './lib/seed-tracker.mjs';
import { resolveTicket } from './lib/seed-ticket.mjs';
import {
  CLOSE_USAGE,
  closureCommitSubject,
  parseCloseArgs,
  terminalStatusRefusal,
} from './lib/seed-close.mjs';
import {
  SESSION_STORE_PATH,
  closeBinding,
  readSessionStore,
  writeSessionStore,
} from './lib/seed-session.mjs';
import {
  buildCommitMessage,
  commit,
  hasStagedChanges,
  repoRoot,
  stageAll,
  stagePaths,
} from './lib/seed-git.mjs';

const INDEX_PATH = '.seed/issues/INDEX.md';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function runScript(name, args, cwd) {
  return execFileSync('node', [path.join(import.meta.dirname, name), ...args], {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

function main() {
  const { ticketPath, status, message, noteFile, errors } = parseCloseArgs(process.argv.slice(2));
  if (errors.length > 0) {
    for (const error of errors) console.error(error);
    return fail(CLOSE_USAGE);
  }

  const root = repoRoot(process.cwd());
  if (!root) return fail('not a git repository — seed-close commits, so it needs one');

  const resolved = resolveTicket(root, ticketPath);
  if (resolved.error) return fail(resolved.error);
  const { absolute, ticket, parts, content: original, title } = resolved;

  const refusal = terminalStatusRefusal({ ticket, status: resolved.status });
  if (refusal) return fail(refusal);

  let note;
  if (noteFile !== undefined) {
    if (!existsSync(noteFile)) return fail(`${noteFile}: no such file (--note-file)`);
    note = readFileSync(noteFile, 'utf8').trim();
    if (!note) return fail(`${noteFile}: is empty (--note-file)`);
  }

  const withStatus = setFrontmatterStatus(original, status);
  writeFileSync(absolute, note ? appendClosureNote(withStatus, note) : withStatus);

  // The checker's contract is "this file's Status against this file's boxes", so the new status
  // has to be on disk before it has anything to check. Restore on refusal, so a ticket never
  // survives a failed close carrying a terminal status it hasn't earned.
  try {
    process.stdout.write(runScript('seed-check-ticket.mjs', [absolute], root));
  } catch (error) {
    writeFileSync(absolute, original);
    console.error(`${error.stdout ?? ''}${error.stderr ?? ''}`.trim());
    return fail(`${ticket}: not closed — acceptance criteria are unmet.`);
  }

  runScript('seed-index.mjs', [], root);

  const subject = message ?? title;
  const trailerTicket = ticket;
  const committed = [];

  // Never staged: the session store is machine-local state about who claimed what, and the note
  // file is scaffolding for this one command — its content belongs in the ticket and the commit
  // message, not as a file in the repo. A note written inside the working tree would otherwise be
  // swept up by the same `git add -A` that stages the work.
  // A note kept outside the repo needs no exclusion, and naming one to `git add` is a fatal error.
  // On Windows that case includes a different drive, where `path.relative` returns an absolute
  // path rather than anything starting with `..` — so both tests are needed.
  const neverStage = [SESSION_STORE_PATH.split(path.sep).join('/')];
  if (noteFile !== undefined) {
    const relativeNote = path.relative(root, path.resolve(noteFile));
    const insideRepo =
      relativeNote !== '' && !relativeNote.startsWith('..') && !path.isAbsolute(relativeNote);
    if (insideRepo) neverStage.push(relativeNote.split(path.sep).join('/'));
  }

  // Git is the one step that can fail for reasons this script can't anticipate (hooks, a locked
  // index, an unconfigured identity). Report what git said and what was already committed, rather
  // than a stack trace over a half-finished closure.
  try {
    if (note) {
      stageAll(root, [...neverStage, ticket, INDEX_PATH]);
      if (hasStagedChanges(root)) {
        commit(root, buildCommitMessage({ subject, ticket: trailerTicket }));
        committed.push(subject);
      }
      const closureSubject = closureCommitSubject({ number: parts.number, title });
      stagePaths(root, [ticket, INDEX_PATH]);
      commit(
        root,
        buildCommitMessage({ subject: closureSubject, body: note, ticket: trailerTicket }),
      );
      committed.push(closureSubject);
    } else {
      stageAll(root, neverStage);
      if (!hasStagedChanges(root)) {
        return fail(`${ticket}: nothing staged to commit — is the work already committed?`);
      }
      commit(root, buildCommitMessage({ subject, ticket: trailerTicket }));
      committed.push(subject);
    }
  } catch (error) {
    console.error(`${error.stdout ?? ''}${error.stderr ?? ''}`.trim());
    for (const line of committed) console.error(`  already committed: ${line}`);
    return fail(
      `${ticket}: git failed during close — the ticket is set to "${status}" on disk, but the ` +
        'commit above is incomplete. Fix the git problem, then commit by hand — re-running is ' +
        'refused now that the status is terminal, so set Status back first if you want that.',
    );
  }

  const storePath = path.join(root, SESSION_STORE_PATH);
  writeSessionStore(
    storePath,
    closeBinding(readSessionStore(storePath), { ticket, now: new Date().toISOString() }),
  );

  console.log(`Closed ${parts.feature} #${parts.number} - ${title} (Status: ${status})`);
  for (const line of committed) console.log(`  commit: ${line}`);
}

main();
