/* eslint-disable */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { dispatch } from '../hooks/dispatch.mjs';
import { handOffToWorktree, resolveHookCheckout } from '../hooks/trust.mjs';
import { repoRoot } from '../tracker/git.mjs';
import { popContext, stashContext } from './context-store.mjs';
import {
  GOOGLE_HOOK_EVENTS,
  buildDispatcherPayload,
  interpretPostToolUse,
  interpretPreToolUse,
  interpretSessionStart,
  interpretStop,
  payloadCwd,
  shouldSkipPostToolDispatch,
  shouldSkipStopGate,
} from './translate.mjs';

// The bundle path stays one literal, so `seedling sync` rewrites it in the `.agents/` copy.
const BUNDLE_ENTRY = path.join('.claude/skills/seed', 'scripts', 'seed.mjs');

function readPayload() {
  try {
    const parsed = JSON.parse(readFileSync(0, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function defaultResponse(eventName) {
  return eventName === 'Stop' ? { decision: 'allow' } : {};
}

async function handleEvent(eventName, payload, checkout) {
  if (eventName === 'SessionStart') {
    const translated = buildDispatcherPayload(eventName, payload);
    return interpretSessionStart(await dispatch(translated.hook_event_name, translated));
  }
  if (eventName === 'PreToolUse') {
    const translated = buildDispatcherPayload(eventName, payload);
    const { response, context } = interpretPreToolUse(
      await dispatch(eventName, translated),
      payload,
    );
    if (context) {
      stashContext(
        { artifactDirectoryPath: payload.artifactDirectoryPath, root: checkout },
        payload.toolCall?.id,
        context,
      );
    }
    return response;
  }
  if (eventName === 'PostToolUse') {
    const location = { artifactDirectoryPath: payload.artifactDirectoryPath, root: checkout };
    const pendingContext = popContext(location, payload.toolCall?.id);
    const output = shouldSkipPostToolDispatch(payload)
      ? {}
      : await dispatch(eventName, buildDispatcherPayload(eventName, payload));
    return interpretPostToolUse(output, {
      result: typeof payload.result === 'string' ? payload.result : '',
      pendingContext,
    });
  }
  if (shouldSkipStopGate(payload)) return { decision: 'allow' };
  const output = await dispatch(eventName, buildDispatcherPayload(eventName, payload));
  const { response, cappedNotice } = interpretStop(output, payload);
  if (cappedNotice) process.stderr.write(`${cappedNotice}\n`);
  return response;
}

const [eventName] = process.argv.slice(2);
if (!GOOGLE_HOOK_EVENTS.includes(eventName)) {
  console.error(`usage: seed.mjs google-hook <${GOOGLE_HOOK_EVENTS.join('|')}>`);
  process.exitCode = 2;
} else {
  const payload = readPayload();
  const incomingCwd = payloadCwd(payload);
  const runningEntry = path.resolve(import.meta.dirname, '..', 'seed.mjs');
  const bundleRoot = path.resolve(import.meta.dirname, '..', '..', '..', '..', '..');
  const { loaderCheckout, checkout } = resolveHookCheckout({
    moduleDir: import.meta.dirname,
    incomingCwd,
    fallbackCheckout: bundleRoot,
  });

  if (
    !handOffToWorktree({
      checkout,
      bundleEntry: BUNDLE_ENTRY,
      runningEntry,
      command: 'google-hook',
      eventName,
      payload,
      defaultOutput: `${JSON.stringify(defaultResponse(eventName))}\n`,
    })
  ) {
    const shouldClampCwd =
      !incomingCwd || (checkout === loaderCheckout && repoRoot(incomingCwd) !== checkout);
    const trustedPayload = shouldClampCwd
      ? { ...payload, cwd: checkout, workspacePaths: [checkout] }
      : payload;
    try {
      const response = await handleEvent(eventName, trustedPayload, checkout);
      process.stdout.write(`${JSON.stringify(response)}\n`);
    } catch (error) {
      process.stderr.write(`seed google-hook "${eventName}" failed: ${error.message}\n`);
      process.stdout.write(`${JSON.stringify(defaultResponse(eventName))}\n`);
    }
  }
}
