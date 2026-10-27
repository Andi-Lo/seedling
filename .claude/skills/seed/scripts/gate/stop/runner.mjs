/* eslint-disable */
// Stop gate: run steps in order via an injected executor, stopping at the first failure. Pure
// orchestration — the executor is the only side-effecting part, so tests can fake it. The real
// executor, in steps/executor.mjs, shells out via execSync.
export function runGateSteps(steps, executeStep) {
  for (const step of steps) {
    const result = executeStep(step);
    if (!result.ok) return { ...result, stepName: step.name };
  }
  return { ok: true };
}
