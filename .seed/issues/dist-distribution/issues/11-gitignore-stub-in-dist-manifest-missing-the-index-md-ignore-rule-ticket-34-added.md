---
Title: gitignore stub in dist-manifest missing the INDEX.md ignore rule ticket 34 added
Status: needs-triage
Blocked by: none
---

## What to build

`scripts/lib/dist-manifest.mjs`'s `stub['.gitignore']` is a hand-maintained copy of this
repo's real `.gitignore` — it has to be a literal string because npm strips `.gitignore`
from an installed git-dependency tree, so `buildDist` running inside
`node_modules/seedling` would find no source file to copy (see the comment above the
`stub` object). Ticket 34 (`6f52978`, harness-hardening/34) added
`/.seed/issues/INDEX.md` to the repo's real `.gitignore` but never touched this embedded
copy — confirmed via `git show 6f52978 --stat` (no `dist-manifest.mjs` in the diff) and
`grep -n INDEX scripts/lib/dist-manifest.mjs` (zero matches).

Effect: every consumer who runs `npx seedling apply`, and every fresh project scaffolded
from the `template` branch, gets a `.gitignore` missing the `/.seed/issues/INDEX.md`
rule. `seed-close.mjs` no longer stages the file (ticket 34), so it's never committed
either way — but without the ignore rule it sits as a plain untracked file that `git
status` nags about, instead of being cleanly generated-and-ignored the way ticket 34
intended.

Add the same block ticket 34 added to this repo's `.gitignore` to
`stub['.gitignore']` in `scripts/lib/dist-manifest.mjs`, in the same position (after the
`/.seed/ui/public/data.json` entry, before the `.sessions.json` entry) so the stub
matches the real file exactly.

Out of scope: publishing the fix (`npm run release:template-branch` + `git push origin
template`) — that's a separate, explicit release step for a human to run, same as any
other seedling change; not part of this ticket.

## Acceptance criteria

- [ ] `scripts/lib/dist-manifest.mjs`'s `stub['.gitignore']` contains the
      `/.seed/issues/INDEX.md` block, byte-identical to the corresponding block in this
      repo's own `.gitignore`
- [ ] `npm run build` regenerates `dist/.gitignore` and it contains
      `/.seed/issues/INDEX.md`
- [ ] `npm run test:scripts` stays green
