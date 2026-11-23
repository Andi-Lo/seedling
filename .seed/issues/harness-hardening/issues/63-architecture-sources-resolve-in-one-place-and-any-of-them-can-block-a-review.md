---
Title: Architecture sources resolve in one place, and any of them can block a review
Status: ready-for-agent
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

- [ ] `architecture-document.md` resolves the architecture document, the ADR directory (`docs.adr`, default `docs/adr/`), the nested `AGENTS.md`/`CLAUDE.md` files of the touched folders and their ancestors, and `CONTEXT.md`, with the same validation and missing-path rules for `docs.adr` as for `docs.architecture`.
- [ ] No reference or harness doc names `docs/adr/` as a fixed path; each points at the resolution rule.
- [ ] `review.md`'s Severity list and `review-architecture.md` accept a quoted ADR Decision line or a quoted nested instruction-file rule as Architecture blocking evidence, and `review-architecture.md` reads those sources.
- [ ] `seed.mjs validate` warns on a `docs` key in `.seed/config.json` it does not read, naming the keys it reads; a test covers `docs.ADR`.
- [ ] `quality-gate-hooks.md` lists `docs.adr` beside `docs.architecture`.
