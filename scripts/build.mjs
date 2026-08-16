import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDist } from './lib/dist-build.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const plan = buildDist({ sourceDir: repoRoot, outDir: path.join(repoRoot, 'dist') });
const copied = plan.filter((op) => op.type === 'copy').length;
const stubbed = plan.filter((op) => op.type === 'stub').length;
const merged = plan.filter((op) => op.type === 'merge').length;
console.log(`Built dist/: ${copied} copied, ${stubbed} stubbed, ${merged} merged.`);
