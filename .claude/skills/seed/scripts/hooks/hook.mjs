/* eslint-disable */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../tracker/git.mjs';
import { HOOK_EVENTS, dispatch } from './dispatch.mjs';
import { handOffToWorktree, resolveHookCheckout } from './trust.mjs';

// The bundle path stays one literal, so `seedling sync` can rewrite it in another host's copy.
const BUNDLE_ENTRY = path.join('.claude/skills/seed', 'scripts', 'seed.mjs');

function readPayload() {
  try {
    return JSON.parse(readFileSync(0, 'utf8')) ?? {};
  } catch {
    return {};
  }
}

const [eventName] = process.argv.slice(2);
if (!HOOK_EVENTS.includes(eventName)) {
  console.error(`usage: seed.mjs hook <${HOOK_EVENTS.join('|')}>`);
  process.exitCode = 2;
} else {
  const payload = readPayload();
  const runningEntry = path.resolve(import.meta.dirname, '..', 'seed.mjs');
  const { loaderCheckout, checkout } = resolveHookCheckout({
    moduleDir: import.meta.dirname,
    projectDir: process.env.CLAUDE_PROJECT_DIR,
    incomingCwd: payload.cwd,
  });

  if (
    !handOffToWorktree({
      checkout,
      bundleEntry: BUNDLE_ENTRY,
      runningEntry,
      command: 'hook',
      eventName,
      payload,
    })
  ) {
    const trustedPayload =
      checkout === loaderCheckout && payload.cwd && repoRoot(payload.cwd) !== checkout
        ? { ...payload, cwd: checkout }
        : payload;
    process.stdout.write(`${JSON.stringify(await dispatch(eventName, trustedPayload))}\n`);
  }
}
