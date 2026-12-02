---
Title: A git commit chained after another command is denied, and the denial names the gate command
Status: ready-for-agent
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

- [ ] A Bash call whose command runs a `git commit` after a segment that is not an allowed git staging or inspection command is denied; the reason names `seed.mjs gate`, says to run it in a call of its own, and quotes the offending earlier segment.
- [ ] `git add -A && git commit -m x`, a bare `git commit`, `git status && git commit`, and a `cd <dir> && git commit` pass.
- [ ] `npm run lint; git commit`, `npm test | tail -5 && git commit`, and `node --test file && git commit` are denied.
- [ ] `git commit` inside a quoted message, a heredoc body or an `echo` argument does not trigger the hook.
- [ ] The splitter is the file-write guard's, exported and shared; a test of both guards still passes.
- [ ] `guards.commitChain: false` in `.seed/config.json` turns the hook off.
- [ ] A test through the hook dispatcher covers a denial, a pass and the off switch; `seed.mjs close`'s own commits, made by a child process, are not affected.
- [ ] `quality-gate-hooks.md` lists the hook, its allowed-segment rule and the misses above; `implement.md` and `fix.md` no longer tell the agent to chain its checks into a commit.
