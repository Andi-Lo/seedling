---
name: seed
description: "Seedling's idea-to-ship workflow on a markdown issue tracker: /seed grill sharpens the plan, spec writes it down, tickets splits it into Issues, implement builds them as a Batch and reviews the diff. Side commands: fix, research, prototype, spike, triage. /seed help [question] picks one; bare /seed shows the flow map. Run remember, unprompted, on a costly, non-obvious lesson."
argument-hint: '[command] [arguments]'
---

# /seed — the workflow router

`/seed <command> [arguments]` runs one command: read its reference file below, then follow it. `/seed` with no argument shows the flow map in [help](reference/help.md). `/seed help <question>` answers which command fits.

Paths in a reference are relative to `reference/`. The commands write `seed.mjs <command>` for `node .claude/skills/seed/scripts/seed.mjs <command>`, run from the repository root.

## Commands

| Command        | Reference                                    | Does                                                                       |
| -------------- | -------------------------------------------- | -------------------------------------------------------------------------- |
| `help`         | [help.md](reference/help.md)                 | Shows the flow map and names the command for a question.                   |
| `grill`        | [grill.md](reference/grill.md)               | Interviews you about a plan against the domain model and ADRs.             |
| `explore`      | [explore.md](reference/explore.md)           | Explores the codebase in the background and drafts a first-cut spec.       |
| `research`     | [research.md](reference/research.md)         | Investigates a question against primary sources into a cited file.         |
| `prototype`    | [prototype.md](reference/prototype.md)       | Builds a throwaway program that answers one design question.               |
| `handoff`      | [handoff.md](reference/handoff.md)           | Writes a portable note for a new session, directory, or colleague.         |
| `spec`         | [spec.md](reference/spec.md)                 | Turns the conversation into a spec under `.seed/issues/`.                  |
| `tickets`      | [tickets.md](reference/tickets.md)           | Splits a spec into tracer-bullet Issues with blocking edges.               |
| `triage`       | [triage.md](reference/triage.md)             | Moves incoming issues through the triage roles.                            |
| `implement`    | [implement.md](reference/implement.md)       | Works a Batch of Issues behind one start gate, then reviews it.            |
| `fix`          | [fix.md](reference/fix.md)                   | Fixes one defect at its root cause, failing test first.                    |
| `review`       | [review.md](reference/review.md)             | Reviews a diff on Correctness and Standards, plus Architecture on request. |
| `remember`     | [remember.md](reference/remember.md)         | Records one lesson, or one correction, in the memory log.                  |
| `spike`        | [spike.md](reference/spike.md)               | Builds an idea unattended on its own branch, then keeps or discards it.    |
| `explain`      | [explain.md](reference/explain.md)           | Writes a learning document about a branch or a subsystem.                  |
| `architecture` | [architecture.md](reference/architecture.md) | Surveys deepening opportunities and placement drift.                       |
| `improve`      | [improve.md](reference/improve.md)           | Proposes a change from lesson evidence, or builds named Issues unattended. |

## Methods

Commands load these; load one directly when its subject is the question.

| Method                  | Reference                                                      |
| ----------------------- | -------------------------------------------------------------- |
| `grilling`              | [grilling.md](reference/grilling.md)                           |
| `challenging`           | [challenging.md](reference/challenging.md)                     |
| `domain-modeling`       | [domain-modeling.md](reference/domain-modeling.md)             |
| `codebase-design`       | [codebase-design.md](reference/codebase-design.md)             |
| `testing`               | [testing.md](reference/testing.md)                             |
| `diagnosing-bugs`       | [diagnosing-bugs.md](reference/diagnosing-bugs.md)             |
| `code-comments`         | [code-comments.md](reference/code-comments.md)                 |
| `clean-english`         | [clean-english.md](reference/clean-english.md)                 |
| `document-architecture` | [document-architecture.md](reference/document-architecture.md) |

## Context handling

Keep `/seed grill`, `/seed spec`, and `/seed tickets` in one window and give each Batch of `/seed implement` its own; [the phase-boundary tree](reference/help-phase-boundary-tree.md) decides every other boundary.

## The tracker

- **Where it lives.** A Feature is a folder `.seed/issues/<feature-slug>/` holding `spec.md` and `issues/NN-<slug>.md`, one file per Issue. The files are the tracker; there is no GitHub issue to find or close. Local state (session bindings, the gate cache, the generated `INDEX.md`) lives in `.seed/.local/`, which ignores itself.
- **`Status:`** in an Issue's frontmatter is one of `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `claimed`, `done`, `resolved`, `wontfix`, `superseded`. The last four are terminal. `Blocked by:` is `none` or free text, where a leading `NN` or `#NN` in a comma-separated segment names an Issue that must close first.
- **Creating an Issue** is `seed.mjs new-issue <feature-slug> "<title>"`, never a direct write.
- **The start/close ritual.** Work on an Issue opens with `seed.mjs start <issue path>`, which claims it for this session, and ends with `seed.mjs close <issue path>`, which checks every acceptance criterion is ticked (for `done` and `resolved`) and a `## Built` section is written (for `done` only; `wontfix` and `superseded` are exempt from both), runs the quality gate, and commits the work with a `Ticket:` trailer. One claim at a time per session.

The tracker's full rules live in `.claude/skills/seed/docs/issue-tracker.md`.
