---
Title: cruft guard should decide whether tracked denylist matches can ever be legitimate
Status: ready-for-agent
Blocked by: none
---

## What to build

Ticket 26's cruft guard filters `dirtyPaths(root)` — staged, unstaged, and
untracked alike — against the denylist (`debug.log`, `.DS_Store`,
`Thumbs.db`, `nul`, `Crashpad/` segments). That mirrors what `stageAll`'s
`git add -A` would actually sweep, which is the safe reading. But it means
a repo that _deliberately tracks_ a denylist-matching path — a vendored
`crashpad/` source directory, a `Thumbs.db` test fixture — can never close
any ticket that touches it: the refusal names the file, and the only
outs are renaming it or editing the denylist in seedling's source. That is
a narrow but real breach of ticket 26's own constraint that the
single-editor happy path stay untouched. (Raised by the v2.3.0..v2.3.2
code review; no consumer has hit it.)

Decide and implement one of:

- **Narrow to untracked only** (porcelain `??` entries): matches ticket
  26's literal framing — the observed incidents were all untracked
  droppings — and lets a deliberately tracked match pass. A _modification_
  to a tracked `debug.log` would then be sweepable again, which is
  arguably correct: committing it once was a human decision.
- **Keep the current scope, document the intent**: add the why-comment the
  review asked for (`cruftPaths` deliberately mirrors `git add -A`'s
  sweep set), accepting that a tracked match blocks closes until renamed.

The first option is likely right; whichever is chosen, the decision and
its reasoning belong in the `cruftPaths` comment, and a test should pin
the tracked-match behaviour so the choice is explicit rather than
accidental.

## Acceptance criteria

- [ ] The tracked-denylist-match behaviour is an explicit, tested decision:
      either a tracked `debug.log` no longer blocks `seed:close` (untracked
      narrowing) or a test plus comment pin the mirror-`git add -A` intent
- [ ] Untracked cruft (the observed incidents) still refuses exactly as
      ticket 26 shipped it
- [ ] The seed-ritual suite stays green
