/* eslint-disable */
// PreToolUse Write: block creating a new ticket file directly instead of going through
// `seed.mjs new-issue`. Pure decision function; `hooks/registry.mjs` registers it. `fileExists` is injected so the "file already exists" exemption
// (editing an existing ticket is fine) can be tested without touching real disk state.
import { isTicketFilePath } from '../../../tracker/tracker.mjs';

export function planTicketCreationGuard(filePath, fileExists) {
  if (!filePath) return { deny: false };
  if (!isTicketFilePath(filePath)) return { deny: false };
  if (fileExists(filePath)) return { deny: false };

  return {
    deny: true,
    reason: `New ticket files must be created via seed.mjs new-issue, not Write directly: ${filePath}`,
  };
}
