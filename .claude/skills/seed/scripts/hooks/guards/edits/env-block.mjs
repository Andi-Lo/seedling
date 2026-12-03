/* eslint-disable */
// PreToolUse Write|Edit: block edits to .env-shaped files. Pure decision function — see
// `hooks/registry.mjs` for where it runs.
import { normalizeSlashes } from '../../../tracker/tracker.mjs';

export function planEnvBlock(filePath) {
  if (!filePath) return { deny: false };
  if (!/(^|\/)\.env($|\.)/.test(normalizeSlashes(filePath))) return { deny: false };

  return { deny: true, reason: `Editing env files is blocked: ${filePath}` };
}
