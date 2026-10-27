/* eslint-disable */
import { readFileSync } from 'node:fs';
import { HOOK_EVENTS, dispatch } from './dispatch.mjs';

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
  process.stdout.write(`${JSON.stringify(await dispatch(eventName, readPayload()))}\n`);
}
