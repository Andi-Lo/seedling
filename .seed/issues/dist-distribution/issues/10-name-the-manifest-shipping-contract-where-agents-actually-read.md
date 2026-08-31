---
Title: Name the manifest shipping contract where agents actually read
Status: done
Blocked by: none
---

## What to build

An agent that adds a file under a manifest-monitored directory learns about
`scripts/lib/dist-manifest.mjs` only when the Stop gate's last step fails — after
`seed:close` has already committed. Two agents in a row hit this on the
`tracker-lifecycle` batch (`.seed/scripts/seed-draft.mjs`, then
`.seed/scripts/lib/seed-git.test.mjs`), and the same rediscovery has happened
before.

The requirement reaches agents through one line only, and that line is wrong:
`docs/agents/quality-gate-hooks.md` scopes it to `.claude/hooks/*.mjs` and says
"nothing enforces that automatically". `scripts/lib/manifest-coverage.test.mjs`
monitors seven directories and enforces it on every one. `CLAUDE.md`, the file
every session loads, never names the manifest.

Close the gap where the work happens:

- State the contract in `CLAUDE.md`'s "Code quality gates" section, naming every
  monitored directory and both tiers (`copy` to ship, `exclude` to record why
  not).
- Correct the `quality-gate-hooks.md` line to point at that statement instead of
  restating a narrower, staler version of it.
- Guard the new statement against drift. `MONITORED_DIRECTORIES` currently lives
  as a private const inside `manifest-coverage.test.mjs`; move it beside the
  manifest it configures so a parity test can read the same list the check runs
  on. A directory added there and missing from `CLAUDE.md` should fail a test,
  not wait for the next agent to trip over it.

## Acceptance criteria

- [x] `CLAUDE.md` names `scripts/lib/dist-manifest.mjs` and every directory in
      `MONITORED_DIRECTORIES`, and says which tier to use for each outcome.
- [x] `MONITORED_DIRECTORIES` is exported from `scripts/lib/dist-manifest.mjs`,
      and `manifest-coverage.test.mjs` imports it rather than declaring its own.
- [x] A parity test fails when a monitored directory goes unnamed in `CLAUDE.md`,
      and passes once it is named. Verified by running it against the current
      `CLAUDE.md` before the fix (red) and after (green).
- [x] `docs/agents/quality-gate-hooks.md` no longer claims the manifest is
      unenforced, and no longer restates the rule it now points to.
- [x] `node --test scripts/lib/manifest-coverage.test.mjs scripts/lib/manifest-doc-parity.test.mjs`
      passes.
