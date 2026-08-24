#!/usr/bin/env node
// Opens work on a ticket: claims it, binds it to this session, and prints where in the pipeline
// the session now is. Half of the ritual described in docs/agents/issue-tracker.md — the closing
// half is seed-close.mjs.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { isResolvedStatus, setFrontmatterStatus } from './lib/seed-tracker.mjs';
import { resolveTicket } from './lib/seed-ticket.mjs';
import {
  SESSION_STORE_PATH,
  bindSession,
  formatPipeline,
  pruneSessions,
  readSessionStore,
  resolveSessionId,
  writeSessionStore,
} from './lib/seed-session.mjs';
import { repoRoot } from './lib/seed-git.mjs';

const USAGE = 'Usage: node .seed/scripts/seed-start.mjs <ticket-path>';

function fail(message) {
  console.error(message);
  process.exitCode = 1;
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

  if (previousStatus !== 'claimed') {
    writeFileSync(absolute, setFrontmatterStatus(content, 'claimed'));
    try {
      execFileSync('node', [path.join(import.meta.dirname, 'seed-index.mjs')], {
        cwd: root,
        stdio: 'ignore',
      });
    } catch {
      console.error('warning: could not regenerate .seed/issues/INDEX.md — run npm run seed:index');
    }
  }

  const now = new Date().toISOString();
  const sessionId = resolveSessionId(process.env);
  const storePath = path.join(root, SESSION_STORE_PATH);
  writeSessionStore(
    storePath,
    pruneSessions(bindSession(readSessionStore(storePath), { sessionId, ticket, now }), now),
  );

  console.log(`Claimed ${parts.feature} #${parts.number} - ${title}`);
  console.log(`  ticket:   ${ticket}`);
  console.log(`  status:   ${previousStatus} -> claimed`);
  console.log(`  session:  ${sessionId}`);
  console.log(`  pipeline: ${formatPipeline('implement')}`);
  console.log('');
  console.log('When the work is done, close it with:');
  console.log(`  npm run seed:close -- ${ticket}`);
  console.log(
    'Add --note-file <path> only for a Closure note — information that did not exist when the ' +
      'implementation was written (see CONTEXT.md).',
  );
}

main();
