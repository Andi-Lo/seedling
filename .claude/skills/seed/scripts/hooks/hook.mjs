/* eslint-disable */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { repoRoot } from '../tracker/git.mjs';
import { HOOK_EVENTS, dispatch } from './dispatch.mjs';
import { hookCheckout } from './trust.mjs';

// The bundle path stays one literal, so `seedling sync` can rewrite it in another host's copy.
const BUNDLE_ENTRY = path.join('.claude/skills/seed', 'scripts', 'seed.mjs');
const HANDED_OFF = 'SEED_HOOK_HANDED_OFF';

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
  const projectDir = process.env.CLAUDE_PROJECT_DIR;
  const loaderCheckout =
    (projectDir && (repoRoot(projectDir) ?? projectDir)) ??
    repoRoot(import.meta.dirname) ??
    process.cwd();
  const runningEntry = path.resolve(import.meta.dirname, '..', 'seed.mjs');
  const checkout = process.env[HANDED_OFF]
    ? repoRoot(import.meta.dirname)
    : hookCheckout(payload.cwd, loaderCheckout);
  const handOffEntry = path.join(checkout, BUNDLE_ENTRY);

  if (!process.env[HANDED_OFF] && handOffEntry !== runningEntry && existsSync(handOffEntry)) {
    const result = spawnSync(process.execPath, [handOffEntry, 'hook', eventName], {
      input: JSON.stringify(payload),
      encoding: 'utf8',
      env: { ...process.env, [HANDED_OFF]: '1' },
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    process.stdout.write(result.stdout ?? '');
    process.exitCode = result.status ?? 1;
  } else {
    const trustedPayload =
      checkout === loaderCheckout && payload.cwd && repoRoot(payload.cwd) !== checkout
        ? { ...payload, cwd: checkout }
        : payload;
    process.stdout.write(`${JSON.stringify(await dispatch(eventName, trustedPayload))}\n`);
  }
}
