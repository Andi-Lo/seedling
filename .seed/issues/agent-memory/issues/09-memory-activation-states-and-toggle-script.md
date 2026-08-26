---
Title: Memory activation states and toggle script
Status: needs-triage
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
