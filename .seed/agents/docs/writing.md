# Writing: which document owns what

Before writing a paragraph, ask which document owns it. This page answers that
question for every standing document in this repo, and carries the other
write-time rules that don't belong inline in `.claude/rules/seedling.md` — one
document owning this whole class, so a new obligation costs
`.claude/rules/seedling.md` nothing to add.

## The ownership map

| Document                                  | Class     | Owns                                                                                                                                       |
| ----------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `CLAUDE.md`                               | `config`  | The consumer's own instructions. Seedling ships it once as a stub and never writes to it again.                                            |
| `.claude/rules/seedling.md`               | `harness` | The agent's standing rules — seedling-owned, updated on every apply.                                                                       |
| `CONTEXT.md`                              | yours     | Term definitions.                                                                                                                          |
| `docs/adr/`                               | yours     | Hard-to-reverse decisions.                                                                                                                 |
| `.seed/agents/docs/WORKFLOW.md`           | `harness` | Phase mechanics — how work moves through the pipeline.                                                                                     |
| `.seed/agents/docs/domain.md`             | `harness` | How the engineering skills consume domain docs.                                                                                            |
| `.seed/agents/docs/issue-tracker.md`      | `harness` | The tracker's file format and everyday ticket commands.                                                                                    |
| `.seed/agents/docs/tracker-internals.md`  | `harness` | Why the tracker behaves as it does: record immutability, `INDEX.md` computation, close-staging mechanics.                                  |
| `.seed/agents/docs/wayfinding.md`         | `harness` | `/wayfinder`'s tracker-specific bindings: map, child ticket, blocking, frontier, claim, resolve.                                           |
| `.seed/agents/docs/memory.md`             | `harness` | The agent-memory log's schema, guardrail, and lifecycle.                                                                                   |
| `.seed/agents/docs/quality-gate-hooks.md` | `harness` | Hook wiring and the `Stop` gate.                                                                                                           |
| `.seed/agents/docs/triage-labels.md`      | `harness` | The triage-label vocabulary mapping.                                                                                                       |
| `.seed/agents/docs/writing.md`            | `harness` | This document — the vantage rule and the ownership map itself.                                                                             |
| `.seed/agents/docs/README.md`             | `harness` | The explainer-shelf convention for this directory.                                                                                         |
| `docs/explainers/`                        | yours     | Dated, human-facing explainer snapshots — never the reference.                                                                             |
| `README.md`                               | yours     | The human-facing project overview. Seedling-only — this file doesn't ship to a consumer, so it never owns a rule an agent needs elsewhere. |

`.seed/` record placement (feature directories, ticket files, `spec.md`) is
deferred to `.seed/agents/docs/issue-tracker.md`, which already owns it — no separate
row here.

A project's own rows for documents beyond this list belong in this doc's
Project doc — see the pairing rule in `.claude/rules/seedling.md`.

## The vantage rule

Docs describe the state; git describes the transition. Write every sentence to
be true for a reader who arrived today, with no memory of what came before.
Full rule, checklist, and the discriminating question: `/clean-english`.
