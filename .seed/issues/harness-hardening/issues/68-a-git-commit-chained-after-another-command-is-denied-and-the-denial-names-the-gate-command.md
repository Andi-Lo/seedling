---
Title: A git commit chained after another command is denied, and the denial names the gate command
Status: done
Blocked by: 65
---

## What to build

Every version of easy-crit's direct-commit lesson, and seedling's own lesson about a test chained to a commit, ends the same way: the check ran in the same Bash call as the commit, so its exit code or its output never stopped the commit. A `;` or a pipe into `grep` or `tail` drops a failing exit code; a chained lint whose output the agent trims lands its errors anyway. The agent cannot see the red result before the commit already ran.

Add a deny-only `PreToolUse` Bash hook that refuses a command which runs a `git commit` after another command, other than the git commands that stage or inspect. The denial says: run `seed.mjs gate` (Issue 65) in a call of its own, read its output, then commit in the next call. The hook never runs the gate itself: it decides from the command's text alone, so it costs nothing, needs no timeout, and holds no opinion about the tree, a peer's dirty files or the index. That is why it is not the gate-on-commit hook that was considered and rejected in Issue 65.

What counts as a chain to refuse: any segment before the `git commit` that is not `git add`, `git status`, `git diff`, `git log`, `git restore --staged`, `git rm`, `git mv` or a `cd`. So `git add -A && git commit -m x` passes, as it is the usual form and the staging is what it stages; `npm run lint; git commit -m x`, `npm test | tail && git commit -m x` and `node --test x && git commit -m x` are denied. A bare `git commit` is never denied.

Reuse the file-write guard's command splitter, which parses a command into segments through quotes and heredocs; export it from there rather than writing a second one. A `git commit` named inside a quoted message, a heredoc body or an `echo` is not a commit.

State the known misses in the docs, not in code comments: `git -c k=v commit`, an alias, `sh -c "..."` and a script file that commits are not seen, and a human's terminal is outside every Claude Code hook. The hook trims the habit the lessons record, and does not seal the commit.

The hook carries a switch like the file-write guard's: `guards.commitChain` in `.seed/config.json`, default on, merged one level deep.

## Acceptance criteria

- [x] A Bash call whose command runs a `git commit` after a segment that is not an allowed git staging or inspection command is denied; the reason names `seed.mjs gate`, says to run it in a call of its own, and quotes the offending earlier segment.
- [x] `git add -A && git commit -m x`, a bare `git commit`, `git status && git commit`, and a `cd <dir> && git commit` pass.
- [x] `npm run lint; git commit`, `npm test | tail -5 && git commit`, and `node --test file && git commit` are denied.
- [x] `git commit` inside a quoted message, a heredoc body or an `echo` argument does not trigger the hook.
- [x] The splitter is the file-write guard's, exported and shared; a test of both guards still passes.
- [x] `guards.commitChain: false` in `.seed/config.json` turns the hook off.
- [x] A test through the hook dispatcher covers a denial, a pass and the off switch; `seed.mjs close`'s own commits, made by a child process, are not affected.
- [x] `quality-gate-hooks.md` lists the hook, its allowed-segment rule and the misses above; `implement.md` and `fix.md` no longer tell the agent to chain its checks into a commit.

## Built

- `scripts/hooks/guards/commit-chain-guard.mjs` — `planCommitChainGuard(command)`, a pure decision beside the other Bash guards. It reads the command with the file-write guard's splitter, drops segments nested in `$(...)` or backticks, and denies a top-level `git commit` that has an earlier segment other than `git add`, `status`, `diff`, `log`, `rm`, `mv`, `restore --staged` or `cd`. The reason quotes the first offending segment and names `node .claude/skills/seed/scripts/seed.mjs gate` in a call of its own. A commit's own message feeder (`echo`, `printf` or `cat` piped into it) and an earlier commit are not offenders. `git commit` is read as `git` with `commit` as its first argument, so `git -c k=v commit` and `git -C dir commit` go unseen, as the docs say.
- `scripts/hooks/guards/commit-chain-guard.test.mjs` — the denials and passes the Issue lists, plus the heredoc and `$(cat <<EOF …)` message forms, a commit named in an `echo`, a quoted string, a heredoc body or a `--grep`, a later commit after a check, and the documented misses.
- `scripts/hooks/guards/bash-file-write-guard.mjs` — exports `parseSegments` and `commandOf`, and tags each segment inside a command substitution `nested: true`. Without the tag the standard `git commit -m "$(cat <<'EOF' …)"` form reads as a `cat` before the commit. The file-write guard's own tests pass unchanged.
- `scripts/gate/config.mjs` — `guards.commitChain` defaults to `true`; the one-level merge keeps it on when a project sets only `bashFileWrite`. `scripts/hooks/registry.mjs` registers the guard after the file-write guard.
- `hooks/dispatch.integration.test.mjs` — a denial, two passes and the off switch through `seed.mjs hook PreToolUse`, including that turning off `bashFileWrite` leaves this guard on. `seed.mjs close`'s own commits run in a child process the hook never sees, and the ritual tests that close an Issue pass.
- Docs: `quality-gate-hooks.md` lists the hook, its allowed segments, the misses and the switch; `implement.md` and `fix.md` name the denial beside `seed.mjs gate`.
- Structural note: `hooks/guards/` holds 10 files, past its limit of 7 and already at 8 at the merge-base; this Issue added two and did not split the folder.
