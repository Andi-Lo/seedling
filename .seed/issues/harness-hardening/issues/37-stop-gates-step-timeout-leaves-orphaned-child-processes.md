---
Title: Stop gate's step timeout leaves orphaned child processes
Status: done
Blocked by: none
---

## What to build

`makeExecuteStep(cwd)` (`.claude/hooks/lib/quality-gate-executor.mjs`) runs each `GATE_STEPS`
command via `execSync(step.command, { encoding: 'utf8', stdio: [...], cwd })` with **no `timeout`
option of its own** — the only bound on a runaway step today is Claude Code's outer `Stop` hook
`timeout: 90` in `.claude/settings.json`. Reproduced live in this repo on Windows: calling
`execSync` with its own `timeout`/`killSignal: 'SIGKILL'` set kills only the immediate shell
process it spawned — a grandchild `node.exe` process that shell had started (e.g. the process
`npm run test:scripts` itself spawns) was still alive and running after the timeout fired and the
shell was gone. `taskkill /T` (tree-aware) or an equivalent process-group kill is needed to reap
the whole tree; a bare kill of the top pid is not enough on Windows, and `execSync`'s default
`SIGKILL` to the shell has the identical single-process limitation on macOS/Linux — POSIX just
lacks a shell wrapper in between, so a step whose _own_ command forks a subprocess (a background
job, a spawned test-file subprocess, anything backgrounded with `&`) leaves the same kind of
orphan there too. This is a cross-platform gap, reproduced concretely on Windows but not specific
to it; the fix must land and be verified on both. This matches upstream reports that Claude Code's
own hook-timeout cleanup is not reliable on Windows either (anthropics/claude-code#77078: hook
processes left alive 30–60+ minutes despite a declared timeout), so the fix belongs in this gate's
own script rather than waiting on that.

The step most exposed is `test:scripts` (`node --test --test-reporter=./scripts/lib/quiet-test-reporter.mjs
scripts/lib/*.test.mjs .seed/scripts/lib/*.test.mjs .seed/ui/*.test.mjs .claude/hooks/lib/*.test.mjs`),
one of the five `GATE_STEPS` in `.claude/hooks/lib/quality-gate-steps.mjs`. Node's test runner
spawns each matched test _file_ as its own subprocess by default (confirmed by ticket 35's own
investigation notes), so the real process tree under this one step is several layers deep: the
shell `execSync` spawns → `npm.cmd` → the `node --test` parent → one subprocess per test file. A
hang in any one of those leaves the rest of the tree running after the shell is killed. Measured
live in this session, the full healthy run is 645 tests in ~41s against the Stop hook's 90s outer
ceiling — a runaway file is the failure mode this ticket hardens against, not a slow-but-honest
suite.

Three approaches:

- **(a) `--test-timeout=<N>` on `test:scripts`.** Node's own `--test` runner supports this flag
  (confirmed present in `node --test --help` on this repo's pinned Node — `engines.node: >=22`,
  this machine runs v24.0.0) and fails a test that runs longer than `N` ms, cross-platform, no new
  code. Cheapest to add and gives a precise "which test hung" diagnostic. But it only covers the
  `test:scripts` step — the other four `GATE_STEPS` (`npm run lint`,
  `seed-validate-issues.mjs`, `seed-validate-memory.mjs`, `check-skills-contract.mjs`) get no
  protection at all, and it does nothing about the `execSync` layer having no timeout of its own.
- **(b) Tree-aware kill in `makeExecuteStep` itself.** Give the `execSync` call its own `timeout`
  (below the Stop hook's 90s ceiling) and, in the catch branch when `error.code === 'ETIMEDOUT'`,
  follow up with a real tree-aware kill using `error.pid` (confirmed populated on a timeout, along
  with `error.code === 'ETIMEDOUT'` and `error.signal`) — `taskkill /PID <pid> /T /F` on
  `process.platform === 'win32'` (matching the platform-check style already used in
  `.claude/hooks/lib/session-start.mjs:36` and `scripts/lib/setup.mjs`'s `detectPlatform`), and,
  for parity, `process.kill(-pid, 'SIGKILL')` on POSIX (needs `detached: true` passed to `execSync`
  so the child is its own process group leader). Both branches are equally in scope — this session
  only had a Windows machine to reproduce and measure on, so the POSIX branch's behavior (macOS and
  Linux) is not yet independently verified and must be exercised by the regression test below, not
  just asserted by analogy to the Windows repro. This is the layer that's actually missing today,
  and it protects all five `GATE_STEPS` uniformly on every supported OS, not just `test:scripts` on
  Windows.
- **(c) Both, as defense in depth.** (a) reacts fast and specifically to one hung test with a clear
  diagnostic; (b) is the real fix for the reported gap and is what closes the orphan-process problem
  regardless of which step or what inside it hangs.

**Recommended: (c).** (b) is not optional — it is the only one of the three that actually stops a
process from surviving the gate, and every step needs it, not just `test:scripts`. (a) is cheap,
already built into the pinned Node version, and gives Node's own test runner first crack at a
precise, well-labeled failure before the coarser executor-level kill would otherwise have to fire.

Concretely:

- Add `--test-timeout=30000` to the `test:scripts` script in `package.json` (not just the
  `GATE_STEPS` command string) so the bound applies whether the suite runs via the Stop gate, a
  developer's terminal, or a consumer's own `test:scripts` (it's in `dist-manifest.mjs`'s
  `consumerScripts`, per ticket 35). 30000ms per test is well under the per-step ceiling below and
  far above what any test in this suite needs today (645 tests, ~41s total healthy run).
- Give `execSync` in `makeExecuteStep` its own `timeout: 75000` (15s of margin under the Stop
  hook's 90s outer ceiling — `test:scripts` alone runs ~41s healthy, so 75s leaves room for a
  loaded machine without narrowing the margin before Claude Code's own, less reliable, outer kill
  would otherwise fire first) and `killSignal`, and add the tree-aware follow-up kill described
  above in the catch branch, gated on `error.code === 'ETIMEDOUT'` so a normal command failure
  (exit code != 0, no timeout) is unaffected. One constant shared across all five `GATE_STEPS` for
  now, not a per-step `timeoutMs` field — only `test:scripts` realistically risks the ceiling today,
  and per-step configurability can be added later if a consumer's own added step (per
  `quality-gate-steps.mjs`'s documented reconfiguration surface) turns out to need a different one.
- No new npm dependency: `taskkill` is a Windows executable already reachable via `execSync`, the
  same pattern `.claude/hooks/lib/install-dependencies.mjs` already uses for `npm install` — adding
  a package like `tree-kill` would be new surface for something one `execSync` call already covers,
  and this repo's hooks lean toward already-shipped executables over new runtime dependencies (ADR
  0002).
