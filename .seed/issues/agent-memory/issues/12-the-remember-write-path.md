---
Title: The remember write path
Status: ready-for-agent
Blocked by: 10,11
---

## What to build

The `/remember` skill plus its backing script — the feature's **single** write path, enforcing state-check → guardrail → schema-check → append, in that order.

Demoable: `/remember` appends a well-formed entry when `active`, refuses when `paused`/`inactive`, and blocks a secret-shaped candidate.

This ticket creates a new skill, so building it **MUST** follow the `/anthropic-skills:skill-creator` workflow rather than hand-authoring the skill file/frontmatter.

Append order (settled in the spec, from wayfinder ticket 06): resolve state (suppress if `paused`/`inactive`) → guardrail scan (runs even in `local`, since an on-disk leak is still a leak) → schema-shape check → append to `.seed/memory/log.jsonl`. On a guardrail hit the write is blocked; redaction is offered only as an author-assist suggestion, never applied silently.

The skill is invoked either ad hoc by an agent's own judgment or nudged at a pipeline seam (ticket 14) — never unattended auto-append. One write path means one guardrail chokepoint to reason about. The guardrail and schema logic come from ticket 11's pure module — this ticket wires them into the write flow, it does not reimplement them.

Entry authoring guidance in the skill follows the capture-worthiness test from wayfinder ticket 03 (costly, non-derivable, actionable, recurring), routing repo-wide facts to `CONTEXT.md` and hard decisions to ADRs instead — memory never becomes a second home for information that already has one.

## Acceptance criteria

- [ ] The `/remember` skill exists, built via the `/anthropic-skills:skill-creator` workflow
- [ ] Invoking it while `active` (or `local`) appends one well-formed JSONL record — `id`, `ts`, `type` from the closed enum, `content`, optional `feature`/`tags`/`session` — that passes `seed-validate-memory.mjs`
- [ ] Invoking it while `paused` or `inactive` refuses without touching the log
- [ ] A secret-shaped candidate entry is blocked before it touches disk, with the block explained and redaction offered rather than applied silently
- [ ] `supersede` and `tombstone` control records can be written, referencing a prior entry's `id`, without editing the original line — the log stays append-only
- [ ] The backing script stays a thin I/O shim around ticket 11's pure module (no duplicated validation logic); its behavior is verified manually in a live session, per the spec's testing decisions
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Blocked by

- 10 — State toggle and storage bootstrap (needs state resolution).
- 11 — Schema validation and secret guardrail (needs the guardrail/schema module).
