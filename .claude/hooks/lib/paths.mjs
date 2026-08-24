// Shared by every .claude/hooks/lib/*.mjs decision function that path-matches a `tool_input`
// file path: `tool_input.file_path` arrives with backslash separators on Windows, so every
// pattern below normalizes first.
export function normalizeSlashes(filePath) {
  return filePath.replace(/\\/g, '/');
}

// Deliberately a second copy of the pattern in `.seed/scripts/lib/seed-tracker.mjs`, not an import
// of it. `.claude/hooks/` and `.seed/` are separately copyable bundles — `docs/agents/
// issue-tracker.md` describes `.seed/` as a drop-in directory you copy into another repo, and
// `scripts/lib/dist-manifest.mjs` ships them as independent path lists — so importing across the
// boundary would break `.claude/hooks/` in any repo that takes the hooks without the tracker, and
// contradicts ADR 0002's dependency-free hook scripts. Keep the two in sync by hand; drift between
// them fails `scripts/lib/ticket-path-parity.test.mjs` (maintainer-side, so neither shipped bundle
// gains a dependency on the other just to be checked).
const TICKET_FILE_PATTERN = /(^|\/)\.seed\/issues\/[^/]+\/issues\/[^/]+\.md$/;

export function isTicketFilePath(filePath) {
  return TICKET_FILE_PATTERN.test(normalizeSlashes(filePath));
}
