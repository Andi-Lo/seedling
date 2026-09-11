// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to CLAUDE.md.
// The one repair session-start.mjs and subagent-start.mjs perform rather than advise on: an
// `npm install` in a worktree that resolves against the wrong inherited node_modules (see
// planSessionStart in session-start.mjs for the decision). Kept out of session-start.mjs so that
// module stays a pure decision function, the same split quality-gate-executor.mjs makes for the
// Stop gate.
import {
  closeSync,
  mkdirSync,
  openSync,
  readFileSync,
  statSync,
  unlinkSync,
  writeSync,
} from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

const INSTALL_LOCK = path.join('node_modules', '.seed-install.lock');
const STALE_LOCK_MS = 30 * 60 * 1000;
const NPM_OUTPUT_LIMIT = 64 * 1024 * 1024;

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

// A lock whose owner has exited (a killed session mid-install) must not disable the install for
// that worktree forever. The pid inside is the tiebreaker; a lock whose pid hasn't been written
// yet is taken as live until it is old enough that no install could still be running.
function isStaleLock(lockPath) {
  let content;
  let mtimeMs;
  try {
    content = readFileSync(lockPath, 'utf8');
    mtimeMs = statSync(lockPath).mtimeMs;
  } catch {
    return true;
  }
  const pid = Number(content.trim());
  if (Number.isInteger(pid) && pid > 0) return !isProcessAlive(pid);
  return Date.now() - mtimeMs > STALE_LOCK_MS;
}

function takeInstallLock(cwd) {
  const lockPath = path.join(cwd, INSTALL_LOCK);
  mkdirSync(path.dirname(lockPath), { recursive: true });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const fd = openSync(lockPath, 'wx');
      writeSync(fd, String(process.pid));
      closeSync(fd);
      return () => {
        try {
          unlinkSync(lockPath);
        } catch {
          // Already gone — nothing to release.
        }
      };
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (!isStaleLock(lockPath)) return null;
      try {
        unlinkSync(lockPath);
      } catch {
        // Another spawn reclaimed it first; the retry will find out.
      }
    }
  }
  return null;
}

function firstNpmErrorLine(stderr) {
  const lines = String(stderr ?? '')
    .split(/\r?\n/)
    .filter((line) => /^npm (error|ERR!)/.test(line) && !/complete log of this run/.test(line));
  return lines[0] ?? null;
}

// execSync runs the command through a shell, which is what lets `npm` resolve to its `.cmd` shim
// on Windows (Node can't spawn one directly). The command is the fixed string `npm install` with
// the worktree passed as `cwd`, never a value derived from tool input, so ADR 0002's objection to
// shelling out from a hook doesn't apply — the same reasoning scripts/lib/setup.mjs's runSteps
// records. stdout is discarded and stderr's buffer is generous because npm's output on a large
// or verbose install would otherwise overflow execSync's default 1 MB and kill the install
// partway, leaving a half-written tree.
function runNpmInstall(cwd) {
  execSync('npm install', {
    cwd,
    encoding: 'utf8',
    stdio: ['ignore', 'ignore', 'pipe'],
    maxBuffer: NPM_OUTPUT_LIMIT,
  });
}

// Runs `npm install` in `cwd` (a worktree), serialised behind an exclusive per-worktree lock:
// /orchestrate spawns subagents concurrently, and SubagentStart firing for each would otherwise
// start several installs against the same node_modules at once. `run(cwd)` is the installer,
// injectable for tests. Returns { ok: true }, { ok: false, reason: 'lock-held' } when another
// process holds the lock (returned at once — a spawn never waits behind another spawn's install),
// or { ok: false, reason: 'failed', detail } where `detail` is npm's first error line or the
// underlying error message. Never throws.
export function installDependencies({ cwd, run = runNpmInstall }) {
  let release;
  try {
    release = takeInstallLock(cwd);
  } catch (error) {
    return { ok: false, reason: 'failed', detail: error.message };
  }
  if (!release) return { ok: false, reason: 'lock-held' };
  try {
    run(cwd);
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      reason: 'failed',
      detail: firstNpmErrorLine(error.stderr) ?? error.message,
    };
  } finally {
    release();
  }
}
