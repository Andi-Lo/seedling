/* eslint-disable */
import path from 'node:path';
import { checkBundle } from './contract.mjs';

const bundleDir = path.resolve(import.meta.dirname, '..', '..', '..');
const problems = checkBundle(bundleDir);
if (problems.length > 0) {
  for (const problem of problems) console.error(`bundle contract: ${problem}`);
  process.exitCode = 1;
} else {
  console.log('bundle contract: the router, references, and links agree');
}
