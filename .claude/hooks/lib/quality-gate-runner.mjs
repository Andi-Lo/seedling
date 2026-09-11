// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .claude/hooks/lib/quality-gate-steps.mjs.
// Stop gate: run steps in order via an injected executor, stopping at the first failure. Pure
// orchestration — the executor is the only side-effecting part, so tests can fake it. See
// .claude/hooks/run-quality-gate.mjs for the CLI wrapper whose executor actually shells out via
// execSync.
export function runGateSteps(steps, executeStep) {
  for (const step of steps) {
    const result = executeStep(step);
    if (!result.ok) return { ok: false, stepName: step.name, output: result.output };
  }
  return { ok: true };
}
