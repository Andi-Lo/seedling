// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Duplicated from `.claude/skills/seed/scripts/tracker/session/session.mjs`'s readSessionStore/resolveSessionId
// rather than imported: `.claude/hooks/` and `.seed/` ship as independently copyable bundles
// (see .claude/hooks/lib/paths.mjs), so importing across them would break a hooks-only install.
// scripts/lib/session-store-parity.test.mjs catches drift between the two copies.
import { readFileSync } from 'node:fs';

export function readSessionStore(filePath) {
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8'));
    return parsed?.sessions ? parsed : { sessions: {} };
  } catch {
    return { sessions: {} };
  }
}

export function resolveSessionId(env) {
  return env.CLAUDE_CODE_SESSION_ID || env.CLAUDE_SESSION_ID || 'local';
}
