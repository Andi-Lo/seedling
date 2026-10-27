// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
import { isResolvedStatus } from './seed-tracker.mjs';

// Claim-time refusal: seed:start binds a new claim only from a worktree carved out for the batch,
// never from the repository's main worktree — see .seed/agents/docs/WORKFLOW.md's Phase 3 for why, and
// ticket-closure/05 for the incident that motivated it. `SEED_ALLOW_MAIN_WORKTREE=1` is the one
// documented opt-out, for a repo or situation that doesn't use worktree-per-batch.
export const ALLOW_MAIN_WORKTREE_ENV = 'SEED_ALLOW_MAIN_WORKTREE';

export function mainWorktreeRefusal({ isMainWorktree, env }) {
  if (!isMainWorktree || env[ALLOW_MAIN_WORKTREE_ENV]) return null;
  return (
    "seed:start refuses to bind a claim from the repository's main worktree — implementation " +
    'work belongs in a worktree carved out for the batch (.seed/agents/docs/WORKFLOW.md, Phase 3). Enter one ' +
    '(EnterWorktree inside Claude Code, or `git worktree add <path> -b <branch>` anywhere else) ' +
    `and re-run seed:start from there. Set ${ALLOW_MAIN_WORKTREE_ENV}=1 to bypass this for a repo ` +
    'or situation that does not use worktree-per-batch.'
  );
}

// One claim at a time per session (ADR 0012): binding a second ticket over an open one would drop
// the first ticket's binding and its claim-time baseline, which seed:close needs to scope staging.
// Re-claiming the bound ticket itself stays a re-bind.
export function openClaimRefusal({ store, sessionId, ticket, statusOf }) {
  const boundTicket = store.sessions?.[sessionId]?.ticket;
  if (!boundTicket || boundTicket === ticket) return null;

  const boundStatus = statusOf(boundTicket);
  if (boundStatus === null || isResolvedStatus(boundStatus)) return null;

  return (
    `seed:start refuses to claim ${ticket} — this session's claim on ${boundTicket} is still ` +
    `open (Status: ${boundStatus}). Close it first with \`npm run seed:close -- ${boundTicket}\` ` +
    '(any terminal --status), then claim the next ticket.'
  );
}
