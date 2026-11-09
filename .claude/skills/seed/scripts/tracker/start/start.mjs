#!/usr/bin/env node
/* eslint-disable */
// Opens work on a ticket: claims it, binds it to this session, and prints where in the pipeline
// the session now is. Half of the ritual described in .claude/skills/seed/docs/issue-tracker.md — the closing
// half is seed-close.mjs.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { isResolvedStatus, setFrontmatterStatus } from '../tracker.mjs';
import { resolveTicket, ticketStatusReader } from '../ticket.mjs';
import {
  SESSION_STORE_PATH,
  bindSession,
  formatPipeline,
  pruneSessions,
  readSessionStore,
  resolveSessionId,
  writeSessionStore,
} from '../session/session.mjs';
import { dirtyPaths, isMainWorktree, repoRoot } from '../git.mjs';
import { mainWorktreeRefusal, openClaimRefusal } from './claim-refusals.mjs';
import { readLessons } from '../../memory/state.mjs';
import { lessonCount } from '../../memory/recall/catalog.mjs';
import { claimShown, readRecall, writeRecall } from '../../memory/recall/recall.mjs';

const USAGE = 'Usage: seed.mjs start <ticket-path>';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
}

// One line, never the lessons themselves: the session-start hook hands the agent the catalog, and
// an agent piping this output through `tail` would cut any lesson printed here.
function printMemoryLine(root) {
  const count = (readLessons(root) ?? []).length;
  if (count === 0) return;
  console.log(
    `  memory:   ${lessonCount(count)}; \`seed.mjs lesson\` lists them, \`seed.mjs lesson <id8>\` prints one in full`,
  );
}

// Memory never stops a claim: with memory inactive, or the record unwritable, nothing changes.
function claimLessonsShown(root, sessionId, ticket) {
  try {
    if (readLessons(root) === null) return;
    const store = readRecall(root);
    const next = claimShown(store, sessionId, ticket);
    if (next !== store) writeRecall(root, next);
  } catch {
    console.error('warning: could not bind the lessons shown before this claim to it');
  }
}

function main() {
  const [ticketArg, ...rest] = process.argv.slice(2);
  if (!ticketArg || rest.length > 0) return fail(USAGE);

  const root = repoRoot(process.cwd()) ?? process.cwd();
  const resolved = resolveTicket(root, ticketArg);
  if (resolved.error) return fail(resolved.error);
  const { absolute, ticket, parts, content, title, status: previousStatus } = resolved;

  if (isResolvedStatus(previousStatus)) {
    return fail(
      `${ticket}: Status is already "${previousStatus}" — this ticket is closed. Reopen it by ` +
        'setting a non-terminal Status by hand if that is really what you want.',
    );
  }

  const worktreeRefusal = mainWorktreeRefusal({
    isMainWorktree: isMainWorktree(root),
    env: process.env,
  });
  if (worktreeRefusal) return fail(worktreeRefusal);

  const sessionId = resolveSessionId(process.env);
  const storePath = path.join(root, SESSION_STORE_PATH);
  const claimRefusal = openClaimRefusal({
    store: readSessionStore(storePath),
    sessionId,
    ticket,
    statusOf: ticketStatusReader(root),
  });
  if (claimRefusal) return fail(claimRefusal);

  // The claim-time baseline: what was already dirty before this claim touches anything. Captured
  // here, after every refusal and before the first write, so a refused claim never has one.
  const baseline = dirtyPaths(root);

  if (previousStatus !== 'claimed') {
    writeFileSync(absolute, setFrontmatterStatus(content, 'claimed'));
    try {
      execFileSync('node', [path.join(import.meta.dirname, '..', '..', 'seed.mjs'), 'index'], {
        cwd: root,
        stdio: 'ignore',
      });
    } catch {
      console.error('warning: could not regenerate .seed/.local/INDEX.md — run seed.mjs index');
    }
  }

  const now = new Date().toISOString();
  writeSessionStore(
    storePath,
    pruneSessions(
      bindSession(readSessionStore(storePath), { sessionId, ticket, now, baseline }),
      now,
    ),
  );
  claimLessonsShown(root, sessionId, ticket);

  console.log(`Claimed ${parts.feature} #${parts.number} - ${title}`);
  console.log(`  ticket:   ${ticket}`);
  console.log(`  status:   ${previousStatus} -> claimed`);
  console.log(`  session:  ${sessionId}`);
  console.log(`  pipeline: ${formatPipeline('implement')}`);
  printMemoryLine(root);
  console.log('');
  console.log('When the work is done, close it with:');
  console.log(`  npm run seed:close -- ${ticket}`);
  console.log(
    'Add --note-file <path> only for a Closure note — information that did not exist when the ' +
      'implementation was written (see CONTEXT.md).',
  );
}

main();
