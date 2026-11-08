#!/usr/bin/env node
/* eslint-disable */
// `seed.mjs lesson [<id8>]`: the Lesson catalog, or one lesson in full. The text path to memory
// on a Host whose hooks never delivered the catalog.
import { buildDigest, findLesson } from './digest.mjs';
import { formatCatalog, formatLesson } from './catalog.mjs';
import { readActiveLog, readMemoryState } from './state.mjs';
import { repoRoot } from '../tracker/git.mjs';

const USAGE = 'Usage: seed.mjs lesson [<id8>]';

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

  if (args.length === 0) {
    console.log(formatCatalog(buildDigest(log, { feature: null })) ?? 'memory: no lessons yet.');
    return;
  }

  const found = findLesson(log, args[0]);
  if (found.status === 'live') {
    console.log(formatLesson(found.entry));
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
