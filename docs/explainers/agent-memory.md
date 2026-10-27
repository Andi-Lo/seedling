# Agent memory

> Snapshot — written at `a7c3b14`, 2026-08-28. Living reference: `docs/agents/memory.md`.

## Why

A fresh Claude Code session in this repo starts from zero: every trap, dead-end, and non-obvious gotcha a past session paid for vanishes when that session's context clears. The repo's durable surfaces (`CONTEXT.md`, ADRs, closure notes) hold the one-off record of why code exists — none of them carries the granular "here's a trap I hit and how I got out" lesson that accumulates across sessions. The agent-memory feature gives that lesson a home: an opt-in, append-only memory log under `.seed/memory/`, written through one skill and read automatically at ticket claim.

## What

Five tickets (`.seed/issues/agent-memory/issues/10`–`14`) built the feature end to end. An agent records a lesson with `/remember`; the next agent claiming a ticket in the same feature sees a filtered digest of those lessons printed by `seed:start`. The feature ships **off** — `.seed/memory/state.json` defaults to `inactive`, and nothing turns it on automatically. Out of scope, per the spec: log rotation, promotion of lessons into `CONTEXT.md`/ADRs, a standalone query skill, and CI scanning.

Entry points: the `/remember` skill (`skills/remember/SKILL.md`), `npm run seed:memory-state -- <state>`, `npm run seed:remember -- --file <entry.json>`, `npm run seed:validate-memory`, and the digest inside `npm run seed:start`.

## How

Four surfaces share one data file, `.seed/memory/log.jsonl` — one JSON record per line, append-only:

- **Lifecycle** (`seed:memory-state`): four states. `inactive` (default, off), `active` (log committed and shared), `paused` (readable, appends refused), `local` (log gitignored and untracked, bytes kept). `local → active` is refused without `--override` because it changes the sharing assumption the content was written under. One command moves the marker, the `.gitignore` entry, and git tracking together.
- **Write** (`/remember` → `seed-remember.mjs`): the single write path. Order: resolve state → secret guardrail → schema check → append. The guardrail blocks credential-shaped content (provider tokens, PEM blocks, JWTs, high-entropy strings) with an allow-pragma and an allowlist file as the false-positive escape hatch. It scans even in `local` state — an on-disk leak is still a leak.
- **Read** (`seed:start`): the digest filters the log to the claimed ticket's feature, applies `supersede`/`tombstone` corrections so only the current form of a lesson surfaces, dedups by `id`, and sorts newest-first — file order is never trusted, because the log merges with git's built-in `union` driver, which scrambles line order instead of ever conflicting.
- **Enforcement** (`seed:validate-memory` on the Stop gate): re-validates newly appended lines on the same rail that runs lint and tests, so a secret that bypassed the skill is still caught locally.

Each concern is a pure module in `.claude/skills/seed/scripts/` with `node:test` coverage; the CLIs stay thin I/O shims — the same lib/shim split the tracker scripts already use.

## Key files

- `.claude/skills/seed/scripts/memory/state.mjs` — transition table, state reader
- `.claude/skills/seed/scripts/memory/log/log-validation.mjs` — schema rules + secret detectors
- `.claude/skills/seed/scripts/memory/digest.mjs` — digest build (filter, correct, dedup, sort)
- `.claude/skills/seed/scripts/memory/log/remember.mjs` — the one write path
- `docs/agents/memory.md` — schema reference, guardrail scope, leak-remediation runbook
- `skills/remember/SKILL.md` — capture-worthiness test and authoring guidance

## How to exercise it

From the repo root:

1. `npm run seed:memory-state -- active` — turn the feature on; toggle through `paused`/`local`/`inactive` and watch `state.json`, `.gitignore`, and git tracking move together. `local` then `active` without `--override` refuses.
2. Write an entry: put `{"type":"gotcha","content":"…","feature":"agent-memory"}` in a JSON file, run `npm run seed:remember -- --file <path>`. Repeat with a fake `AKIA…` key in the content — the write is blocked before disk.
3. `npm run seed:start -- <a ticket in that feature>` — the digest prints after the pipeline line. Append a `supersede` record and re-claim: only the corrected form surfaces.
4. `npm run seed:validate-memory` — passes a clean log, no-ops when the log is absent; hand-edit a bad line to see the Stop gate fail it.
5. `npm run test:scripts` — the three pure modules' suites (transitions, detectors, digest — including the scrambled-line-order test).

## Further reading

- `.seed/issues/agent-memory/spec.md` — the settled design and the reasoning behind it
- `docs/agents/memory.md` — operational reference, including the leak runbook
- `.seed/issues/agent-memory/issues/01`–`09` — the resolved research behind each decision
