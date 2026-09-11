// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// PreToolUse Write: block creating a new ticket file directly instead of going through
// seed-new-issue.mjs. Pure decision function — see .claude/hooks/ticket-creation-guard.mjs for
// the stdin/stdout CLI wrapper. `fileExists` is injected so the "file already exists" exemption
// (editing an existing ticket is fine) can be tested without touching real disk state.
import { isTicketFilePath } from './paths.mjs';

export function planTicketCreationGuard(filePath, fileExists) {
  if (!filePath) return { deny: false };
  if (!isTicketFilePath(filePath)) return { deny: false };
  if (fileExists(filePath)) return { deny: false };

  return {
    deny: true,
    reason: `New ticket files must be created via .seed/scripts/seed-new-issue.mjs, not Write directly: ${filePath}`,
  };
}
