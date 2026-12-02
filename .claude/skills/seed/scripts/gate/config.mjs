/* eslint-disable */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const CONSUMER_CONFIG_PATH = path.join('.seed', 'config.json');

export const DEFAULT_CONFIG = {
  gate: { steps: [] },
  commentRatio: { minRunLines: 6, ratio: 3, exemptFiles: [] },
  setup: { steps: [] },
  guards: { bashFileWrite: true, commitChain: true },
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

export function readConsumerConfigFile(root) {
  const file = path.join(root, CONSUMER_CONFIG_PATH);
  if (!existsSync(file)) return {};
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`${CONSUMER_CONFIG_PATH} is not valid JSON: ${error.message}`, {
      cause: error,
    });
  }
}

export function readConsumerConfig(root) {
  return mergeConsumerConfig(readConsumerConfigFile(root));
}

// Agents resolve these per docs/architecture-document.md; no script reads them, so a misspelt
// key would otherwise be ignored without a word.
const DOCS_KEYS = ['architecture', 'adr'];

export function unknownDocsKeyWarnings(fileConfig) {
  if (typeof fileConfig !== 'object' || !fileConfig || !('docs' in fileConfig)) return [];
  const { docs } = fileConfig;
  const known = DOCS_KEYS.map((key) => `docs.${key}`).join(' and ');
  if (!docs || typeof docs !== 'object' || Array.isArray(docs)) {
    return [`docs must be an object; Seedling reads ${known}.`];
  }
  return Object.keys(docs)
    .filter((key) => !DOCS_KEYS.includes(key))
    .map((key) => `docs.${key} is not a key Seedling reads; it reads ${known}.`);
}
