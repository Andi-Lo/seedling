// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse Write|Edit: block edits to .env-shaped files. Pure decision function — see
// .claude/hooks/env-block.mjs for the stdin/stdout CLI wrapper.
import { normalizeSlashes } from './paths.mjs';

export function planEnvBlock(filePath) {
  if (!filePath) return { deny: false };
  if (!/(^|\/)\.env($|\.)/.test(normalizeSlashes(filePath))) return { deny: false };

  return { deny: true, reason: `Editing env files is blocked: ${filePath}` };
}
