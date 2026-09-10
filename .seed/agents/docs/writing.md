# Writing: which document owns what

Before writing a paragraph, ask which document owns it. This page answers that
question for every standing document in this repo, and carries the other
write-time rules that don't belong inline in `.claude/rules/seedling.md` — one
document owning this whole class, so a new obligation costs
`.claude/rules/seedling.md` nothing to add.

## The ownership map

| Document                                  | Owns                                                                                                                                       |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `CLAUDE.md`                               | The consumer's own instructions. Seedling ships it once as a stub and never writes to it again.                                            |
| `.claude/rules/seedling.md`               | The agent's standing rules — seedling-owned, updated on every apply.                                                                       |
| `CONTEXT.md`                              | Term definitions.                                                                                                                          |
| `docs/adr/`                               | Hard-to-reverse decisions.                                                                                                                 |
| `.seed/agents/docs/WORKFLOW.md`           | Phase mechanics — how work moves through the pipeline.                                                                                     |
| `.seed/agents/docs/domain.md`             | How the engineering skills consume domain docs.                                                                                            |
| `.seed/agents/docs/issue-tracker.md`      | The tracker's file format and everyday ticket commands.                                                                                    |
| `.seed/agents/docs/tracker-internals.md`  | Why the tracker behaves as it does: record immutability, `INDEX.md` computation, close-staging mechanics.                                  |
| `.seed/agents/docs/wayfinding.md`         | `/wayfinder`'s tracker-specific bindings: map, child ticket, blocking, frontier, claim, resolve.                                           |
| `.seed/agents/docs/memory.md`             | The agent-memory log's schema, guardrail, and lifecycle.                                                                                   |
| `.seed/agents/docs/quality-gate-hooks.md` | Hook wiring and the `Stop` gate.                                                                                                           |
| `.seed/agents/docs/triage-labels.md`      | The triage-label vocabulary mapping.                                                                                                       |
| `docs/explainers/`                        | Dated, human-facing explainer snapshots — never the reference.                                                                             |
| `README.md`                               | The human-facing project overview. Seedling-only — this file doesn't ship to a consumer, so it never owns a rule an agent needs elsewhere. |

`.seed/` record placement (feature directories, ticket files, `spec.md`) is
deferred to `.seed/agents/docs/issue-tracker.md`, which already owns it — no separate
row here.

A consumer project extends this table with rows for whatever documents it
carries beyond this list.

## The vantage rule

Docs describe the state; git describes the transition. Write every sentence to
be true for a reader who arrived today, with no memory of what came before.
Full rule, checklist, and the discriminating question: `/clean-english`.
