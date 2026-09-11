// Seedling's, overwritten on every apply -- local edits are lost. Project changes go to .claude/hooks/lib/quality-gate-steps.mjs.
import { execSync, execFileSync } from 'node:child_process';

// $CLAUDE_PROJECT_DIR is the env var Claude Code sets for every hook invocation (ADR 0002) — the
// only anchor immune to the session's own shell cwd having drifted (e.g. an agent's `cd
// packages/web`) before Stop fires. Falling back to process.cwd() only covers the documented
// manual-invocation case (`node .claude/hooks/run-quality-gate.mjs` from a plain terminal, no hook
// env set).
export function resolveGateCwd(env = process.env) {
  return env.CLAUDE_PROJECT_DIR ?? process.cwd();
}

// The Stop hook's own outer `timeout` in .claude/settings.json is 180s. test:scripts, the
// longest GATE_STEPS entry, measured 73.1-90.2s for a healthy run at 722 tests with
// --test-concurrency=2 across four runs on two machines (harness-hardening/46's own investigation
// plus a second session's repro) -- --test-concurrency=2 is a fixed config pin, not an
// environment property (see fixes/03 for why it's pinned rather than left to Node's own CPU-count
// guess), but a fixed low concurrency doesn't scale with a healthier machine's real parallelism,
// so it's *that interaction* -- not test count growing -- that dominates the range: the same
// suite with concurrency uncapped runs in ~50s regardless of machine. This cap leaves ~60s of
// margin over the worst measured run, wide enough that killStrayTree's own cleanup -- reliable on
// any platform -- fires well before the outer kill, which is not reliable on Windows (leaves hook
// processes alive 30-60+ minutes despite a declared timeout: anthropics/claude-code#77078). The
// outer 180s budgets this cap plus ~30s for the other four GATE_STEPS combined (lint is the only
// one with a measurable cost, 6-10s; the rest are near-instant).
export const DEFAULT_STEP_TIMEOUT_MS = 150_000;

// Stop gate: the real executor — shells out to run one GATE_STEPS command, pinned to `cwd` so it
// can't inherit wherever the calling process's own cwd happens to be. See
// .claude/hooks/run-quality-gate.mjs for the CLI wrapper that wires this to resolveGateCwd().
export function makeExecuteStep(cwd, { timeoutMs = DEFAULT_STEP_TIMEOUT_MS } = {}) {
  return function executeStep(step) {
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
      return { ok: true };
    } catch (error) {
      const output = `${error.stdout ?? ''}${error.stderr ?? ''}`;
      // execSync's own timeout kills only the shell it spawned directly — a grandchild the step's
      // command forked (e.g. npm -> node --test -> one subprocess per test file) survives that
      // kill and is left running. error.pid is the killed shell's pid; killStrayTree reaps
      // whatever it left behind. A normal command failure (exit code != 0) has no ETIMEDOUT code
      // and is unaffected. Flagging timedOut here is what lets report-gate-failure.mjs tell this
      // apart from a real failure -- the step's own output is often just an `npm run` preamble at
      // this point (quiet-test-reporter.mjs prints nothing until its final summary line), which
      // otherwise reads exactly like a hang with no diagnostic detail.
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
