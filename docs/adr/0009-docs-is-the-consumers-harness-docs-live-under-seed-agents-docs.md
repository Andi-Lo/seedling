# `docs/` is the consumer's; harness docs live under `.seed/agents/docs/`

Seedling shipped its agent-facing reference — `docs/agents/*.md`, `docs/WORKFLOW.md`,
`docs/explainers/README.md` — into the same `docs/` tree the consumer keeps its own ADRs and
explainers in. [Apply-ownership](../../.seed/issues/apply-ownership/spec.md) made those files
`harness`-class (overwritten on every apply), but nothing at the point of editing said so: a
consumer agent reading `docs/agents/writing.md` saw a doc that invited extension ("a consumer
project extends this table"), extended it, and lost the edit on the next bump. In `drafty` this
happened three times in one batch — a `writing.md` row, an `issue-tracker.md` bullet, and a
Chromium install step added to `scripts/lib/setup.mjs` — and a second, unrelated agent was misled
by the same doc into maintaining seedling's own `dist-manifest.mjs`
([dist-distribution ticket 14](../../.seed/issues/dist-distribution/issues/14-docs-agents-writing-md-and-quality-gate-hooks-md-tell-consumer-agents-to-maintain-seedlings-own-dist-manifest-mjs.md)).
Decided 2026-09-11 while grilling that ticket.

The decision: seedling writes nothing under `docs/` beyond `.gitkeep` stubs. Every **Harness
doc** lands at `.seed/agents/docs/<name>.md`; the consumer's additions to the same topic live at
the mirrored path `docs/agents/<name>.md` (a **Project doc**), and `.claude/rules/seedling.md`
names that pairing once, generically. A Harness doc never points at a consumer file — the rules
file, which every session loads, is the only router. The path is the ownership signal; no doc
needs a header to say whose it is.

## Considered Options

- **Keep `docs/agents/` shipped, add a "seedling-owned, do not edit" header to each file** —
  rejected. Leaves `docs/` mixed-ownership: `docs/WORKFLOW.md` seedling's, `docs/adr/0003.md`
  the consumer's, with only a comment telling them apart. The header also does nothing for the
  invitation problem — a doc that says "extend this table here" and "don't edit this file" is
  contradicting itself.
- **Harness doc points at its Project doc** ("also read `docs/agents/<name>.md` if it exists")
  — rejected. A conditional pointer at the bottom of a leaf doc is the shape that doesn't get
  followed; this repo's own evidence is [dist-distribution ticket
  10](../../.seed/issues/dist-distribution/issues/10-name-the-manifest-shipping-contract-where-agents-actually-read.md),
  where a rule living only in a leaf file was rediscovered by two agents in a row at the Stop
  gate. Pointers from the rules file demonstrably work — it is already nothing but pointers.
- **`.seedling/docs/`** — the apply state directory, so the path alone would say "apply's, not
  yours" with no mixed ownership at all. Weighed seriously and passed over: committed docs
  beside gitignored `base/` and `conflicts/`, and a directory consumers never otherwise look in.
- **`docs/seedling/`** — legible, but it keeps seedling writing under `docs/`, the rule this ADR
  exists to make absolute.
- **`.seed/agents/docs/`** — chosen. Under the brand prefix per [ADR
  0006](0006-brand-lives-in-the-prefix-not-the-mechanism.md), beside the rest of the shipped
  agent tooling. `.seed/` is not a purely seedling-owned tree (`.seed/issues/` and
  `.seed/memory/` are the consumer's data), so the rules file carries the ownership sentence
  explicitly rather than the path implying it.

## Consequences

- Anywhere a consumer extends a harness _script_, the same split applies with a config-class
  seam: `scripts/setup-steps.mjs` (`SETUP_STEPS`, the `quality-gate-steps.mjs` pattern), read by
  `setup.mjs` from the consumer's root. Two instances of one pattern, not a framework.
- Every shipped code file carries an **Ownership header** naming its class in the consumer's
  terms, enforced by a parity test — docs get theirs from the path, code files cannot.
- Apply gains `removed` (a marker-recorded `harness` path no longer shipped, content still
  matching its marker hash — deleted) and `orphaned` (same, content differs — never deleted,
  report says where the edit belongs). This narrows apply-ownership's "migrations are
  consumer-run, never apply-run" rule by exactly one case: deleting bytes apply itself wrote. It
  is also what [harness-node-modules](../../.seed/issues/harness-node-modules/spec.md) needs to
  retire its ~100 code paths, so this Effort lands first.
- 26 `docs/agents/` references across 11 Skills, plus `.claude/rules/seedling.md` and
  `docs/WORKFLOW.md`, move in the same change as the files.
- `docs/agents/` and `docs/explainers/` leave `MONITORED_DIRECTORIES`; `.seed/agents/docs/`
  joins it. The manifest-registration rule becomes seedling-only text, stated where the manifest
  is, not in a shipped doc.
- **Narrowed for v5 (2026-10-27):** [ADR 0011](0011-the-workflow-ships-as-one-seed-skill-bundle.md)
  moves the Harness docs into the bundle at `.claude/skills/seed/docs/`, so `.seed/` holds only
  consumer data. The rule that the path signals ownership, and the `docs/agents/<name>.md` Project
  doc pairing, both stand. Ownership headers retire with `apply` ([ADR
  0010](0010-seedling-writes-only-paths-it-owns.md)).
