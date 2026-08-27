---
Title: Digest read path wired into seed:start
Status: ready-for-agent
Blocked by: 10,11
---

## What to build

The digest-building module and its call from `seed-start.mjs` — the feature's only read path in this version. Claiming a ticket surfaces prior lessons relevant to that ticket's feature, automatically, immediately after `seed:start`'s existing `pipeline:` line.

Demoable: claiming a ticket in a feature with existing log entries prints the right filtered digest; prints nothing when `inactive`; prints the consolidate hint past the size anchor.

Digest semantics (settled in the spec, from wayfinder ticket 07): computed **on read** — filter the log by the claimed ticket's `feature`, apply live `supersede`/`tombstone` control records so only the current, corrected form of a lesson surfaces, collapse duplicates by `id`, sort newest-first by `ts`. File order is never trusted — the `union` merge driver's result order is known-random, so ordering and dedup are read-time responsibilities. State-gated: print nothing when `inactive`.

Bloat control: when the digest crosses the rough ~200-line/~25KB size anchor (borrowed from the `consolidate-memory` skill's cap as a sane trigger point, not a hard requirement), the digest itself prints a one-line hint to run `seed:memory-consolidate` — which is named here but designed by a future ticket, not built now. Log rotation and promotion to `CONTEXT.md`/ADRs stay out of scope per the spec.

The digest building (given log lines and a `feature` filter, apply controls, sort and dedup, return the digest) is a pure module in `.seed/scripts/lib/`; `seed-start.mjs`'s call stays a thin shim. Tests hand-craft log fixtures — this ticket does not need `/remember` to exist.

## Acceptance criteria

- [ ] The digest-building logic is a pure module in `.seed/scripts/lib/` with `node:test`/`assert/strict` coverage of: `supersede`/`tombstone` application, `id`-based dedup, `feature` filtering, and a deliberately scrambled input line order still producing the correct sorted digest (the direct test for the `union`-random-order risk)
- [ ] `seed:start` on a ticket whose feature has log entries prints the filtered digest immediately after its pipeline-position line; entries from other features do not appear
- [ ] A superseded lesson surfaces only in its corrected form; a tombstoned lesson does not surface
- [ ] `seed:start` prints no memory output when state is `inactive`, and prints the one-line `seed:memory-consolidate` hint when the digest crosses the size anchor
- [ ] `seed-start.mjs`'s digest call stays a thin shim around the pure module, verified manually in a live session per the spec's testing decisions
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` pass

## Blocked by

- 10 — State toggle and storage bootstrap (needs the storage layout and state gate).
- 11 — Schema validation and secret guardrail (needs the schema shape; not `/remember` itself — tests hand-craft log fixtures).
