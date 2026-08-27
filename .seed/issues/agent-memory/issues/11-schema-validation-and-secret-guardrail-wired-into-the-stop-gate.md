---
Title: Schema validation and secret guardrail wired into the Stop gate
Status: ready-for-agent
Blocked by: 10
---

## What to build

The pure schema-and-secret-guardrail module, its thin CLI wrapper `seed-validate-memory.mjs`, and that wrapper's entry in the `Stop` gate's `GATE_STEPS` — so memory-log correctness is enforced on the exact same rail that already enforces lint, ticket-frontmatter validity, and the test suite.

Demoable: a hand-crafted log with a bad line (schema violation or a fake secret) fails the gate; a clean log passes; an absent log no-ops.

Schema (settled in the spec, from wayfinder ticket 05): one JSONL record per line; closed 6-value `type` enum — four lesson types (`mistake`, `dead-end`, `gotcha`, `recipe`) and two control types (`supersede`, `tombstone`). Required on every record: `id` (`crypto.randomUUID()`), `ts` (ISO-8601 UTC), `type`, `content` (absent only for `tombstone`). Optional on lesson records: `feature`, `tags`, `session`. Control records carry `supersedes` (the target `id`); `tombstone` may carry `reason`. No `expiry` field.

Guardrail (settled in the spec, from wayfinder ticket 01): detection scoped to credential-shaped content only — fixed-shape provider tokens, PEM blocks, JWTs, and narrowed Shannon-entropy strings. Explicitly **not** scoped to business-internal sensitivity; that stays human judgment at commit-time review. Escape hatch for confirmed false positives: an inline allow-pragma plus a small allowlist file.

Validation is **per line**, independent of whole-file structure (immune to `union`-scrambled ordering), and no-ops entirely when the log is absent (`inactive` state). No CI leg — this repo has no CI pipeline; that stays a documented future addition.

Also documents the break-glass leak-remediation runbook (spec's "Leak remediation" section — the guardrail's failure path): (1) rotate the credential immediately, (2) sync to latest, delete the offending line, push immediately, (3) grep the merged log for the deleted entry's `id` to confirm `union` didn't readmit it, (4) record a secret-free incident entry. History rewriting (`git filter-repo`/BFG) is named as a separate ops item, not automated.

## Acceptance criteria

- [ ] The schema+guardrail validation logic (given a line or a whole log, return valid/invalid plus reason) is a pure module in `.seed/scripts/lib/`, mirroring the existing lib/CLI split
- [ ] Unit tests (`node:test`/`assert/strict`) cover known-secret-shaped inputs (block), clean content (pass), the allow-pragma/allowlist escape hatch, and every schema rule above (bad `type`, missing required field, control record referencing an `id`)
- [ ] `seed-validate-memory.mjs` joins `GATE_STEPS` alongside the existing `issue frontmatter` step, following the pattern the other steps already use
- [ ] A hand-crafted log with a schema-violating line fails the gate; one with a fake provider-token/PEM/JWT line fails the gate; a clean log passes; an absent log no-ops
- [ ] The leak-remediation runbook is documented (rotate → sync/delete/push → verify by grep → incident entry)
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Blocked by

- 10 — State toggle and storage bootstrap (needs the `.seed/memory/` layout and state marker to validate against).
