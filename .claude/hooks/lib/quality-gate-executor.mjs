// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .claude/hooks/lib/quality-gate-steps.mjs.
import { execSync, execFileSync } from 'node:child_process';
import {
  computeTreeSignature,
  readCachedSignature,
  writeCachedSignature,
} from './gate-step-cache.mjs';

// The checkout root containing the Stop payload's cwd wins: a desktop-app worktree session can get
// $CLAUDE_PROJECT_DIR pointing at the main checkout, and taking the git root rather than the raw
// cwd absorbs an agent's `cd packages/web`. $CLAUDE_PROJECT_DIR covers a cwd outside any checkout;
// process.cwd() covers a manual run from a plain terminal with no hook env.
export function resolveGateCwd(env = process.env, sessionCwd) {
  const sessionCheckout = sessionCwd && checkoutRootOf(sessionCwd);
  return sessionCheckout || env.CLAUDE_PROJECT_DIR || process.cwd();
}

function checkoutRootOf(dir) {
  try {
    return execFileSync('git', ['rev-parse', '--show-toplevel'], {
      cwd: dir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return null;
  }
}

// test:scripts measures 73-90s healthy (fixes/03). Must leave room to fire before the Stop
// hook's own 180s outer `timeout` in .claude/settings.json, since that outer kill isn't reliable
// on Windows (anthropics/claude-code#77078).
export const DEFAULT_STEP_TIMEOUT_MS = 150_000;

// Stop gate: the real executor — shells out to run one GATE_STEPS command, pinned to `cwd` so it
// can't inherit wherever the calling process's own cwd happens to be. See
// .claude/hooks/run-quality-gate.mjs for the CLI wrapper that wires this to resolveGateCwd().
export function makeExecuteStep(cwd, { timeoutMs = DEFAULT_STEP_TIMEOUT_MS } = {}) {
  return function executeStep(step) {
    const signature = step.skipIfUnchanged ? computeTreeSignature(cwd) : null;
    if (signature && signature === readCachedSignature(cwd, step.name)) {
      return { ok: true, skipped: true };
    }
    try {
      execSync(step.command, {
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        cwd,
        timeout: timeoutMs,
        killSignal: 'SIGKILL',
        // POSIX only (see killStrayTree): makes the shell execSync spawns the leader of its own
        // process group, so descendants it forks stay in that group and can be reaped as a whole
        // via `process.kill(-pid, ...)` even after the shell itself is gone.
        detached: process.platform !== 'win32',
      });
      if (signature) writeCachedSignature(cwd, step.name, signature);
      return { ok: true };
    } catch (error) {
      const output = `${error.stdout ?? ''}${error.stderr ?? ''}`;
      // execSync's timeout kills only the spawned shell -- a grandchild the command forked (e.g.
      // npm -> node --test -> one subprocess per file) survives and keeps running; error.pid is
      // the killed shell's pid, so killStrayTree walks from there to reap the rest. timedOut lets
      // report-gate-failure.mjs report a timeout instead of a bare failure -- the captured output
      // alone can't tell the two apart.
      if (error.code === 'ETIMEDOUT' && error.pid) {
        killStrayTree(error.pid);
        return { ok: false, timedOut: true, timeoutMs, output };
      }
      return { ok: false, output };
    }
  };
}

function killStrayTree(pid) {
  try {
    if (process.platform === 'win32') {
      killWindowsTree(pid);
    } else {
      process.kill(-pid, 'SIGKILL');
    }
  } catch {
    // Best-effort cleanup: the step is already being reported as a failure either way, and a
    // group/tree that's already fully gone (or was never non-empty) throws here too.
  }
}

// `taskkill /PID <pid> /T /F` looks like the obvious tool here, but it doesn't work: by the time
// this runs, execSync's own timeout has already killed `pid` (that's *why* we're here), and
// taskkill refuses outright on a pid that's already gone ("ERROR: The process ... not found"),
// killing none of its descendants either — confirmed live against this exact scenario. Windows
// still records each surviving descendant's parent pid even after that parent has exited, so
// walking the tree ourselves via WMI and killing each pid individually reaches what taskkill's
// own /T can't. execFileSync (no shell) avoids quoting a nested PowerShell script through cmd.exe.
function killWindowsTree(pid) {
  const script = `
    function Stop-Tree($ppid) {
      Get-CimInstance Win32_Process -Filter "ParentProcessId=$ppid" | ForEach-Object { Stop-Tree $_.ProcessId }
      Stop-Process -Id $ppid -Force -ErrorAction SilentlyContinue
    }
    Stop-Tree ${pid}
  `;
  execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], {
    stdio: 'ignore',
  });
}
