---
Title: test:scripts is silent about pass/fail state - dot reporter output is ambiguous and wastes tokens on hundreds of passing dots
Status: done
Blocked by: none
---

## What to build

`test:scripts` (`package.json`) runs `node --test --test-reporter=dot ...`. The `dot`
reporter prints one character per test — hundreds of them across this repo's ~435 tests —
with pass/fail distinguished only by character (`.` vs `X`) in a stream that gets
truncated by a terminal/tool output cap long before reaching the end. An agent (or human)
reading a truncated capture sees a wall of identical-looking dots and cannot tell whether
the run finished or whether a failure is buried past the cutoff — confirmed directly in
this session's own transcript, where a truncated `npm run test:scripts` capture had to be
re-run redirected to a file just to find out it had actually passed.

Replace `dot` with a small custom reporter (Node's test runner supports one via
`--test-reporter=<path>`, a module exporting a default async generator over the event
stream — see `node:test` reporter docs) that:

- Prints nothing for a passing test (`test:pass`) — the dots exist only to consume tokens
  once a suite is a few hundred tests deep.
- Prints one block per failing test (`test:fail`), with the relative file path, test name,
  and error message/diff — this is the only content worth spending tokens on.
- Always prints exactly one final summary line, unconditionally, whether the run passed
  or failed — e.g. `PASS  435/435 tests passed` / `FAIL  434/435 tests passed, 1 failed`
  — so a reader (agent or human) never has to infer completion from the absence of
  failure output. This is the line that removes the ambiguity: even a truncated capture
  that still shows the last line answers the pass/fail question unambiguously, and a
  capture that's missing it is visibly incomplete rather than silently misread as green.

Investigated event shapes directly (Node 24, this repo's runner) before choosing this
design:

- `test:fail` fires exactly once per genuinely failing leaf test — it does **not** also
  fire for the implicit per-file wrapper test that aggregates subtest failures (that one
  only emits `test:complete` with `details.error.failureType: 'subtestsFailed'`, no
  separate `test:fail`), so listening to `test:fail` alone needs no dedup logic.
- `test:summary` fires once per file (`data.file` set) **and once more at the very end of
  the whole run** with `data.file` absent, carrying the aggregate
  `counts: { tests, passed, failed, skipped, cancelled, todo }` across every file in the
  run. The final summary line comes from that last, file-less event — not from summing
  per-file events by hand.

Ships to consumers too: `test:scripts` is in `dist-manifest.mjs`'s `consumerScripts`, so
the new reporter file and its own test must be added to the `copy` tier (same pattern
`scripts/lib/setup.mjs`/`setup.test.mjs` already follow) or a consumer's first
`npm run test:scripts` hits `ERR_MODULE_NOT_FOUND` on the reporter path — exactly the
failure mode `scripts/lib/manifest-coverage.test.mjs`'s comments already warn about for
this class of mistake.

Out of scope: reporting `test:stdout`/`test:stderr`/`test:diagnostic` output, coverage
reporting (`--experimental-test-coverage` isn't in use here), and nested-suite name-path
reconstruction (this repo's test files use flat top-level `test()` calls, not nested
`describe`/`test` trees, so a failing leaf's own `name` is enough context together with
its file path).

## Acceptance criteria

- [x] `scripts/lib/quiet-test-reporter.mjs` exists, exporting a default async generator
      reporter per the design above, with its own `scripts/lib/quiet-test-reporter.test.mjs`
      exercising it against synthetic passing/failing `node:test` fixture files and
      asserting: no output for a passing test, one block per failing test naming the test,
      and exactly one final summary line whose pass/fail wording matches the counts
- [x] `package.json`'s `test:scripts` script uses
      `--test-reporter=./scripts/lib/quiet-test-reporter.mjs` in place of `dot`
- [x] `scripts/lib/quiet-test-reporter.mjs` and `scripts/lib/quiet-test-reporter.test.mjs`
      are added to `dist-manifest.mjs`'s `copy` tier
- [x] Running `npm run test:scripts` against this repo's real suite (521 tests, all
      passing) prints only the final summary line, nothing per passing test
- [x] Running it against a suite with an injected failing test prints that failure's block
      plus a final summary line whose counts and wording reflect the failure
- [x] `npm run build`, `npm run format`, `npm run lint`, and `npm run test:scripts` itself
      stay green

## Comments

The `What to build` section named the programmatic `run()` API from `node:test` as the
test strategy for the reporter itself. That turned out unusable: every test file in this
suite already runs as its own `node --test` child, and `node:test`'s `run()` refuses to
execute files recursively from inside a file `node --test` is already running (`node:test
run() is being called recursively within a test file. skipping running files.`) — it
silently no-ops instead of erroring, which read as the reporter doing nothing until traced.

`quiet-test-reporter.test.mjs` spawns a real `node --test --test-reporter=<url> <fixture>`
child process per case and reads its stdout instead — which also exercises the reporter
through the exact CLI wiring `test:scripts` uses, not just the exported function in
isolation. Doing that surfaced a second, unrelated gotcha: each test file's own process
already carries `NODE_TEST_CONTEXT=child-v8` in its environment, and that inherits into a
spawned grandchild by default, making the grandchild's `--test` run report over the
internal parent/child protocol instead of stdout (empty output, not an error). The fixture
runner strips that variable from the child's env before spawning.

Verifying the failure path (criterion 5) also surfaced a real, narrow bug in an existing
safety-net test — `dist-build.test.mjs`'s "a real build never ships a script whose target
file is missing from dist/". It tokenized each shipped `package.json` script command on
whitespace and checked any `.mjs`-suffixed token's existence in `dist/`, without stripping
a `--flag=value` prefix first, so `--test-reporter=./scripts/lib/quiet-test-reporter.mjs`
failed as a literal, nonexistent path. Caused by this ticket's own change — that token
shape didn't exist before it — so fixed in the same commit rather than filed separately:
the token extraction now reads a `--flag=path.mjs` token's value instead of the whole
token.
