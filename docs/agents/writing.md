# Writing: which document owns what

Before writing a paragraph, ask which document owns it. This page answers that
question for every standing document in this repo, and carries the other
write-time rules that don't belong inline in `.claude/rules/seedling.md` — one
document owning this whole class, so a new obligation costs
`.claude/rules/seedling.md` nothing to add.

## The ownership map

| Document                            | Owns                                                                                                                                       |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `CLAUDE.md`                         | The consumer's own instructions. Seedling ships it once as a stub and never writes to it again.                                            |
| `.claude/rules/seedling.md`         | The agent's standing rules — seedling-owned, updated on every apply.                                                                       |
| `CONTEXT.md`                        | Term definitions.                                                                                                                          |
| `docs/adr/`                         | Hard-to-reverse decisions.                                                                                                                 |
| `docs/WORKFLOW.md`                  | Phase mechanics — how work moves through the pipeline.                                                                                     |
| `docs/agents/domain.md`             | How the engineering skills consume domain docs.                                                                                            |
| `docs/agents/issue-tracker.md`      | The tracker's file format and everyday ticket commands.                                                                                    |
| `docs/agents/tracker-internals.md`  | Why the tracker behaves as it does: record immutability, `INDEX.md` computation, close-staging mechanics.                                  |
| `docs/agents/wayfinding.md`         | `/wayfinder`'s tracker-specific bindings: map, child ticket, blocking, frontier, claim, resolve.                                           |
| `docs/agents/memory.md`             | The agent-memory log's schema, guardrail, and lifecycle.                                                                                   |
| `docs/agents/quality-gate-hooks.md` | Hook wiring and the `Stop` gate.                                                                                                           |
| `docs/agents/triage-labels.md`      | The triage-label vocabulary mapping.                                                                                                       |
| `docs/explainers/`                  | Dated, human-facing explainer snapshots — never the reference.                                                                             |
| `README.md`                         | The human-facing project overview. Seedling-only — this file doesn't ship to a consumer, so it never owns a rule an agent needs elsewhere. |

`.seed/` record placement (feature directories, ticket files, `spec.md`) is
deferred to `docs/agents/issue-tracker.md`, which already owns it — no separate
row here.

A consumer project extends this table with rows for whatever documents it
carries beyond this list.

## The vantage rule

Docs describe the state; git describes the transition. Write every sentence to
be true for a reader who arrived today, with no memory of what came before.
Full rule, checklist, and the discriminating question: `/clean-english`.

## Manifest registration

Adding a file under `.claude/hooks/`, `.claude/rules/`, `docs/agents/`,
`docs/explainers/`, `scripts/`, `.seed/scripts/`, `.seed/ui/`, or
`.seed/memory/`? Register it in
`scripts/lib/dist-manifest.mjs` as part of the same change — `copy` ships it to
consumer projects, `exclude` records why it stays here. A `copy` entry also
needs an ownership class (`harness`, `config`, or `merge` — see
`.seed/issues/apply-ownership/spec.md`); it defaults to `harness`, so only a
consumer-owned or shared file needs an explicit override. A file in neither
list fails `manifest-coverage.test.mjs`, and a `copy` entry with no resolvable
class fails alongside it; both run last in the `Stop` gate, after `seed:close`
has already committed.
