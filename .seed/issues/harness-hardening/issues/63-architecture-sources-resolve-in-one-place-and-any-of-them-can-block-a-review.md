---
Title: Architecture sources resolve in one place, and any of them can block a review
Status: done
Blocked by: none
---

## What to build

A project writes its architecture down in several places: an architecture document, ADRs, nested agent instruction files, and `CONTEXT.md`. Seedling resolves only the first through configuration (`docs.architecture`, per `.claude/skills/seed/docs/architecture-document.md`). About ten references hard-code `docs/adr/` instead, and none reads a nested `AGENTS.md` or `CLAUDE.md`. The Architecture axis accepts blocking evidence only "from the architecture document or the spec's Placement or Seams" (`reference/review.md`, Severity), so where a project keeps its structure rules in an ADR or an instruction file, every Architecture finding is advisory.

### Observed

- easy-crit configures `"docs": { "architecture": "docs/ARCHITECTURE.md", "ADR": "docs/adr/*.md" }`. Seedling reads no `docs.ADR` key and ignores it without a word; it works only because every reference hard-codes the same path.
- velato keeps its folder rule in an ADR ("No new files land in `hooks/` or the `components/` root") and in `packages/web/AGENTS.md`, with no architecture document and no spec Placement. `reference/review-architecture.md` reads neither source, so its findings there can never block.

### What to change

- **One rule resolves every architecture source** (`docs/architecture-document.md`). It resolves:
  - the architecture document, through `docs.architecture`, as it does now;
  - the ADR directory, through a new `docs.adr` key naming a directory relative to the repository root, defaulting to `docs/adr/`, validated like `docs.architecture`. It names the system-wide directory; the context-scoped `src/<context>/docs/adr/` of a multi-context repo (`docs/domain.md`) keeps its layout;
  - the nested `AGENTS.md` and `CLAUDE.md` files in the folders a diff or task touches, and their ancestors up to the root;
  - `CONTEXT.md` for domain terms.
- **Every command that reads architecture points at that rule** instead of naming a path: `reference/review-architecture.md`, `architecture.md`, `document-architecture.md`, `explore.md`, `explain.md`, `domain-modeling.md`, and the harness docs that name `docs/adr/` (`domain.md`, `explainers.md`, `writing.md`, `instructions.md`).
- **Any resolved source can block an Architecture finding** (`reference/review.md`, Severity; `review-architecture.md`). Blocking evidence is a quoted convention from the architecture document, a quoted Decision line from an ADR, a quoted rule from a nested instruction file, or the spec's Placement or Seams.
- **An unknown `docs` key is reported** (`seed.mjs validate`). A `docs` key Seedling does not read produces a warning naming the keys it does read, so `docs.ADR` is caught the day it is written.
- `docs/quality-gate-hooks.md`'s config list documents `docs.adr`.

## Acceptance criteria

- [x] `architecture-document.md` resolves the architecture document, the ADR directory (`docs.adr`, default `docs/adr/`), the nested `AGENTS.md`/`CLAUDE.md` files of the touched folders and their ancestors, and `CONTEXT.md`, with the same validation and missing-path rules for `docs.adr` as for `docs.architecture`.
- [x] No reference or harness doc names `docs/adr/` as a fixed path; each points at the resolution rule.
- [x] `review.md`'s Severity list and `review-architecture.md` accept a quoted ADR Decision line or a quoted nested instruction-file rule as Architecture blocking evidence, and `review-architecture.md` reads those sources.
- [x] `seed.mjs validate` warns on a `docs` key in `.seed/config.json` it does not read, naming the keys it reads; a test covers `docs.ADR`.
- [x] `quality-gate-hooks.md` lists `docs.adr` beside `docs.architecture`.

## Built

- No new files. `docs/architecture-document.md` keeps its filename, so every link to it holds, and is titled "Architecture sources" with one section per source: the architecture document, the ADR directory, nested instruction files, and `CONTEXT.md`. The touched folders are a diff's changed-path folders or the folders a task writes in; `git ls-files '*AGENTS.md' '*CLAUDE.md'` lists the candidates.
- Seams: `gate/config.mjs` gains `readConsumerConfigFile(root)` (the parsed file, unmerged, since the merge drops the `docs` section), `DOCS_KEYS`, and `unknownDocsKeyWarnings(fileConfig)`, unit-tested in `config.test.mjs`. `tracker/validate/validate.mjs` prints each warning to stderr and keeps exit 0; an unreadable config is left to the gate.
- Placement decision: ADRs have no fixed Decision heading (`domain-modeling.md`'s ADR format is a free paragraph), so the blocking evidence is "the line of an ADR that states its decision".
- Placement decision: `docs/instructions.md` names no host file, which `instructions/rules.test.mjs` requires, so it says "a nested agent instruction file"; `.claude/rules/seedling.md` is regenerated from it.
- Kept as they are: `memory.md` and `quality-gate-hooks.md` link one seedling ADR file each, not the ADR directory. `bin/sync.mjs` still creates the default `docs/adr/` in a consumer.
- Presence tests: `implement-batch-presence.test.mjs` anchors the ADR, nested-file, and `CONTEXT.md` sections and fails on any backticked `docs/adr/` in `reference/` or `docs/` outside the resolution rule, except where it is named as the default. `batch-review-presence.test.mjs` anchors the two new kinds of blocking evidence.
- Lesson 8ef6a133 applied: the presence tests pass, the fast tier passes 646 of 646, and `bin/sync.integration.test.mjs` passes once the rule keeps "resolve `docs.architecture` from `.seed/config.json`".
- Lesson 9b444efc applied: the added lines' only transition-word hit is "the diff no longer contains", existing text about the diff.

## Trackbacks

- The first fast-tier run failed: `instructions/rules.test.mjs` forbids `CLAUDE.md` in the host-neutral instruction source, which the first wording named.
- The first `seed.mjs close` failed the integration tier: `bin/sync.integration.test.mjs` pins "resolve `docs\.architecture`" as a regex, and the rule's sentence started with a capital R. The lesson-8ef6a133 grep for `docs\.architecture` missed it, because the test source escapes the dot twice.
