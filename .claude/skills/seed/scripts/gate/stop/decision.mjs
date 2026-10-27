/* eslint-disable */
// Stop gate: combines a gate run's result with foreign-claim detection into the final hook
// decision. Pure — `hooks/registry.mjs` gathers the
// session id and store this needs.
import { findLiveForeignClaim } from '../../tracker/session/session.mjs';
import { buildForeignClaimWarning, buildGateFailureDecision } from './failure-report.mjs';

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
