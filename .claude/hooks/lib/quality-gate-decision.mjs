// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .claude/hooks/lib/quality-gate-steps.mjs.
// Stop gate: combines a gate run's result with foreign-claim detection into the final hook
// decision. Pure — see .claude/hooks/run-quality-gate.mjs for the CLI wrapper that gathers the
// session id and store this needs.
import { findLiveForeignClaim } from './foreign-claim.mjs';
import { buildForeignClaimWarning, buildGateFailureDecision } from './report-gate-failure.mjs';

export function buildGateDecision({ result, sessionId, store }) {
  if (result.ok) return {};
  const foreignTicket = findLiveForeignClaim(store, sessionId);
  return foreignTicket
    ? buildForeignClaimWarning(result.stepName, foreignTicket)
    : buildGateFailureDecision(result.stepName, result.output, {
        timedOut: result.timedOut,
        timeoutMs: result.timeoutMs,
      });
}
