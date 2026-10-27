/* eslint-disable */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const LOCAL_STATE_DIR = path.join('.seed', '.local');

// The directory ignores itself, so a consumer's own .gitignore never needs an entry for it.
export function ensureSelfIgnoringDir(dir) {
  mkdirSync(dir, { recursive: true });
  const ignoreFile = path.join(dir, '.gitignore');
  if (!existsSync(ignoreFile)) writeFileSync(ignoreFile, '*\n');
}

export function localStatePath(root, name) {
  const dir = path.join(root, LOCAL_STATE_DIR);
  ensureSelfIgnoringDir(dir);
  return path.join(dir, name);
}
