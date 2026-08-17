# Seedling

This repo's own domain is its `.seed/` issue-tracking tooling — the markdown-file issue tracker and its generator/UI, not an external product.

## Language

**Feature**:
A directory under `.seed/issues/<feature-slug>/` grouping related issue files (`issues/NN-<slug>.md`) plus an optional `spec.md`. The unit both `INDEX.md` and the `seed-ui` web app roll status up by.
_Avoid_: Epic, project, initiative — all used loosely for the same concept; "feature" is the canonical term because it's what the code (`seed-index.mjs`, `data.json`'s `feature` field) already calls it.

**Issue**:
A single ticket file, `.seed/issues/<feature-slug>/issues/NN-<slug>.md`, with `Title`/`Status`/`Blocked by` frontmatter. Belongs to exactly one Feature.

## Relationships

- A **Feature** contains one or more **Issues**.
- An **Issue** may be **Blocked by** one or more other Issues, tracked as free text in its `Blocked by` frontmatter field.

## Flagged ambiguities

- "epic" was used to mean the same grouping as **Feature** (a `.seed/issues/<feature-slug>/` directory) — resolved: use **Feature**, since that's the term already load-bearing in code (`seed-tracker.mjs`, `data.json`).
- An **Issue**'s `NN` number is scoped to its own **Feature** directory, not globally unique across the tracker — two different Features both have a "#01". Sorting or displaying issues "by number" across Features only makes sense grouped by Feature first, then by number within it.
