import { execSync } from 'node:child_process';

// $CLAUDE_PROJECT_DIR is the env var Claude Code sets for every hook invocation (ADR 0002) — the
// only anchor immune to the session's own shell cwd having drifted (e.g. an agent's `cd
// packages/web`) before Stop fires. Falling back to process.cwd() only covers the documented
// manual-invocation case (`node .claude/hooks/run-quality-gate.mjs` from a plain terminal, no hook
// env set).
export function resolveGateCwd(env = process.env) {
  return env.CLAUDE_PROJECT_DIR ?? process.cwd();
}

// Stop gate: the real executor — shells out to run one GATE_STEPS command, pinned to `cwd` so it
// can't inherit wherever the calling process's own cwd happens to be. See
// .claude/hooks/run-quality-gate.mjs for the CLI wrapper that wires this to resolveGateCwd().
export function makeExecuteStep(cwd) {
  return function executeStep(step) {
    try {
      execSync(step.command, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], cwd });
      return { ok: true };
    } catch (error) {
      return { ok: false, output: `${error.stdout ?? ''}${error.stderr ?? ''}` };
    }
  };
}
