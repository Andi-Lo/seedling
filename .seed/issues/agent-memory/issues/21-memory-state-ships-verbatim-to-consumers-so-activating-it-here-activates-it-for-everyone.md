---
Title: Memory state ships verbatim to consumers, so activating it here activates it for everyone
Status: needs-triage
Blocked by: none
---

## What to build

`.seed/memory/state.json` is listed in the `files` tier of `scripts/lib/dist-manifest.mjs`, and the
`files` tier resolves to a `copy` op that `dist-build.mjs` executes as a plain `copyFileSync` —
byte-for-byte, no transform. Whatever this repo's working copy says at build time is what every
consumer project receives.

This repo's state is now `active` (committed in `9b9bb54`). So the next build ships
`{"state": "active"}`, and a fresh consumer starts with agent memory switched on — recording
lessons and printing digests without anyone having opted in. Three places promise the opposite:

- `CLAUDE.md` — "Ships **inactive**"
- `docs/agents/memory.md` — "The feature ships off (`inactive`)"
- `.seed/issues/agent-memory/spec.md` — "ships inactive by default"

The opt-in is the feature's central design commitment, not a default anyone picked casually, so
the fix is to make the shipped value independent of this repo's own state rather than to relax
the promise.

**Leading option — move it to the `stub` tier.** `dist-manifest.mjs` already has a `stub` tier for
exactly this shape of file: `.seed/ui/public/data.json` is state-carrying and ships as `[]` rather
than as whatever this repo's copy happens to hold. `.seed/memory/state.json` stubbed to
`{"state": "inactive"}` would behave the same way and keeps the file present, which matters if
anything reads it expecting it to exist.

**Alternative — `exclude` it and let the default carry.** `readMemoryState` already returns
`DEFAULT_MEMORY_STATE` (`'inactive'`) when the file is absent
(`.seed/scripts/lib/seed-memory-state.mjs:50`), so shipping nothing would also produce an
inactive consumer, with one fewer file to keep in sync. Costs the visible marker — a consumer
would have no file to look at to see the feature exists, and `seed:memory-state` would have to
create it on first use.

Triage picks between those two; both are small. Worth checking during triage whether the same
verbatim-copy trap applies to any other state-carrying file in the `files` tier — this ticket
found one, it did not audit the tier.

## Acceptance criteria

- [ ] TODO — set during triage, once the stub-vs-exclude choice is made.
