/* eslint-disable */
// Cross-invocation stash for PreToolUse `additionalContext` (lesson recall, new-issue context) so
// PostToolUse can append it to `overwriteResult`. Each tool call gets its own hashed file inside
// Antigravity's per-conversation scratch directory (or `.seed/.local/`), so concurrent tool-call
// hooks never contend on one file or touch the repository tree when scratch is available.
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { ensureSelfIgnoringDir, LOCAL_STATE_DIR } from '../tracker/local-state.mjs';

const STASH_DIR_NAME = 'seed-hook-context';
const MAX_AGE_MS = 10 * 60 * 1000;

function stashDir({ artifactDirectoryPath, root }) {
  if (artifactDirectoryPath)
    return { dir: path.join(artifactDirectoryPath, 'scratch', STASH_DIR_NAME), localRoot: null };
  if (root)
    return { dir: path.join(root, LOCAL_STATE_DIR, `google-${STASH_DIR_NAME}`), localRoot: root };
  return null;
}

function entryFile(dir, toolCallId) {
  const hash = createHash('sha256').update(String(toolCallId)).digest('hex').slice(0, 24);
  return path.join(dir, `${hash}.json`);
}

function pruneExpired(dir, now) {
  const cutoff = now - MAX_AGE_MS;
  let files;
  try {
    files = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of files) {
    if (!name.endsWith('.json')) continue;
    const file = path.join(dir, name);
    try {
      const parsed = JSON.parse(readFileSync(file, 'utf8'));
      if ((parsed?.at ?? 0) < cutoff) rmSync(file, { force: true });
    } catch {
      rmSync(file, { force: true });
    }
  }
}

export function stashContext(location, toolCallId, text, now = Date.now()) {
  if (!toolCallId || !text) return;
  const target = stashDir(location);
  if (!target) return;
  try {
    if (target.localRoot) ensureSelfIgnoringDir(path.join(target.localRoot, LOCAL_STATE_DIR));
    mkdirSync(target.dir, { recursive: true });
    const file = entryFile(target.dir, toolCallId);
    const temp = `${file}.${process.pid}.tmp`;
    writeFileSync(temp, `${JSON.stringify({ text, at: now })}\n`);
    renameSync(temp, file);
    pruneExpired(target.dir, now);
  } catch {
    // Best effort: an unwritable scratch path never fails a tool call.
  }
}

export function popContext(location, toolCallId, now = Date.now()) {
  if (!toolCallId) return undefined;
  const target = stashDir(location);
  if (!target) return undefined;
  const file = entryFile(target.dir, toolCallId);
  try {
    const parsed = JSON.parse(readFileSync(file, 'utf8'));
    rmSync(file, { force: true });
    if ((parsed?.at ?? 0) < now - MAX_AGE_MS) return undefined;
    return typeof parsed?.text === 'string' ? parsed.text : undefined;
  } catch {
    return undefined;
  }
}
