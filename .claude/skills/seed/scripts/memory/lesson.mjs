#!/usr/bin/env node
/* eslint-disable */
// `seed.mjs lesson [<id8>]`: the Lesson catalog, or one lesson in full. The text path to memory
// on a Host whose hooks never delivered the catalog.
import { buildDigest, findLesson } from './digest.mjs';
import { formatCatalog, formatLesson } from './recall/catalog.mjs';
import { readActiveLog, readMemoryState } from './state.mjs';
import path from 'node:path';
import { markStale } from './recall/paths.mjs';
import { prune, readRecall, recordShown, writeRecall } from './recall/recall.mjs';
import { repoRoot, trackedFiles } from '../tracker/git.mjs';
import {
  SESSION_STORE_PATH,
  boundTicket,
  readSessionStore,
  resolveSessionId,
} from '../tracker/session/session.mjs';

const USAGE = 'Usage: seed.mjs lesson [<id8>]';

// An opened lesson is a Shown lesson, so a Host without hooks still feeds the shown count.
function recordOpened(root, entry) {
  const session = resolveSessionId(process.env);
  const sessions = readSessionStore(path.join(root, SESSION_STORE_PATH));
  const now = new Date().toISOString();
  const store = prune(readRecall(root), now);
  const next = recordShown(store, [
    {
      id: entry.id,
      at: now,
      session,
      agent: null,
      ticket: boundTicket(sessions, session),
      via: 'lesson',
      toolUseId: null,
    },
  ]);
  if (next !== store) writeRecall(root, next);
}

function main() {
  const args = process.argv.slice(2);
  if (args.length > 1) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }
  const root = repoRoot(process.cwd()) ?? process.cwd();
  if (readMemoryState(root) === 'inactive') {
    console.log('memory: inactive — there are no lessons to show.');
    return;
  }
  const log = readActiveLog(root) ?? '';

  const listFiles = () => trackedFiles(root);
  if (args.length === 0) {
    const entries = markStale(buildDigest(log, { feature: null }), listFiles);
    console.log(formatCatalog(entries) ?? 'memory: no lessons yet.');
    return;
  }

  const found = findLesson(log, args[0]);
  if (found.status === 'live') {
    console.log(formatLesson(markStale([found.entry], listFiles)[0]));
    recordOpened(root, found.entry);
  } else if (found.status === 'retracted') {
    const reason = found.reason ? `: ${found.reason}` : '.';
    console.log(`Lesson ${found.id.slice(0, 8)} was retracted${reason}`);
  } else if (found.status === 'ambiguous') {
    console.error(`${args[0]} names more than one lesson: ${found.ids.join(', ')}`);
    process.exitCode = 1;
  } else {
    console.error(`No lesson has an id starting with ${args[0]}.`);
    process.exitCode = 1;
  }
}

main();
