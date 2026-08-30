---
Title: Memory state ships verbatim to consumers, so activating it here activates it for everyone
Status: done
Blocked by: none
---

## What to build

`.seed/memory/state.json` sits in the `copy` tier of `scripts/lib/dist-manifest.mjs`, and `copy`
resolves to a `copy` op that `dist-build.mjs` executes as a plain `copyFileSync` — byte-for-byte,
no transform. Whatever this repo's working copy says at build time is what every consumer receives.

This repo's state is now `active` (committed in `9b9bb54`). So the next build ships
`{"state": "active"}`, and a fresh consumer starts with agent memory switched on — recording
lessons and printing digests without anyone having opted in. Three places promise the opposite:

- `CLAUDE.md` — "Ships **inactive**"
- `docs/agents/memory.md` — "The feature ships off (`inactive`)"
- `.seed/issues/agent-memory/spec.md` — "ships inactive by default"

The opt-in is the feature's central design commitment, so the fix makes the shipped value
independent of this repo's own state rather than relaxing the promise.

### Resolution

**Move it to the `stub` tier.** `dist-manifest.mjs` already has `stub` for exactly this shape of
file: `.seed/ui/public/data.json` is state-carrying and ships as `[]` rather than as whatever this
repo's copy holds. `.seed/memory/state.json` stubbed to the `inactive` form behaves the same way
and keeps the file present as a visible marker that the feature exists.

Two things were checked during triage rather than assumed, because both could have sunk the
approach:

1. **Coverage still holds.** `unaccountedManifestFiles` counts `stub` keys as accounted for
   (`dist-build.mjs`), so moving the path out of `copy` does not trip
   `manifest-coverage.test.mjs`.
2. **A consumer's own activation survives upgrades.** `dist-apply.mjs` classifies a file whose
   content differs from the incoming one as `locallyEdited` and pushes it to `plan.skip`. A
   consumer who ran `seed:memory-state -- active` therefore keeps that setting; apply never
   resets them to the stub.

The rejected alternative was excluding the path entirely and leaning on `readMemoryState`'s
absent-file fallback to `inactive` (`.seed/scripts/lib/seed-memory-state.mjs:50`). It works, but
it costs the visible marker and makes `seed:memory-state` responsible for creating the file on
first use — more behaviour for less clarity.

**The trap to avoid:** the stub content must be byte-identical to what `formatStateFile` produces
(`JSON.stringify({ state }, null, 2) + '\n'`). A stub that differs by so much as a trailing newline
makes every untouched consumer file read as `locallyEdited`, so apply would skip it forever and
the file would never track later changes. A hand-written literal in the manifest can drift from
`formatStateFile` silently — hence the parity test below, matching the existing
`scripts/lib/*-parity.test.mjs` family that exists for precisely this class of two-places-must-agree
bug.

Nothing in `copy` may also appear in `stub`: `planBuild` would emit both ops, and the stub would
overwrite the copy by ordering alone. There is currently no guard against that, though there is
one for `copy`/`exclude` overlap — the criteria below close the gap.

## Acceptance criteria

- [x] `.seed/memory/state.json` is removed from `MANIFEST.copy` and added to `MANIFEST.stub`, with
      content equal to the `inactive` state file.
- [x] A parity test in the `scripts/lib/*-parity.test.mjs` family asserts the stub content equals
      `formatStateFile('inactive')`, so the manifest literal cannot drift from the writer. It also
      asserts the shipped state is the off one, so a wrong-but-consistent value still fails.
- [x] A manifest test asserts no path appears in both `MANIFEST.copy` and `MANIFEST.stub`,
      mirroring the existing `MANIFEST.exclude`/`MANIFEST.copy` overlap test, and living in the
      same file as it.
- [x] `manifest-coverage.test.mjs` still passes with the path in `stub` — the `stub` tier already
      counted as coverage, as triage established.
- [x] A `dist-build` test asserts the built tree's `.seed/memory/state.json` reads as `inactive`
      even when the source repo's own state is `active`. It builds from the real repo root with the
      real `MANIFEST` rather than a synthetic one, and it was watched failing before the fix — the
      regression was live, not hypothetical. A companion test asserts the log never ships at all.
- [x] The rest of `MANIFEST.copy` audited for other files carrying this repo's local state. One
      instance found, which is this ticket's. The other state-carrying paths are already handled:
      `.seed/ui/public/data.json` is a stub, `.seed/memory/log.jsonl` is excluded, and
      `.seed/.sessions.json` is gitignored and in no tier at all. The shipped config files
      (`.claude/settings.json`, `.claude/launch.json`, `.prettierrc.json`) were checked for
      machine-specific content and carry none.
- [x] `CLAUDE.md`, `docs/agents/memory.md`, and `spec.md` checked rather than assumed — CLAUDE.md's
      "Ships **inactive**" and spec.md:373's "ships **inactive by default**" are both true again,
      now enforced by the build rather than by convention. `docs/agents/memory.md` says the shipped
      marker is a stub, that the log never ships, and that a consumer's own activation survives
      upgrades because `dist-apply` treats a changed marker as locally edited.
