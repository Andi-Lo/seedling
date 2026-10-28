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

export function runGate(root, { executeStep = makeExecuteStep(root) } = {}) {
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
  return runGateSteps(gateSteps(config), executeStep);
}
