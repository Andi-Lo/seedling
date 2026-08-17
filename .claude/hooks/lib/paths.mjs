// Shared by every .claude/hooks/lib/*.mjs decision function that path-matches a `tool_input`
// file path: `tool_input.file_path` arrives with backslash separators on Windows, so every
// pattern below normalizes first.
export function normalizeSlashes(filePath) {
  return filePath.replace(/\\/g, '/');
}

const TICKET_FILE_PATTERN = /(^|\/)\.seed\/issues\/[^/]+\/issues\/[^/]+\.md$/;

export function isTicketFilePath(filePath) {
  return TICKET_FILE_PATTERN.test(normalizeSlashes(filePath));
}
