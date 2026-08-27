// Stop gate: distinguishes "this session broke the tree" from "someone else is mid-edit in it".
// A live foreign claim is a `.seed/.sessions.json` entry under a different session id that names
// a ticket and has no `closedAt` yet. See .claude/hooks/run-quality-gate.mjs.
export function findLiveForeignClaim(store, sessionId) {
  const entry = Object.entries(store.sessions ?? {}).find(
    ([id, record]) => id !== sessionId && record.ticket && !record.closedAt,
  );
  return entry ? entry[1].ticket : null;
}
