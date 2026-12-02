---
Title: A gate command runs the gate in one call, and the docs say when the gate runs
Status: done
Blocked by: none
---

## What to build

`implement.md` says "The gate runs on every commit". It does not: the gate runs when `seed.mjs close` runs and when the Stop hook fires at a turn's end, and nothing else. A commit an agent makes by hand between those two, such as a Batch-review fix, a `/seed fix` commit after close or an amend, lands whatever lint, type or memory-log error the tree holds. In the consumer project easy-crit this cost a follow-up cleanup commit each time, and its lesson "run lint and typecheck before a direct commit" was rewritten five times as each version met a new way to skip the check (a commit chained after lint, a `tail`-trimmed lint, a chained typecheck). Seedling's own log carries the sibling lesson about a test chained to a commit.

Fix the false sentence and give an agent one command to run instead of a project's individual lint and typecheck commands, whose names it must know and whose output it may trim:

- `seed.mjs gate` runs the gate at the Stop moment (the checks a project keeps cheap with `"on": ["close"]` stay off it), prints the failing step's name and full output, and exits non-zero on a failure. The Stop moment is the right one because it is what already runs once per turn; a commit does not need a project's full test suite.
- `implement.md` and `fix.md` tell an agent to run `seed.mjs gate` in a call of its own before any commit made outside `seed.mjs close`, and `implement.md` stops claiming the gate runs on every commit.
- `quality-gate-hooks.md` states when the gate runs and that no git hook enforces it.

Decided against, after review: a hook that runs the gate on every `git commit`. A PreToolUse hook fires before the first part of a chained command has run, so it checks the tree before the edit that precedes the commit; it checks the working tree, not the index; it runs the gate a second time at the turn's end because the step cache keys on HEAD; and it denies a commit over a peer's or a subagent's dirty work. "Cannot land red" would not be true. The companion Issue below denies the chain instead.

## Acceptance criteria

- [x] `seed.mjs gate` runs the built-in checks and the project's gate steps that run at the Stop moment, prints a failure's step name and output untrimmed, and exits 0 on a pass and non-zero on a failure.
- [x] It honours the project's step settings (`on`, `skipIfUnchanged`) and `SEED_SKIP_BUILT_IN_GATE_STEPS` exactly as the Stop hook does, because it shares the Stop hook's code path.
- [x] A test runs it in a scratch repository with a passing and a failing step.
- [x] `implement.md` no longer says the gate runs on every commit, and `implement.md` and `fix.md` name `seed.mjs gate`, run in its own call, as the check before a commit made outside `seed.mjs close`.
- [x] `quality-gate-hooks.md` lists the command and states the two moments the gate runs.
- [x] The router's command list in `seed.mjs`'s usage line names `gate`.

## Built

- `scripts/gate/gate-command.mjs` — the `seed.mjs gate` entry, beside `run-gate.mjs` in the gate feature folder. It calls `runGate(root, { moment: 'stop' })`, the Stop hook's own call, and formats a failure with `buildGateFailureDecision`, so a timeout reads as a timeout and the output is whole. It resolves the root with `resolveGateCwd`, as the Stop hook does. Exit code 0 on a pass, 1 on a failure.
- `scripts/gate/gate-command.integration.test.mjs` — runs the real entry in a scratch repository from the ritual fixture: a pass, a failure with 300 lines of output, a stop at the first failure, an `on: ["close"]` step skipped, `skipIfUnchanged` honoured, and the built-in checks run or skipped by `SEED_SKIP_BUILT_IN_GATE_STEPS`. It is an integration test because it runs a command end to end.
- `seed.mjs` — registers `gate`; the usage line takes its names from the command table.
- Docs: `quality-gate-hooks.md` states the two moments and describes the command; `implement.md` says the gate runs at `close` and at a turn's end, never at a commit, and sends every commit outside `close` through `seed.mjs gate` in its own call; `fix.md` step 6 says the same, and step 5 points at the command.
- Lesson cdf984a6 applied: `node --test scripts/lib/*-presence.test.mjs bin/sync.integration.test.mjs` passed 125 of 125 after the rewording. The first run failed on `implement-batch-presence.test.mjs`, which pins "the review does not run again" in lower case.

## Trackbacks

- The first presence run failed: my rewording capitalised a phrase `implement-batch-presence.test.mjs` pins in lower case.
