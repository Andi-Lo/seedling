/* eslint-disable */
// `seed.mjs gate`: run the gate at the Stop moment, print a failure's step name and whole output,
// and exit non-zero on a failure. It calls the same `runGate` the Stop hook does, so the two
// agree on which steps run.
import { runGate } from './run-gate.mjs';
import { resolveGateCwd } from './steps/executor.mjs';
import { buildGateFailureDecision } from './stop/failure-report.mjs';

const result = runGate(resolveGateCwd(process.env, process.cwd()), { moment: 'stop' });

if (result.ok) {
  console.log('gate passed: every check that runs at the end of a turn is green');
} else {
  const { reason } = buildGateFailureDecision(result.stepName, result.output, {
    timedOut: result.timedOut,
    timeoutMs: result.timeoutMs,
  });
  console.error(reason);
  process.exitCode = 1;
}
