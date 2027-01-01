#!/usr/bin/env node
/* eslint-disable */

import path from 'node:path';
import { pathToFileURL } from 'node:url';

const COMMANDS = {
  start: 'tracker/start/start.mjs',
  close: 'tracker/close/close.mjs',
  'new-issue': 'tracker/authoring/new-issue.mjs',
  draft: 'tracker/authoring/draft.mjs',
  validate: 'tracker/validate/validate.mjs',
  index: 'tracker/index/index.mjs',
  ui: 'ui/server.mjs',
  remember: 'memory/log/remember.mjs',
  'memory-state': 'memory/memory-state.mjs',
  'validate-memory': 'memory/log/validate-memory.mjs',
  lessons: 'memory/lessons.mjs',
  lesson: 'memory/lesson.mjs',
  'check-ticket': 'tracker/validate/check-ticket.mjs',
  hook: 'hooks/hook.mjs',
  'google-hook': 'google/hook.mjs',
  'check-structure': 'gate/structure/check-structure.mjs',
  'check-bundle': 'gate/contract/check-bundle.mjs',
  gate: 'gate/gate-command.mjs',
  rules: 'instructions/write-rules.mjs',
};

const USAGE = `usage: seed.mjs <command> [args]\ncommands: ${Object.keys(COMMANDS).join(', ')}`;

const [command, ...args] = process.argv.slice(2);
const modulePath = COMMANDS[command] && path.join(import.meta.dirname, COMMANDS[command]);

if (!modulePath) {
  console.error(command ? `unknown command: ${command}\n${USAGE}` : USAGE);
  process.exitCode = 2;
} else {
  process.argv = [process.argv[0], modulePath, ...args];
  await import(pathToFileURL(modulePath).href);
}
