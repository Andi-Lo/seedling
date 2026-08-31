---
Title: Feature State frontmatter and an activity-ordered index
Status: ready-for-agent
Blocked by: none
---

## What to build

Give features a lifecycle in metadata, not location. A `State:` field in each feature's
`spec.md` frontmatter — `effort` (bounded, will seal) or `area` (perennial component). No
folders move — the rejected-archive reasoning is in the `tracker-lifecycle` spec.

Then make `seed-index.mjs` use it so INDEX.md answers "where is work happening right now":
sort In-progress features by last activity instead of alphabetically, and split out
features with nothing currently actionable into their own section.

Design, settled during grilling:

- **`State:` is two values, `done` is always derived.** `effort` or `area`, written once
  at founding, never rewritten. Whether an effort has sealed is computed from its tickets'
  `Status:` at index time — the same derivation `computeBucket` already does for today's
  Done bucket — never stored as a third value. See the **State**/**Effort**/**Area** terms
  in `CONTEXT.md`.
- **Same `---`-fenced frontmatter shape as issue files, reusing `parseFrontmatter`.** One
  parsing concept across the tracker instead of two. `seed-validate-issues.mjs` (or a
  sibling check) validates `State:` as one of `effort`/`area` when present; a `spec.md`
  with no `State:` line (predates this field, or has no `spec.md` at all — e.g. a
  wayfinder-shaped feature with only `map.md`, like `branding`) is tolerated, not an error.
- **Last activity is git log, directory-scoped**: `git log -1 --format=%ct -- .seed/issues/<feature>/`
  per feature at index time. Survives a fresh clone/checkout (file mtimes don't — a strong
  reason to reject them), needs no dependency beyond git itself, and any commit touching
  the feature's `spec.md`/`map.md`/tickets counts, not just `seed:close` commits.
- **Bucket algorithm**, replacing today's `computeBucket`:
  - `done` — feature has at least one ticket, `State` is not `area`, and every ticket is
    terminal.
  - `parked` — nothing currently actionable: every non-terminal ticket is `needs-triage`,
    or there are no tickets at all, or (the `area` case) every ticket is terminal but
    `State: area` keeps it out of `done`.
  - `open` — has at least one non-`needs-triage` non-terminal ticket, and zero done.
  - `wip` — has at least one non-`needs-triage` non-terminal ticket, and at least one done.
  - `## Parked` sits between `## In progress` and `## Open`: In progress (sorted by last
    activity, most recent first) → Open (alphabetical, unchanged) → Parked (alphabetical)
    → Done (alphabetical, unchanged).
- **`done` reserved for effort.** An `area` with every ticket terminal (e.g. a quiet
  `seed-ui`) falls to `parked`, not `done` — the read-as-finished signal is exactly what
  invites forking a near-duplicate sibling feature instead of reusing the existing one,
  which is the concrete problem this ticket exists to remove (see `harness-hardening`
  below).
- **Existing features get the line**, per the classification settled during grilling
  (2026-08-31): `agent-memory`, `harness-hardening`, `seed-ui`, `skills-to-grill` →
  `area`; `dist-distribution`, `portable-hook-scripts`, `scaffold-alignment`,
  `ticket-closure`, `tracker-lifecycle` → `effort`. `harness-hardening` was originally
  guessed as a sealed `effort` — reclassified to `area` after a new ticket landed in it
  post-seal, the exact failure mode `State:` exists to name. `branding` gets no line — it
  has no `spec.md` (wayfinder-shaped, `map.md` only), an open gap this ticket doesn't
  close.

## Acceptance criteria

- [ ] Every existing feature's `spec.md` carries the `State:` line from the classification
      table above (`branding` excepted — no `spec.md` to add it to).
- [ ] `npm run seed:index` groups features into `## In progress` / `## Open` / `## Parked`
      / `## Done` per the bucket algorithm above; `harness-hardening` (area, currently all
      terminal) shows under Parked, not Done.
- [ ] `## In progress` is sorted by last activity (most recent first); the other three
      sections stay alphabetical.
- [ ] A feature with no `spec.md`, or a `spec.md` with no `State:` line, is treated as
      `effort` (today's behavior) without erroring.
- [ ] `npm run seed:validate` rejects a `State:` value other than `effort`/`area` when
      present, and passes every existing `spec.md` unchanged.
- [ ] `npm run test:scripts` covers the new bucket algorithm (all four buckets, the
      area-never-done case, the needs-triage-only case) and the last-activity git-log
      sort, in `.seed/scripts/lib/*.test.mjs`.
- [ ] `docs/agents/issue-tracker.md` documents `State:`, the four INDEX.md sections, and
      the bucket rules.
