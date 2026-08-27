# Memory activation states — findings

Research feeding ticket `09-memory-activation-states-and-toggle-script.md`. The
ticket itself calls this "a lifecycle/product decision answerable without the
research" — so the source that matters most is this repo's **own** existing
precedent for the exact tension the ticket names (committed-visible-intent vs.
machine-local-payload), not third-party prior art.

## 1. This repo already solves the same tension, at the config layer

Primary source: `.claude/settings.json` vs. `.claude/settings.local.json`,
documented in `docs/agents/quality-gate-hooks.md:99`:

> `settings.local.json` (gitignored, personal permission allowlist) is separate
> from `settings.json` (committed, these hooks) — don't confuse the two when
> looking for this config.

Confirmed on disk: `.claude/settings.json` is tracked, `.claude/settings.local.json`
exists alongside it and is excluded via the standard Claude Code convention (not
this repo's own `.gitignore` — `.claude/settings.local.json` is one of Claude
Code's own always-ignored paths). The split is **by file**, not by field inside
one file: intent that should be shared lives in the committed file; anything
personal/machine-specific lives in the sibling that never leaves the machine.

A second, closer precedent — closer because it's the memory feature's own
sibling concern — is `.seed/.sessions.json`, per `.gitignore`:

```
# Session-to-ticket bindings written by npm run seed:start — machine-local, never shared
/.seed/.sessions.json
```

and `docs/agents/issue-tracker.md:43`: "session-to-ticket binding recorded in
`.seed/.sessions.json` (gitignored, machine-local)". This is the repo's existing
answer to "some state must never be shared" for a **different** feature in the
same tracker — machine-local JSON, gitignored, sitting next to committed
tracker state.

## 2. What this rules in for ticket 09

Neither precedent splits _fields within one file_ by commit-eligibility — both
split by **whole file**. That maps cleanly onto the ticket's named tension
("`local` mode must keep the log out of git, but the state may still want to be
recorded"): the **state marker** and the **log payload** are already naturally
two different files in this design (`log.jsonl` vs. whatever records state), so
the fix is to let them follow _independent_ commit rules rather than forcing one
`.gitignore` rule to cover both:

- The **state marker** (`inactive`/`active`/`paused`/`local`) is a few bytes of
  metadata, carries no content risk, and its whole purpose is to be visible to
  every clone (so a fresh agent in `local` mode still learns "this repo runs
  memory in `local` state, don't expect a shared log"). **Always commit it**,
  regardless of what state it names — mirroring how `.claude/settings.json`
  stays committed even though some of what it configures (permissions) is
  personal in other tools' conventions.
- The **log payload** (`log.jsonl`) follows the state it names: committed in
  `active`, committed-but-frozen in `paused`, gitignored in `local`, absent in
  `inactive` — mirroring `.seed/.sessions.json`'s gitignore-by-path pattern, just
  conditionally applied.

This resolves the tension the ticket flags without inventing a new mechanism:
it's the same "small file split" this repo already reaches for twice.

## 3. What's still a genuine decision (not resolved by precedent)

The precedents above answer _where state should live_ (a small committed
marker, separate from the payload) but not:

- The marker's exact **path and shape** — no existing `.seed/*.json`
  config-marker file to extend; this would be new (e.g. `.seed/memory/state.json`
  with `{"state": "active"}`, or a bare marker file per state, `.seed/memory/.active`).
- **Toggle script naming** — `seed-start.mjs`/`seed-close.mjs` establish the
  `seed-<verb>.mjs` file + `seed:<verb>` npm-script pattern (`package.json:21-26`
  lists `seed:new-issue`, `seed:validate`, `seed:index`, `seed:start`,
  `seed:close`). A toggle fits that pattern as `seed-memory-state.mjs` /
  `npm run seed:memory-state -- <state>`, consistent with the existing scripts —
  but this is a naming choice, not a discovered fact.
- **Transition semantics** — what happens to bytes already on disk crossing
  `active → local` (`git rm --cached` the log, or leave a stale committed copy?)
  and `active → inactive` (archive, delete, or leave as a frozen artifact?). No
  precedent in this repo covers "downgrading" a feature that was already
  storing committed data — this is a fresh product decision, not a lookup.

See the chat proposal for a recommended default on each.