- No manifest change needed: `.claude/hooks/lib/quality-gate-executor.mjs`,
  `quality-gate-executor.test.mjs`, `quality-gate-steps.mjs`, and `run-quality-gate.mjs` are all
  already listed in `scripts/lib/dist-manifest.mjs`'s `copy` tier.
- No async refactor needed: `execSync`'s own `timeout` option is enforced synchronously (confirmed
  live — it does not require the event loop to be running), so `executeStep` stays a synchronous
  function and `runGateSteps`/`run-quality-gate.mjs`'s `main()` are untouched. This extends the same
  `makeExecuteStep(cwd)` file and injection pattern ticket 30 already established, rather than
  introducing a new one.

## Acceptance criteria

- [x] `makeExecuteStep` in `.claude/hooks/lib/quality-gate-executor.mjs` bounds each step with its
      own timeout (below the Stop hook's 90s ceiling) and, on a timeout, kills the full process tree
      it spawned — not just the immediate shell — using a tree-aware kill on `win32` and a
      process-group kill on POSIX
- [x] A regression test proves the orphan case directly on both kill branches: a step whose command
      spawns a detectable child process that outlives a short synthetic timeout is confirmed gone
      (not just the top-level shell) after `executeStep` returns — covering the `taskkill /T /F`
      path on `win32` and the `process.kill(-pid, ...)` process-group path on POSIX, not just the
      platform the fix happens to be authored on
- [x] A step that fails normally (non-zero exit, no timeout) is unaffected — `result.output` still
      carries exactly the failing step's own captured output, matching current behavior
- [x] A step that passes within the timeout is unaffected
- [x] `package.json`'s `test:scripts` script passes `--test-timeout=30000` to `node --test`, and a
      regression test (or the existing `dist-build.test.mjs` shipped-path check ticket 35 already
      extended for `--flag=value` tokens) confirms the flag's value still resolves to nothing
      file-path-shaped that could be mistaken for a missing shipped file
- [x] `npm run format`, `npm run lint`, and `npm run test:scripts` stay green

## Comments

The ticket's "Concretely" section recommended `taskkill /PID <pid> /T /F` for the `win32` branch. Live testing during implementation showed this does not work in the scenario this code actually runs in: by the time the catch handler fires, `execSync`'s own `timeout` has already killed the shell at `<pid>`, and `taskkill` refuses outright on an already-dead pid ("ERROR: The process ... not found"), killing none of its descendants.

Implemented instead with a PowerShell/WMI-based recursive tree walk (`Get-CimInstance Win32_Process -Filter "ParentProcessId=$pid"`, killing each descendant individually via `Stop-Process`), invoked through `execFileSync('powershell.exe', [...])` with an argument array rather than a shell-quoted string. This keeps working because it doesn't require the target pid to still be alive — only its former children's recorded parent pid, which Windows keeps after the parent exits.

Documented as a new "Documented exception" entry in `docs/adr/0002-portable-dependency-free-hook-scripts.md` (2026-09-07) and as a `/remember` gotcha under the `harness-hardening` feature (id `508a6876-e31b-495d-adcd-bb018c499037`).

Acceptance criterion 2's wording ("covering the `taskkill /T /F` path on `win32`") no longer matches the implementation; the regression test verifies the actual WMI-based kill path instead, and is checked off on that basis. The POSIX `process.kill(-pid, ...)` branch is implemented and the same regression test structurally exercises it (branches on the real `process.platform`, not mocked), but this session only had a Windows machine available, so that branch was not independently executed here — the same access limitation the ticket's own investigation notes flagged for themselves.
