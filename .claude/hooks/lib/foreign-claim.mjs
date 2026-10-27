// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Stop gate: distinguishes "this session broke the tree" from "someone else is mid-edit in it".
// A live foreign claim is a `.seed/.local/sessions.json` entry under a different session id that names
// a ticket and has no `closedAt` yet. See .claude/hooks/run-quality-gate.mjs.
//
// Duplicated into `.claude/skills/seed/scripts/tracker/session/session.mjs` rather than shared: `.claude/hooks/` and
// `.seed/` ship as independently copyable bundles (see `.claude/hooks/lib/paths.mjs`), so
// importing across them would break a hooks-only install. `scripts/lib/foreign-claim-parity.test.mjs`
// catches drift between the two copies.
export function findLiveForeignClaim(store, sessionId) {
  const entry = Object.entries(store.sessions ?? {}).find(
    ([id, record]) => id !== sessionId && record.ticket && !record.closedAt,
  );
  return entry ? entry[1].ticket : null;
}
