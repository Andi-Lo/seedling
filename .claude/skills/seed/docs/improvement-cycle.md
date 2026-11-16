# The improvement cycle

`/seed improve` runs one improvement cycle unattended, from work in the tracker to a pull request; [its reference](../reference/improve.md) holds the run. This doc holds what the project provides around it.

## The trigger

Seedling ships the command and no scheduler. The trigger is the project's: anything that can open a Host session in the repository with the prompt `/seed improve` drives the cycle.

The contract:

- **A Host session opened in the repository** — its main checkout — with the prompt `/seed improve` and any arguments.
- **Allowed to run git and node** without a prompt, and `gh` when `land` is on. A permission prompt nobody answers stalls the run with its lock held, until the lock is a day old.
- **The session's last message is the run's report**, so the trigger keeps it where the maintainer reads it. The run writes no report file.

On a Host without subagents every stage runs inline, in sequence.

## Landing

`improve.land` in Consumer config (`.seed/config.json`) decides whether a run pushes its branch and opens a pull request. It defaults to `false`: the branch stays local, and `/seed improve keep` or `/seed improve discard` settles it. The run reads the value committed on the default branch, so turning landing on is a commit there.
