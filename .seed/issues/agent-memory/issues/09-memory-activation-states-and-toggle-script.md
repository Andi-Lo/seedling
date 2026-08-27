---
Title: Memory activation states and toggle script
Status: resolved
Blocked by: none
---

Type: grilling

## Question

The memory feature is **per-project opt-in** — some repos want it, some don't —
so it needs a lifecycle with four states and a way to toggle between them. Define
the state model:

- **inactive** — the initial/default state. The feature is off: no log, no
  writes. A repo that never opts in stays here, so shipping the skill never
  forces memory on anyone.
- **active** — on and **committed** (the mode Q5 settled): the log lives under
  `.seed/`, is committed, union-merged, and shared across sessions.
- **paused** — on but writing suspended: the existing log stays readable, but no
  new entries are appended (freeze it, or hold off during a sensitive session).
- **local** — on but **gitignored**: written and read on this machine only, never
  committed. Lower blast radius, no sharing.

Decide:

- **Where state lives** — a committed config marker (records the repo's intent,
  visible to all) vs. machine-local. Note the tension: `local` mode must keep the
  _log_ out of git, but the _state_ may still want to be recorded.
- **The toggle script** — e.g. `seed-memory-state.mjs <state>` (a
  `.seed/scripts` tool, `seed:memory` npm alias). What it flips: `.gitignore` /
  `.gitattributes` entries (local ↔ committed), creating/removing the log file,
  and guarding illegal transitions.
- **Transitions** — what happens to an existing committed log on active→local
  (`git rm --cached`? leave it?), active→inactive (keep, archive, delete?), and
  back. Which transitions are lossy.
- **Guardrail interaction** — the secret-guardrail (#01) should still run in
  `local` mode (an on-disk leak is still a leak), even though it's gitignored.

Not blocked — this is a lifecycle/product decision answerable without the
research. Feeds storage/merge (#04, which handles the committed-state mechanics),
the write path (#06, which must suppress writes when paused/inactive), and
pipeline integration (#08).

## Answer

Resolved against this repo's own precedent for the exact tension the ticket
names (research: `research/09-activation-states.md`) — this repo already
splits committed-intent from machine-local-payload twice
(`.claude/settings.json`/`settings.local.json`; `.seed/.sessions.json`), always
**by whole file**, never by field-inside-one-file. That pattern resolves the
"local mode must hide the log, but state may still want recording" tension
directly: state and payload are already two different files in this design, so
let them follow independent commit rules instead of one `.gitignore` rule
covering both.

### Where state lives

`.seed/memory/state.json`, `{"state": "<inactive|active|paused|local>"}`.
**Always committed**, regardless of what state it names — its whole job is
telling a fresh clone what to expect (a `local`-state repo still needs every
clone to know "don't expect a shared log here"). JSON over a bare marker file:
matches `.seed/.sessions.json`'s existing shape in the same tracker, and leaves
room for a later field (e.g. a rotation cursor) without a format migration.

### The toggle script

`seed-memory-state.mjs` / `npm run seed:memory-state -- <state>`, matching the
`seed-<verb>.mjs` / `seed:<verb>` pattern `seed-start.mjs`/`seed-close.mjs`
already establish (`package.json`'s `seed:*` scripts). What it flips per
transition:

| Transition          | Marker           | `.gitignore`                      | Log file                                                                              |
| ------------------- | ---------------- | --------------------------------- | ------------------------------------------------------------------------------------- |
| `inactive → active` | write `active`   | no entry needed                   | create `.seed/memory/log.jsonl`, empty, committed                                     |
| `inactive → local`  | write `local`    | add `/.seed/memory/log.jsonl`     | create locally, never committed                                                       |
| `active → paused`   | write `paused`   | unchanged                         | untouched — stays committed and readable, just stops accepting appends                |
| `paused → active`   | write `active`   | unchanged                         | untouched — resumes accepting appends                                                 |
| `active → local`    | write `local`    | add the ignore entry (own commit) | `git rm --cached` (untrack, keep the bytes on disk) — **not deleted**                 |
| `active → inactive` | write `inactive` | unchanged                         | **left in place, committed, frozen** — not deleted, not archived                      |
| `local → active`    | write `active`   | remove the ignore entry           | **refuse by default** if the local log has content not yet reviewed (see guard below) |

**Rationale for "leave in place" over delete/archive** on any downgrade:
matches the immutable-log philosophy the rest of this effort already commits
to (#01/#06 — deletion is reserved for leak-remediation, not routine state
changes). A frozen, still-committed log from a repo's `active` past is a
harmless historical artifact, not something this script should ever destroy.

### Guarded transition: `local → active`

The one transition this script refuses without an explicit override: promoting
a `local` log (content written on the assumption it would never be shared) into
`active` (committed, pushed) silently changes that assumption after the fact.
Require `--i-have-reviewed-this` (or equivalent) to force it, or start a fresh
`log.jsonl` and leave the local one where it was. Every other transition in the
table is non-destructive by construction and needs no guard.

### Downstream consequences

- **#04** — the state marker's own file (`state.json`) does not need `union`
  merge (single writer per transition, not an append-only stream); only
  `log.jsonl` under the same directory does.
- **#06** — the write path's state check (paused/inactive → suppress) reads
  this same `state.json`.
- **#08** — the `seed:start` digest print reads this same file to decide
  whether to print anything at all (silent on `inactive`).
