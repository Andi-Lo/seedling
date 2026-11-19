// Writes a candidates file holding one consumer lesson:
// `node one-candidate.mjs <seedling checkout> <consumer checkout> <id8> <out file>`.
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [seedling, consumer, id8, out] = process.argv.slice(2);
const lib = (relative) => pathToFileURL(path.join(seedling, relative)).href;
const { collectCandidates } = await import(lib('scripts/lib/collect-candidates.mjs'));
const { formatCandidates } = await import(lib('.claude/skills/seed/scripts/memory/candidates.mjs'));

const { candidates, reports } = collectCandidates([consumer]);
console.log(reports);
const picked = candidates.filter((record) => record.id === id8);
if (picked.length !== 1) throw new Error(`expected one record ${id8}, found ${picked.length}`);
writeFileSync(out, `${formatCandidates(picked)}\n`);
console.log(JSON.stringify(picked[0]).slice(0, 400));
