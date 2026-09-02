---
Title: docs/agents/issue-tracker.md is too heavy for an agent to load cold
Status: done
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

## Design decision

Two new files, chosen over one-file-per-branch or a single grab-bag file by
checking which sections are cited by name from elsewhere first:

- `docs/agents/issue-tracker.md` keeps the high-traffic material — frontmatter
  shape, the core commands, short "Does this need a ticket?" and "The
  start/close ritual" sections — since `CLAUDE.md` and `implement/SKILL.md`
  already cite those two section titles directly and every ticket touches
  them.
- `docs/agents/tracker-internals.md` takes the deep reference nobody needs
  mid-ticket: "Records are immutable" + `State:` frontmatter, `INDEX.md`'s
  bucket computation, and the close-staging/foreign-claim mechanics.
- `docs/agents/wayfinding.md` takes the wayfinder-specific operations
  (Map/Child ticket/Blocking/Frontier/Claim/Resolve), since
  `wayfinder/SKILL.md` and `triage-labels.md` already cite that section by
  name and it's the one branch with exactly one consumer.

Rejected: three files (splitting tracker-internals.md further into
`INDEX.md` rules vs. close-staging mechanics) — more ownership-table rows and
pointers to maintain for two sections that are already read together as "the
mechanics behind the everyday commands."

## Acceptance criteria

- [x] `docs/agents/issue-tracker.md` states only the file-format essentials
      (frontmatter shape) and the commands needed to open/close a ticket
      (`seed-new-issue.mjs`, `seed-start`/`seed-close`); reference material
      moves to linked doc(s) reached by a context pointer.
- [x] Every relocated section keeps a single source of truth — no content
      duplicated between the trimmed main file and the new file(s).
- [x] `docs/agents/writing.md`'s ownership table gains a row for each new file.
- [x] Every existing reference to `docs/agents/issue-tracker.md` for material
      that moved is updated to point at the new file instead.
