---
Title: docs/agents/issue-tracker.md is too heavy for an agent to load cold
Status: needs-triage
Blocked by: none
---

## What to build

Root cause: `docs/agents/issue-tracker.md` (132 lines) mixes the in-file steps an
agent needs the moment it opens a ticket (frontmatter shape, the
`seed-new-issue.mjs` one-liner) with reference material several branches never
touch in the same sitting — INDEX.md's bucket computation, the full
start/close staging mechanics, wayfinding operations — all flat on one page
with no progressive disclosure. An agent that only needs "how do I open a
ticket" has to read past sections it won't use to reach the two facts it
came for. This is the sprawl failure mode `writing-for-agents/SKILL.md`'s
"Information hierarchy" section names: reference material that should be
disclosed behind a pointer is sitting in-file instead. Confidence: High.

Apply `/writing-for-agents`'s progressive-disclosure model to
`docs/agents/issue-tracker.md`: keep only what every ticket-touching branch
needs in the main file, and push branch-specific reference into separate
linked docs, each reached by a context pointer and given a row in
`docs/agents/writing.md`'s ownership table.

## Open design question

The current text reads as roughly four branches: (1) authoring a single issue
file — frontmatter shape, "records are immutable," `State:` frontmatter; (2)
the start/close ritual's claim/staging mechanics; (3) INDEX.md's bucket
computation; (4) wayfinder operations. Candidates: one new file per branch, or
fold (3) and (4) together since neither is needed at ticket-creation time.
Whoever triages this picks the split, names the new file(s), adds their row(s)
to `docs/agents/writing.md`'s ownership table, and updates every existing
pointer to `docs/agents/issue-tracker.md` (`CLAUDE.md`, `docs/WORKFLOW.md`,
other skills) that now needs to name the more specific file instead.

## Acceptance criteria

- [ ] `docs/agents/issue-tracker.md` states only the file-format essentials
      (frontmatter shape) and the commands needed to open/close a ticket
      (`seed-new-issue.mjs`, `seed-start`/`seed-close`); reference material
      moves to linked doc(s) reached by a context pointer.
- [ ] Every relocated section keeps a single source of truth — no content
      duplicated between the trimmed main file and the new file(s).
- [ ] `docs/agents/writing.md`'s ownership table gains a row for each new file.
- [ ] Every existing reference to `docs/agents/issue-tracker.md` for material
      that moved is updated to point at the new file instead.
