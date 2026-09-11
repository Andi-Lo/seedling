// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// Stop gate: turn one failing step's own captured output into a blocking hook decision. Pure
// formatting function — see .claude/hooks/run-quality-gate.mjs for the runner that executes each
// step in .claude/hooks/lib/quality-gate-steps.mjs and calls this only for the one that failed.
// timedOut/timeoutMs come from quality-gate-executor.mjs's ETIMEDOUT branch (see its comment for
// why a killed step's own output can't be told apart from a real failure without this flag).
export function buildGateFailureDecision(stepName, output, { timedOut = false, timeoutMs } = {}) {
  if (timedOut) {
    return {
      decision: 'block',
      reason:
        `Quality gate step "${stepName}" was killed after exceeding its own ${timeoutMs}ms ` +
        'timeout -- this is a timeout, not a failing assertion; try running it directly to check ' +
        `whether it's a real hang or just a slow run:\n${output}`,
    };
  }
  return {
    decision: 'block',
    reason: `Quality gate step "${stepName}" failed - fix before finishing:\n${output}`,
  };
}

// Stop gate: a failing step whose blame lands on another session's live claim (see
// .claude/hooks/lib/foreign-claim.mjs) is reported once, briefly, and does not block.
export function buildForeignClaimWarning(stepName, foreignTicket) {
  return {
    systemMessage:
      `Quality gate step "${stepName}" failed, but not blocking: ticket ${foreignTicket} ` +
      'has a live claim on this tree from another session.',
  };
}
