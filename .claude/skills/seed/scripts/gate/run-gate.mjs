/* eslint-disable */
import path from 'node:path';
import { readConsumerConfig } from './config.mjs';
import { makeExecuteStep } from './steps/executor.mjs';
import { runGateSteps } from './stop/runner.mjs';

const SEED_ENTRY = path.join(import.meta.dirname, '..', 'seed.mjs');

// Set to `1` by test fixtures whose scratch repository closes or stops dozens of times: the
// built-in checks spawn three processes each time and are not what those tests check.
export const SKIP_BUILT_IN_STEPS_ENV = 'SEED_SKIP_BUILT_IN_GATE_STEPS';

export function builtInSteps() {
  return [
    { name: 'issue frontmatter', command: `node "${SEED_ENTRY}" validate` },
    { name: 'memory log', command: `node "${SEED_ENTRY}" validate-memory` },
    { name: 'bundle contract', command: `node "${SEED_ENTRY}" check-bundle` },
  ];
}

export function gateSteps(config, env = process.env) {
  const builtIns = env[SKIP_BUILT_IN_STEPS_ENV] === '1' ? [] : builtInSteps();
  return [...builtIns, ...config.gate.steps];
}

const MOMENTS = ['stop', 'close'];

function runsAt(step, moment) {
  return moment === undefined || step.on === undefined || step.on.includes(moment);
}

function momentsError({ name, on }) {
  if (on === undefined) return null;
  if (Array.isArray(on) && on.length > 0 && on.every((moment) => MOMENTS.includes(moment))) {
    return null;
  }
  return `gate step "${name}" in .seed/config.json: "on" must be a non-empty list of "stop" and "close"`;
}

/**
 * Runs the built-in checks, then the consumer's gate steps from `.seed/config.json`, stopping at
 * the first failure.
 *
 * `moment` is `'stop'` or `'close'`. A step whose `on` list names other moments is skipped; a step
 * without `on`, and every built-in check, runs at both. Without a `moment`, every step runs. A
 * malformed `on` fails the gate as a `consumer config` error naming the step, at either moment.
 * `env` naming SKIP_BUILT_IN_STEPS_ENV leaves the built-in checks out.
 */
export function runGate(
  root,
  { moment, executeStep = makeExecuteStep(root), env = process.env } = {},
) {
  let config;
  try {
    config = readConsumerConfig(root);
  } catch (error) {
    return { ok: false, stepName: 'consumer config', output: error.message };
  }
  if (!Array.isArray(config.gate.steps)) {
    return {
      ok: false,
      stepName: 'consumer config',
      output: 'gate.steps in .seed/config.json is not a list',
    };
  }
  const invalid = config.gate.steps.map(momentsError).find(Boolean);
  if (invalid) return { ok: false, stepName: 'consumer config', output: invalid };
  return runGateSteps(
    gateSteps(config, env).filter((step) => runsAt(step, moment)),
    executeStep,
  );
}
