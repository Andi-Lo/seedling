// Stop gate: turn one failing step's own captured output into a blocking hook decision. Pure
// formatting function — see .claude/hooks/run-quality-gate.mjs for the runner that executes each
// step in .claude/hooks/lib/quality-gate-steps.mjs and calls this only for the one that failed.
export function buildGateFailureDecision(stepName, output) {
  return {
    decision: 'block',
    reason: `Quality gate step "${stepName}" failed - fix before finishing:\n${output}`,
  };
}
