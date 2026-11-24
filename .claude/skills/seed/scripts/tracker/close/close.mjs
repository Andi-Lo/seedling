#!/usr/bin/env node
/* eslint-disable */
// Closes work on a ticket in one command. See CONTEXT.md and .claude/skills/seed/docs/issue-tracker.md.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { appendClosureNote, setFrontmatterStatus } from '../tracker.mjs';
import { resolveTicket } from '../ticket.mjs';
import { runGate } from '../../gate/run-gate.mjs';
import {
  CONSUMER_CONFIG_PATH,
  readConsumerConfigFile,
  unknownDocsKeyWarnings,
} from '../../gate/config.mjs';
import { catalogLine } from '../../memory/recall/catalog.mjs';
import { SHORT_ID_LENGTH } from '../../memory/digest.mjs';
import { readRecall, shownForTicket } from '../../memory/recall/recall.mjs';
import { readLessons } from '../../memory/state.mjs';
import { planCloseLessons } from '../../memory/verdicts.mjs';
import {
  CLOSE_USAGE,
  closureCommitSubject,
  cruftPaths,
  cruftRefusal,
  foreignClaimRefusal,
  parseCloseArgs,
  planCloseGuard,
  pathsToAdd,
  planStagedPaths,
  terminalStatusRefusal,
} from './close-plan.mjs';
import {
  SESSION_STORE_PATH,
  baselineForTicket,
  closeBinding,
  findLiveForeignClaim,
  readSessionStore,
  resolveSessionId,
  writeSessionStore,
} from '../session/session.mjs';
import {
  buildCommitMessage,
  commit,
  dirtyPaths,
  hasStagedChanges,
  repoRoot,
  stagedPaths,
  stagedRemovals,
  stagePaths,
  untrackedPaths,
} from '../git.mjs';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

function stagePlan(root, plan) {
  stagePaths(root, pathsToAdd({ staged: plan.staged, stagedRemovals: stagedRemovals(root) }));
}

