# Explainers

Human-facing explanation documents — one per shipped feature or explained subsystem, produced by
the `/seed explain` skill: why the thing exists, a mental model of how the pieces fit, and a hands-on
walkthrough. This is a different genre from the repo's other doc surfaces: `.claude/skills/seed/docs/*.md` is
operational reference for agents, the ADR directory records decisions, `CONTEXT.md` is a glossary, and
seedling's README carries the one human tutorial. An explainer teaches; it doesn't operate, decide, or
define.

Files are named `docs/explainers/<feature-or-subsystem-slug>.md`.

Two rules keep the shelf healthy:

1. **An explainer is a snapshot, not an authority.** Each opens with a one-line header naming the
   commit and date it was written at:

   > Snapshot — written at `<commit>`, `<date>`. Living reference: `<path>`.

   and links to the living reference for its subject (the relevant `.claude/skills/seed/docs/*.md` page, the
   spec). When an explainer and the reference disagree, the reference wins. Nobody owes an
   explainer updates — the quality gates don't police prose, and the why and the mental model age
   slowly; only command details rot, and the header tells the reader how stale those might be.

2. **The pipeline feeds it.** The `/seed explain` skill's save step offers to commit its doc onto this
   shelf with the snapshot header, so explainers accumulate here instead of evaporating into
   session artifacts.
