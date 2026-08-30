---
Title: Stable createdAt from git history instead of file birthtime
Status: needs-triage
Blocked by: none
---

## What to build

`.seed/ui/generator.mjs` derives `createdAt` from `statSync(filePath).birthtime`, which is
the _checkout_ time, not the authoring time: on any fresh clone or new worktree every issue
gets the same creation date, so "Newest first" / "Oldest first" and the relative "opened X
ago" text become meaningless off the original machine. The founding spec chose birthtime
knowingly ("issue numbers aren't globally comparable since they reset per feature") but
didn't weigh the fresh-clone case.

Fix by deriving creation from git instead — e.g. `git log --follow --diff-filter=A
--format=%aI -- <path>` — with birthtime as the fallback for files not yet committed
(exactly the state a just-scaffolded ticket is in).

Open design questions for triage: cost of one `git log` per issue at generation time (and
whether to batch), and what live-reload does when the file is uncommitted vs. committed.

## Acceptance criteria

- [ ] TODO — filled in once the design questions are settled and the ticket is re-triaged
