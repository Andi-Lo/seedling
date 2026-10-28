/* eslint-disable */
import { repoRoot } from '../tracker/git.mjs';
import { writeClaudeRules } from './rules.mjs';

const root = repoRoot(process.cwd()) ?? process.cwd();
console.log(`Wrote ${writeClaudeRules(root)}`);
