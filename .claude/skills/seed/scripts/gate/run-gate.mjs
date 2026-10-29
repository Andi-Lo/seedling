/* eslint-disable */
import path from 'node:path';
import { readConsumerConfig } from './config.mjs';
import { makeExecuteStep } from './steps/executor.mjs';
import { runGateSteps } from './stop/runner.mjs';

const SEED_ENTRY = path.join(import.meta.dirname, '..', 'seed.mjs');

export function builtInSteps() {
  return [
    { name: 'issue frontmatter', command: `node "${SEED_ENTRY}" validate` },
    { name: 'memory log', command: `node "${SEED_ENTRY}" validate-memory` },
    { name: 'bundle contract', command: `node "${SEED_ENTRY}" check-bundle` },
  ];
}

export function gateSteps(config) {
  return [...builtInSteps(), ...config.gate.steps];
}

const MOMENTS = ['stop', 'close'];

// A step names the moments it runs at in `on`; one without it runs at both. A caller that names no
// moment gets every step.
function runsAt(step, moment) {
  return moment === undefined || step.on === undefined || step.on.includes(moment);
}

function momentsError(step) {
  const { on } = step ?? {};
  if (on === undefined) return null;
  if (Array.isArray(on) && on.length > 0 && on.every((moment) => MOMENTS.includes(moment))) {
    return null;
  }
  return `gate step "${step?.name}" in .seed/config.json has an "on" that is not a non-empty list of ${MOMENTS.join(' and ')}`;
}

export function runGate(root, { moment, executeStep = makeExecuteStep(root) } = {}) {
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
    gateSteps(config).filter((step) => runsAt(step, moment)),
    executeStep,
  );
}
