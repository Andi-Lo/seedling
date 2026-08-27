#!/usr/bin/env node
// Stop hook: run each step in .claude/hooks/lib/quality-gate-steps.mjs in order. On the first
// failure, block the turn with only that step's own captured output — not the output of any
// step that already passed — unless another session holds a live claim on the tree (see
// .claude/hooks/lib/quality-gate-decision.mjs), in which case the failure is reported as a
// warning instead. See docs/agents/quality-gate-hooks.md.
import { execSync } from 'node:child_process';
import path from 'node:path';
import { GATE_STEPS } from './lib/quality-gate-steps.mjs';
import { runGateSteps } from './lib/quality-gate-runner.mjs';
import { buildGateDecision } from './lib/quality-gate-decision.mjs';
import { readSessionStore, resolveSessionId } from './lib/session-store.mjs';
import { readStdin } from './lib/read-stdin.mjs';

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

  let payload = {};
  try {
    payload = JSON.parse(readStdin()) ?? {};
  } catch {
    // A malformed payload still leaves the env-var fallback below, so the session id resolves to
    // 'local' at worst — which finds no foreign claim and blocks, the same safe default as before
    // this feature existed, rather than guessing at a claim that isn't there.
  }
  const root = payload.cwd ?? process.cwd();
  const sessionId = payload.session_id ?? resolveSessionId(process.env);
  const store = readSessionStore(path.join(root, '.seed', '.sessions.json'));

  process.stdout.write(JSON.stringify(buildGateDecision({ result, sessionId, store })) + '\n');
}

main();
