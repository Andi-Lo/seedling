---
Title: test:scripts default concurrency overwhelms constrained sandboxes, causing spurious 30s test timeouts
Status: done
Blocked by: none
---

## What to build

Found while verifying [02-vendored-format-hook-misses-prettierignore-matches-under-symlinked-tmp-paths-on-macos.md](./02-vendored-format-hook-misses-prettierignore-matches-under-symlinked-tmp-paths-on-macos.md):
the Stop hook's `test:scripts` gate step failed with `scripts/lib/consumer-test-suite.test.mjs`
and (once) `.seed/scripts/lib/seed-ritual.test.mjs` both reporting `test timed out after 30000ms`,
in a session that made no change to either file. Reproduced identically with ticket 02's own fix
reverted, confirming it predates that ticket and is unrelated to it.

Root cause: `package.json`'s `test:scripts` script (`node --test --test-timeout=30000 ...`) lets
node choose its own test-file concurrency, which is derived from `os.availableParallelism()`. In
this sandbox `os.cpus().length` reports 12, but `time npm run test:scripts` shows only ~160% CPU
actually available (~1.6 real cores) — the sandbox's cgroup CPU quota is far below what Node
thinks it has. With 55 test files scheduled at up to ~11-way concurrency against ~1.6 real cores,
`consumer-test-suite.test.mjs`'s slow subtest (a real `spawnSync` of a nested `node --test` run,
~21s in isolation) gets starved past the fixed 30s `--test-timeout` under contention it wouldn't
see running alone.

Confirmed via `node --test --test-concurrency=<n> ...` with the same file globs and
`--test-timeout=30000`:

- `--test-concurrency=1` (fully serial): 696/697 passed, 0 failed, ~82s wall time — but that
  exceeds the Stop gate's 75s per-step budget (`DEFAULT_STEP_TIMEOUT_MS` in
  `.claude/hooks/lib/quality-gate-executor.mjs`).
- `--test-concurrency=2`: 696/697 passed, 0 failed, ~42s wall time (run twice, consistent) —
  matches the quality-gate-executor.mjs comment's "~41s healthy" figure for this same step, so it
  fits the existing budget with the same margin the budget was already sized for.

Separately, when the timeout does fire on `consumer-test-suite.test.mjs`, its `finally { rmSync(packageDir, ...) }`
cleanup (scripts/lib/consumer-test-suite.test.mjs:98-99) never runs — the timeout appears to kill
the test's execution context rather than raising a catchable exception — leaking a
`consumer-suite-test-<random>/` directory (a full copy of this repo's `scripts/`, `.claude/hooks/`,
`.seed/scripts/`, `.seed/ui/`, `skills/` trees) into the repo root, deliberately placed there (see
that test's own comment) so Node's module resolution walks up into an already-installed
`node_modules`. Being untracked and in the repo root, it can be swept into an unrelated commit by
any later `git add`/`git commit -a` in the same session (this happened via
`.seed/scripts/seed-close.mjs` while closing ticket 02, requiring two follow-up cleanup commits).

Fix: pin `test:scripts` to `--test-concurrency=2` in `package.json`, matching the sandbox's actual
usable parallelism rather than trusting `os.availableParallelism()`'s over-report, and stays within
the gate's existing timing budget. As defense-in-depth against a future leak (a slower box could
still time out even at concurrency 2), add `consumer-suite-test-*` to `.gitignore` so a leaked
directory can never again be silently swept into a commit.

Root-causing _why_ the timeout bypasses the test's own `finally` cleanup (rather than just
mitigating the trigger) is a deeper dive into node's test-runner internals and is out of scope
here — the concurrency fix removes the realistic trigger in this environment; the `.gitignore`
entry is the safety net if it fires anyway.

## Acceptance criteria

- [x] `npm run test:scripts` passes (0 failed) when run twice in a row in this sandbox
- [x] `.gitignore` excludes `consumer-suite-test-*` so a future leaked directory from this test
      cannot be committed by a later `git add -A`/`git commit -a`
