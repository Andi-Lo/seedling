# The improvement cycle

[`/seed improve`](../reference/improve.md) runs one improvement cycle unattended. Seedling ships no scheduler for it.

## The trigger

Anything that opens a Host session in the repository's main checkout with the prompt `/seed improve`, plus any arguments, drives the cycle. The session must be allowed to run git and node without a prompt, and `gh` when `land` is on; an unanswered prompt stalls the run with its lock held until the lock is a day old. The session's last message is the run's report, so the trigger keeps it where the maintainer reads it. On a Host without subagents every stage runs inline, in sequence. Landing is on once `improve.land: true` is committed on the default branch.
