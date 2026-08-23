#!/usr/bin/env node
// Stop hook: run each step in .claude/hooks/lib/quality-gate-steps.mjs in order. On the first
// failure, block the turn with only that step's own captured output — not the output of any
// step that already passed. See docs/agents/quality-gate-hooks.md.
import { execSync } from 'node:child_process';
import { GATE_STEPS } from './lib/quality-gate-steps.mjs';
import { runGateSteps } from './lib/quality-gate-runner.mjs';
import { buildGateFailureDecision } from './lib/report-gate-failure.mjs';

function executeStep(step) {
  try {
    execSync(step.command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    return { ok: true };
  } catch (error) {
    return { ok: false, output: `${error.stdout ?? ''}${error.stderr ?? ''}` };
  }
}

function main() {
  const result = runGateSteps(GATE_STEPS, executeStep);
  if (result.ok) {
    process.stdout.write('{}\n');
    return;
  }
  process.stdout.write(
    JSON.stringify(buildGateFailureDecision(result.stepName, result.output)) + '\n',
  );
}

main();
