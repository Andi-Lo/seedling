/* eslint-disable */
import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ENTRY = fileURLToPath(new URL('../seed.mjs', import.meta.url));
const TIMEOUTS = { SessionStart: 600, Stop: 300 };

/** Runs the dispatcher with the session environment; a failed or unreadable hook contributes nothing. */
export function runHook(eventName, payload, env) {
  return new Promise((resolve) => {
    const child = execFile(
      process.execPath,
      [ENTRY, 'hook', eventName],
      {
        cwd: payload.cwd,
        env: { ...env, SEED_SESSION_ID: payload.session_id },
        timeout: (TIMEOUTS[eventName] ?? 60) * 1000,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      },
      (error, stdout) => {
        if (error) return resolve({});
        try {
          const output = JSON.parse(stdout);
          resolve(output && typeof output === 'object' && !Array.isArray(output) ? output : {});
        } catch {
          resolve({});
        }
      },
    );
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(payload));
  });
}
