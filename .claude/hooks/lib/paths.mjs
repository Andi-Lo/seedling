// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// tool_input.file_path arrives with backslashes on Windows; patterns here match forward slashes.
export function normalizeSlashes(filePath) {
  return filePath.replace(/\\/g, '/');
}

// Duplicated from `.claude/skills/seed/scripts/tracker/tracker.mjs`, not imported: `.claude/hooks/` and `.seed/`
// ship as independently copyable bundles (ADR 0002), so importing across them would break a
// hooks-only install. `scripts/lib/ticket-path-parity.test.mjs` catches drift between the two copies.
const TICKET_FILE_PATTERN = /(^|\/)\.seed\/issues\/[^/]+\/issues\/[^/]+\.md$/;

export function isTicketFilePath(filePath) {
  return TICKET_FILE_PATTERN.test(normalizeSlashes(filePath));
}
