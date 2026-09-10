---
Title: docs/agents/writing.md and quality-gate-hooks.md tell consumer agents to maintain seedling's own dist-manifest.mjs
Status: needs-triage
Blocked by: none
---

## What to build

Twice now, an agent working in a _consumer_ project has been misled into editing
`scripts/lib/dist-manifest.mjs` — a file that ships into every consumer tree only as an import
dependency of `scripts/check-skills-contract.mjs`, not as something a consumer is meant to
maintain.

Root cause: `docs/agents/writing.md`'s "Manifest registration" section ships byte-identical to
every consumer (it's in `MANIFEST.copy`, `scripts/lib/dist-manifest.mjs:139`) and reads as a
universal rule —

> Adding a file under `.claude/hooks/`, `.claude/rules/`, `docs/agents/`, `docs/explainers/`,
> `scripts/`, `.seed/scripts/`, `.seed/ui/`, or `.seed/memory/`? Register it in
> `scripts/lib/dist-manifest.mjs` as part of the same change...

Nothing in the text scopes this to seedling's own repo. A consumer agent adding a file under, say,
their own `docs/agents/` (a directory the rule names, with no consumer/seedling distinction)
follows the instruction literally and edits their copy of `dist-manifest.mjs`. That edit:

- **Does nothing locally** — the two tests that read the manifest,
  `scripts/lib/manifest-coverage.test.mjs` and `scripts/lib/manifest-doc-parity.test.mjs`, are
  both in `MANIFEST.exclude` and never ship, so no consumer gate enforces or even notices the
  edit.
- **Gets silently discarded on the next upgrade** — `dist-manifest.mjs` is `harness`-class (the
  default for `copy` entries with no override), so `seedling apply` overwrites it from the new
  `dist/` on every version bump.

The same leak, same shape, exists a second place: `docs/agents/quality-gate-hooks.md` (also
shipped verbatim) states "A new `.claude/hooks/*.mjs` file ships only once it is registered in
`scripts/lib/dist-manifest.mjs`" with no scoping either (`docs/agents/quality-gate-hooks.md:117`).
That same line also has an independent, unrelated bug worth fixing alongside whatever this ticket
decides: it says "`.claude/rules/seedling.md`'s 'Code quality gates' section states the rule for
all of them," but `seedling.md`'s "Code quality gates" section no longer does — the manifest rule
now lives in `docs/agents/writing.md` (confirmed live by `manifest-doc-parity.test.mjs`, which
checks `writing.md`, not `seedling.md`). The cross-reference is stale, independent of the design
question below, and safe to fix as a plain doc correction once this ticket's shape is settled (no
sense editing the same paragraph twice).

Audited every other doc in `MANIFEST.copy`/`MANIFEST.stub` (the full shipped set: `CLAUDE.md`,
`.claude/rules/seedling.md`, `docs/WORKFLOW.md`, every `docs/agents/*.md`, `docs/explainers/
README.md`) for the same pattern — references to `dist-manifest.mjs`, `manifest-coverage.test.mjs`,
`manifest-doc-parity.test.mjs`, or any other maintainer-only tool/test path from
`MANIFEST.exclude`. Only these two files carry it; nothing else in the shipped set leaks a
harness-only instruction the way these two do.

**Status is `needs-triage`** because the fix isn't a wording patch — the statement that prompted
this ticket put it exactly right: the real defect is that a seedling-owned build concern
(`dist-manifest.mjs`) is stated as a rule inside a doc every consumer session reads and acts on,
with no local gate to catch a consumer agent acting on it wrongly, and no signal that the file
gets clobbered on upgrade regardless. Adding a caveat sentence papers over the symptom, not the
shape. This wants a `/grill-with-docs` round to settle:

1. Does a consumer project need its _own_ manifest tier — something a Drafty-authored file under
   a monitored directory registers into, that a local gate can actually check — separate from
   seedling's own shipping manifest? Or does the monitored-directory rule in `writing.md` need to
   stop applying once the file in question is consumer-authored rather than seedling-authored
   (and if so, how does an agent tell the difference at write time)?
2. Should `scripts/lib/dist-manifest.mjs` keep shipping into consumer trees at all, given its only
   consumer-side purpose today is satisfying `skills-contract.mjs`'s import chain — could that
   dependency be cut instead, removing the file (and the whole class of "an agent finds and edits
   seedling's own build manifest") from consumer trees entirely?

## Wider shape (2026-09-10)

The same incident in the consumer `drafty` showed this is one instance of a general gap:
`apply-ownership` settled who owns each shipped file, `harness-node-modules` settles where harness
_code_ lives, but neither settled **where a consumer puts its own additions to a harness-owned
surface**. Three shapes recur, all confirmed in drafty's tree: a harness doc that invites the edit
apply reverts (`writing.md:32` says "a consumer project extends this table", and the next apply
returns `overwrote`, per `dist-apply.mjs:493-500`); a harness script with no extension seam
(`scripts/lib/setup.mjs` — drafty's Chromium install step has no legitimate home, and
harness-node-modules will remove the file outright); and a rule that only makes sense upstream
(the manifest leak above). Underneath all three: ownership class is invisible at the point of
editing — the only in-tree signal is the shipped `.prettierignore`, by accident.

Direction agreed in discussion, for the grill to stress-test rather than rediscover:

- **Namespace split for discovery docs.** Harness-owned `docs/agents/*.md` move under a seedling
  namespace (working name `.seed/agents/`); `docs/agents/` becomes the consumer's, config-class or
  simply unshipped. Path is the ownership signal — the same code-vs-data line
  harness-node-modules draws, applied to docs.
- **The rules file routes, leaf docs don't.** `.claude/rules/seedling.md` names both the harness doc
  and the optional project doc per topic. A harness doc never points at a consumer file — a
  conditional "also read X if it exists" at the bottom of a leaf doc is the kind of pointer that
  isn't followed (this repo's own evidence: dist-distribution ticket 10).
- **Scripts get the `quality-gate-steps.mjs` pattern.** Anywhere a consumer extends a harness
  script (`setup.mjs` first), there is a config-class file the harness reads. Decide this before
  harness-node-modules removes `setup.mjs`, or the extension is stranded twice.

Two deliverables the resulting spec must ticket explicitly, both agreed as required:

1. **A consumer-run migration** for existing consumers (velato, drafty): their `docs/agents/*.md`
   are marker-recorded harness files at paths that stop shipping. Same shape as `backfill-base` /
   `migrate claude-md` — named command, idempotent, reviewable in `git diff`, never run by apply.
   Check first whether apply already has a "removed upstream" outcome; if not, that's part of it.
2. **A pointer pass over the shipped Skill set** — every `docs/agents/...` reference in
   `skills/*/SKILL.md` (and `.claude/rules/seedling.md`, `docs/WORKFLOW.md`) moves to the new
   path, in the same change the docs move, so no shipped surface points at a path that no longer
   exists.

## Acceptance criteria

- [ ] TODO — filled in once the design questions above are settled and the ticket is re-triaged
