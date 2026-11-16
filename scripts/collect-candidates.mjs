#!/usr/bin/env node
// `npm run collect-candidates` -- prints the ranked improvement candidates of seedling's main
// checkout and every checkout in consumers.json, in the format of `seed.mjs lessons --candidates`,
// so the output redirects into a candidates file for `/seed improve`. One line per checkout goes
// to stderr. Writes nothing.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readConsumerList } from './lib/bump-consumers.mjs';
import { collectCandidates, formatReport } from './lib/collect-candidates.mjs';
import { git } from './lib/reap.mjs';
import { formatCandidates } from '../.claude/skills/seed/scripts/memory/candidates.mjs';

function main() {
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const { paths, hint } = readConsumerList(repoRoot);
  if (hint) {
    console.error(hint);
    process.exitCode = 1;
    return;
  }
  // Seedling's own log comes first, so a pitfall recorded here and in a consumer is one group.
  const commonDir = git(['rev-parse', '--path-format=absolute', '--git-common-dir'], repoRoot);
  const { candidates, reports } = collectCandidates([path.dirname(commonDir.trim()), ...paths]);
  for (const report of reports) console.error(formatReport(report));
  const text = formatCandidates(candidates);
  if (text) console.log(text);
}

main();