function runSeedCommand(command, args, cwd) {
  return execFileSync(
    'node',
    [path.join(import.meta.dirname, '..', '..', 'seed.mjs'), command, ...args],
    {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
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

  // The feature's spec.md is this ticket's own bookkeeping exactly like the ticket file itself
  // when the feature directory is brand new: `seed:new-issue` creates both together, untracked,
  // before `seed:start` ever runs, so both are already "dirty since before the claim" from git's
  // point of view (harness-hardening/42). An established feature's spec.md is untouched by this —
  // it simply never shows up as dirty, so treating it as bookkeeping here is a no-op.
  const specPath = path.join('.seed', 'issues', parts.feature, 'spec.md').split(path.sep).join('/');

  let note;
  if (noteFile !== undefined) {
    if (!existsSync(noteFile)) return fail(`${noteFile}: no such file (--note-file)`);
    note = readFileSync(noteFile, 'utf8').trim();
    if (!note) return fail(`${noteFile}: is empty (--note-file)`);
  }

  // The session store is machine-local and never committed. A note file inside the working tree
  // would otherwise be swept up by `git add -A`; one outside the repo needs no exclusion, and
  // naming it to `git add` is a fatal error — on Windows a different drive makes `path.relative`
  // return an absolute path rather than one starting with `..`, so both checks below are needed.
  const neverStage = [SESSION_STORE_PATH.split(path.sep).join('/')];
  if (noteFile !== undefined) {
    const relativeNote = path.relative(root, path.resolve(noteFile));
    const insideRepo =
      relativeNote !== '' && !relativeNote.startsWith('..') && !path.isAbsolute(relativeNote);
    if (insideRepo) neverStage.push(relativeNote.split(path.sep).join('/'));
  }

  // Both guards run before any write, so a refusal never leaves a half-finished closure. The
  // session store is re-read fresh just before the final write below, rather than reused, so a
  // concurrent write from another session's seed-start/seed-close isn't clobbered by a stale
  // in-memory copy held across the git operations in between.
  const cruft = cruftPaths(untrackedPaths(root));
  if (cruft.length > 0) return fail(cruftRefusal({ ticket, cruft }));

  const sessionId = resolveSessionId(process.env);
  const storePath = path.join(root, SESSION_STORE_PATH);
  const store = readSessionStore(storePath);
  const foreignTicket = findLiveForeignClaim(store, sessionId);
  if (foreignTicket) {
    const guard = planCloseGuard({
      foreignTicket,
      dirtyPaths: dirtyPaths(root),
      excludedPaths: [...neverStage, ticket, specPath],
    });
    if (guard.refuse) {
      return fail(foreignClaimRefusal({ ticket, foreignTicket, unrelated: guard.unrelated }));
    }
  }

  // What was already dirty when this ticket was claimed — recorded by seed:start, read back here
  // to scope what gets staged below. A ticket with no recorded baseline (claimed before this
  // field existed) reads as empty, matching today's unscoped behaviour.
  const baseline = baselineForTicket(store, ticket);

  const withStatus = setFrontmatterStatus(original, status);
  writeFileSync(absolute, note ? appendClosureNote(withStatus, note) : withStatus);

  // seed-check-ticket.mjs checks the file on disk, so the new status must be written before it
  // runs; restore it on refusal so a ticket never keeps a terminal status it hasn't earned.
  try {
    process.stdout.write(runSeedCommand('check-ticket', [absolute], root));
  } catch (error) {
    writeFileSync(absolute, original);
    console.error(`${error.stdout ?? ''}${error.stderr ?? ''}`.trim());
    return fail(`${ticket}: not closed — the ticket check above refused it.`);
  }

  const gate = runGate(root, { moment: 'close' });
  if (!gate.ok) {
    writeFileSync(absolute, original);
    if (gate.output) console.error(gate.output.trim());
    return fail(`${ticket}: not closed — the gate step "${gate.stepName}" failed.`);
  }

  runSeedCommand('index', [], root);

  const lessons = closeLessons(root, ticket, readFileSync(absolute, 'utf8'));
  if (lessons.missing.length > 0) {
    console.log(
      'Lessons shown for this ticket with no verdict line. Write `Lesson <id8> applied:` ' +
        'for any that changed the work; one that did not fit it needs nothing:',
    );
    for (const entry of lessons.missing) console.log(`  ${catalogLine(entry)}`);
  }

  const subject = message ?? title;
  const trailerTicket = ticket;
  const committed = [];
  let withheld;

  // Report what git said and what was already committed, rather than a stack trace over a
  // half-finished closure. Each commit's paths are captured from the index right before that
  // commit runs — this is the only point where "staged" and "about to be committed" are still
  // the same set. Staging is scoped by planStagedPaths: only what changed since this ticket's
  // baseline, plus its own bookkeeping, ever reaches `git add` — see ticket-closure/05.
  try {
    if (note) {
      const plan = planStagedPaths({
        baseline,
        dirty: dirtyPaths(root),
        bookkeeping: [specPath],
        exclude: [...neverStage, ticket],
      });
      withheld = plan.withheld;
      stagePlan(root, plan);
      if (hasStagedChanges(root)) {
        const paths = stagedPaths(root);
        commit(root, buildCommitMessage({ subject, ticket: trailerTicket }));
        committed.push({ subject, paths });
      }
      const closureSubject = closureCommitSubject({ number: parts.number, title });
      stagePaths(root, [ticket]);
      const closurePaths = stagedPaths(root);
      commit(
        root,
        buildCommitMessage({
          subject: closureSubject,
          body: note,
          ticket: trailerTicket,
          lessonsShown: lessons.trailer,
        }),
      );
      committed.push({ subject: closureSubject, paths: closurePaths });
    } else {
      const plan = planStagedPaths({
        baseline,
        dirty: dirtyPaths(root),
        bookkeeping: [ticket, specPath],
        exclude: neverStage,
      });
      withheld = plan.withheld;
      stagePlan(root, plan);
      if (!hasStagedChanges(root)) {
        return fail(`${ticket}: nothing staged to commit — is the work already committed?`);
      }
      const paths = stagedPaths(root);
      commit(
        root,
        buildCommitMessage({ subject, ticket: trailerTicket, lessonsShown: lessons.trailer }),
      );
      committed.push({ subject, paths });
    }
  } catch (error) {
    console.error(`${error.stdout ?? ''}${error.stderr ?? ''}`.trim());
    for (const entry of committed) console.error(`  already committed: ${entry.subject}`);
    return fail(
      `${ticket}: git failed during close — the ticket is set to "${status}" on disk, but the ` +
        'commit above is incomplete. Fix the git problem, add this failure to the ' +
        "ticket's `## Trackbacks` section, then commit by hand — re-running is " +
        'refused now that the status is terminal, so set Status back first if you want that.',
    );
  }

  writeSessionStore(
    storePath,
    closeBinding(readSessionStore(storePath), { ticket, now: new Date().toISOString() }),
  );

  console.log(`Closed ${parts.feature} #${parts.number} - ${title} (Status: ${status})`);
  for (const { subject: committedSubject, paths } of committed) {
    console.log(`  commit: ${committedSubject}`);
    for (const filePath of paths) console.log(`    ${filePath}`);
  }
  if (withheld.length > 0) {
    console.log('  withheld (dirty before this ticket was claimed):');
    for (const filePath of withheld) console.log(`    ${filePath}`);
  }

  for (const entry of lessons.wrong) {
    console.log(
      `Lesson ${entry.id.slice(0, SHORT_ID_LENGTH)} was found wrong: sharpen it with a supersede or retract it ` +
        'with a tombstone through /seed remember.',
    );
  }

  printStructuralCheck(root);
  printConfigWarnings(root);
}

// The gate hides a passing step's output, so validate's warning reaches a session only here.
function printConfigWarnings(root) {
  try {
    for (const warning of unknownDocsKeyWarnings(readConsumerConfigFile(root))) {
      console.log(`${CONSUMER_CONFIG_PATH}: warning: ${warning}`);
    }
  } catch {
    // The gate has already reported an unreadable config by name.
  }
}

// Reads nothing while memory is inactive, so showings recorded before it was turned off never
// reach a trailer. Memory never stops a close: anything unreadable means no lessons.
function closeLessons(root, ticket, issueText) {
  const none = { trailer: [], missing: [], wrong: [] };
  try {
    const entries = readLessons(root);
    if (entries === null) return none;
    return planCloseLessons({
      entries,
      shownIds: shownForTicket(readRecall(root), ticket),
      issueText,
    });
  } catch {
    return none;
  }
}

// Warns, never refuses: the close has already committed, and the Batch review is where an
// unresolved structural warning blocks (ADR 0016).
function printStructuralCheck(root) {
  try {
    process.stdout.write(runSeedCommand('check-structure', [], root));
  } catch (error) {
    console.error(`${error.stdout ?? ''}${error.stderr ?? ''}`.trim());
    console.error('warning: the structural check could not run — run npm run seed:check-structure');
  }
}

main();
