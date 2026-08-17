// Stop gate: turn captured failure output from a project's lint/test command chain into a
// blocking hook decision. Pure formatting function — see .claude/hooks/report-gate-failure.mjs
// for the stdin/stdout CLI wrapper any project's Stop command chain can pipe failure text into.
export function buildGateFailureDecision(reason) {
  return {
    decision: 'block',
    reason: `Quality gate failed (lint/tests) - fix before finishing:\n${reason}`,
  };
}
