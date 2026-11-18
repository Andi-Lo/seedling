# The improvement cycle

[`/seed improve`](../reference/improve.md) runs one improvement cycle unattended. Seedling ships no scheduler for it.

## The trigger

Anything that opens a Host session in the repository's main checkout with the prompt `/seed improve`, plus any arguments, drives the cycle. Without a prompt, the session must be allowed the `seed` Skill, the Read, Write, Edit, Glob, Grep, and Agent tools, and shell commands that start with `git` or `node`, plus `gh` when `land` is on; an unanswered prompt stalls the run with its lock held until the lock is a day old. A Claude Code trigger passes `--allowedTools "Skill" "Read" "Write" "Edit" "Glob" "Grep" "Agent" "Bash(git:*)" "Bash(node:*)"`, adding `"Bash(gh:*)"` when `land` is on. From Git Bash on Windows it sets `MSYS_NO_PATHCONV=1`, since Git Bash otherwise rewrites the `/seed` prompt into a Windows path. The session's last message is the run's report, so the trigger keeps it where the maintainer reads it. On a Host without subagents every stage runs inline, in sequence. Landing is on once `improve.land: true` is committed on the default branch.
