---
Title: Point CLAUDE.md at agent memory
Status: done
Blocked by: none
---

## What to build

`docs/agents/memory.md` is reachable from `docs/WORKFLOW.md` and `README.md`, but not from
`CLAUDE.md` — the file every session actually starts from. The read path doesn't need the
pointer (`seed-start.mjs` prints the digest unprompted), but the write path does: an agent
working outside `/implement` — a `/fix` on the branch, an ad-hoc question, the grill → spec →
tickets front half — has no cue that `/remember` exists or that the log is where a costly lesson
belongs.

Add one line to `CLAUDE.md`'s "Agent skills" section, matching the existing pattern for the
issue-tracker and domain-docs entries: what the log is, that it ships `inactive`, and where the
full page lives. Keep it to the same register as its neighbours — a pointer, not a summary of
the feature.

`CLAUDE.md` ships verbatim to consumers (`scripts/lib/dist-manifest.mjs`'s `files` list), so the
edit goes in the repo-root source file and every consumer inherits it on the next `dist` build.
Nothing to change under `dist/` by hand.

Per `docs/adr/0005-agent-memory-is-self-contained.md`, the line may name only shipped mechanisms
— `/remember`, `npm run seed:memory-state`, the `seed:start` digest — never the unbuilt
consolidate command.

## Acceptance criteria

- [x] `CLAUDE.md`'s "Agent skills" section carries an agent-memory pointer to
      `docs/agents/memory.md`, in the same one-line-plus-pointer shape as the issue-tracker and
      domain entries.
- [x] The line states that the feature ships `inactive` and names the write path (`/remember`),
      so an agent reading only `CLAUDE.md` knows both that memory exists and that it may be off.
- [x] The line names no unshipped mechanism (ADR 0005).
- [x] A rebuilt `dist/CLAUDE.md` carries the same line — verified, not assumed.
