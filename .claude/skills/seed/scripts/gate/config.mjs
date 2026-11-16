/* eslint-disable */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const CONSUMER_CONFIG_PATH = path.join('.seed', 'config.json');

export const DEFAULT_CONFIG = {
  gate: { steps: [] },
  commentRatio: { minRunLines: 6, ratio: 3, exemptFiles: [] },
  setup: { steps: [] },
  guards: { bashFileWrite: true },
  // `bundleSource` is set only in seedling, where the Seed bundle is the project's own code.
  improve: { land: false, bundleSource: false },
  structure: {
    defaultLimit: 7,
    folderLimits: {},
    exempt: [
      {
        glob: '.seed/issues/**',
        reason: "Tracker data, not code: a feature's tickets accumulate in one folder by design.",
      },
      {
        glob: '.claude/skills/seed/**',
        reason: 'The Seed bundle is replaced wholesale by sync; its folders are not the project’s.',
      },
    ],
  },
};

// Each section merges one level deep, so a file that sets only `gate.steps` keeps every other
// default, including the ones a later release adds.
export function mergeConsumerConfig(fileConfig = {}) {
  return Object.fromEntries(
    Object.entries(DEFAULT_CONFIG).map(([section, defaults]) => [
      section,
      { ...defaults, ...(fileConfig[section] ?? {}) },
    ]),
  );
}

export function readConsumerConfig(root) {
  const file = path.join(root, CONSUMER_CONFIG_PATH);
  if (!existsSync(file)) return mergeConsumerConfig();
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${CONSUMER_CONFIG_PATH} is not valid JSON: ${error.message}`, {
      cause: error,
    });
  }
  return mergeConsumerConfig(parsed);
}
