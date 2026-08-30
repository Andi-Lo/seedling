---
Title: A three-way merge upgrade path for diverged files
Status: ready-for-agent
Blocked by: none
---

## What to build

Today a consumer who edits one line of a seedling-owned file forfeits every future
upstream improvement to it: `classify` in `scripts/lib/dist-apply.mjs` knows only
`matchesLastApplied` / `matchesIncoming` / `locallyEdited`, and `locallyEdited` means
skip-and-report on every run — the README says the file "stays opted out of automatic
updates going forward", permanently, unless the consumer copies the shipped file verbatim
out of `node_modules/seedling`. That is the biggest leak in the core value proposition
(ADR 0001's whole point is that consumers keep receiving improvements; its consequences
section already names this cost).

Upgrade the `locallyEdited` path to a three-way merge. `.seedling-version` already records
the sha256 of the last-applied content per file; what is missing is the **base** — that
content's actual text. With base, local, and incoming in hand, apply can merge cleanly
whenever local and upstream touched different lines, and fall back to today's
skip-and-report only on a genuine conflict — decided (grill 2026-08-30) over writing
git-style conflict markers, which would leave a hook or skill file actively broken until
hand-edited; skip preserves the guarantee that apply never mangles a locally edited file. The plan gains a `toMerge` outcome alongside
`toUpdate`/`toRepair`/`skip`, and `bin/seedling.mjs` reports `merged` lines next to the
existing ones. Clean merges are **written directly** into the consumer's file (decided,
grill 2026-08-30): the tree is necessarily a git repo, so `git diff` is the review
surface, and a staging area would reintroduce the manual ceremony this ticket exists to
remove. This knowingly changes a guarantee — apply now rewrites files carrying
consumer-authored edits when the merge is textually clean, and a clean merge can still be
semantically wrong; the post-hoc diff is the accepted catch for that.

**Decided approach (grill 2026-08-30) — store the base at apply time, committed.** Every
`record()` call in `applyDist` (which already rewrites the marker durably after each file
write, per ticket 24) additionally writes the applied bytes into a content-addressed base
store next to the marker (e.g. `.seedling/base/<sha256>`, keyed by the same normalized
hash the marker records). The store is **committed to the consumer's repo** (no entry in
the shipped `.gitignore` stub), matching `.seedling-version`'s precedent — a gitignored
store would make merge capability depend on which checkout last ran apply: a clone,
worktree, or cloud session inherits the tracked local edit and marker but not the blobs,
so the same upgrade would merge on one machine and permanently skip on another. On the
next apply, a `locallyEdited` file whose marker hash has a stored base gets the three-way
merge; one without (any file that diverged before this feature shipped) keeps today's
skip. Trade-off: the consumer's repo carries a second copy of the applied tree (~127
files, ~0.5 MB of text, measured 2026-08-30) at the cost of nothing else — no network, no
new failure mode at apply time. The store garbage-collects naturally: on update, the old
hash's blob is no longer referenced by the marker and can be pruned.

Weighed and kept in the draft:

- **Reconstruct the base from the previously applied ref.** `.seedling-version` records
  `ref` (the pinned tag, via `resolveRef` in `bin/seedling.mjs`), so the base could be
  refetched on demand — no storage. Rejected as primary: by the time apply runs,
  `node_modules/seedling` already holds the _new_ tag (npm strips `.git`, so no history
  survives locally), so reconstruction means a network fetch of the old tag at apply
  time, and `ref` can legitimately be `unknown` (resolveRef's fallback) or a moved
  branch. Zero storage at the cost of a network + git dependency exactly at the moment
  the consumer is mid-upgrade.
- **Merge engine (decided, grill 2026-08-30): `git merge-file`.** The apply path today is
  pure Node (`node:fs`/`node:crypto`, no child processes), and ADR 0002 exists because a
  PATH dependency (`jq`) once failed silently. But every consumer necessarily has git:
  npm cannot install a `github:` dependency without it, and `git` is a real executable
  (not a `.cmd` shim, ADR 0002's Windows spawn concern). So: spawn `git merge-file` (no
  `shell: true`), and if the spawn itself fails, degrade loudly to today's
  skip-and-report — battle-tested merge semantics at the cost of a runtime PATH
  assumption that fails safe instead of silent. The vendored pure-Node diff3 alternative
  was rejected: it keeps ADR 0002's letter at the cost of owning a subtle algorithm whose
  bugs would silently corrupt consumer files — the worst failure mode this feature can
  have. ADR 0002's consequences section now records this as its documented exception
  (fail-safe, never silent) — written during the same grill.

Interactions with the shipped classification work, all closed but load-bearing here:

- Ticket 27: all three merge inputs go through the same `normalizeEol` hashing, so a CRLF
  local tree merges against LF base/incoming without ghost conflicts, and the merged
  output is written LF like everything else apply writes.
- Ticket 24: base-store writes happen inside `record()`'s durable per-file flow, so an
  interrupted apply never leaves a marker hash without its base blob.
- Tickets 25/28: a cleanly merged `.mjs` file changed content this run, so it counts as
  written for the broken-import guard; a conflict-skip stays in `skip` and keeps feeding
  the guard exactly as today.

Out of scope: healing files that diverged before this feature shipped (no stored base
exists; the verbatim-copy workaround in the README remains their path), merging
`package.json` (it has its own dedicated merge step and never enters the generic plan),
and semantic/AST-aware merging.

## Acceptance criteria

- [ ] A `locallyEdited` file whose local and incoming changes touch different lines is
      merged cleanly: the merged content is written, reported as `merged`, and its marker
      entry and base blob record the merged result — the _next_ apply classifies it
      `locallyEdited` again and merges again, so the consumer's edit survives repeated
      releases
- [ ] A `locallyEdited` file whose local and incoming changes overlap is left byte-for-byte
      untouched and reported via today's skip path — no partial writes, no conflict
      markers in the consumer's file
- [ ] A `locallyEdited` file with no stored base (pre-feature divergence, or a pruned
      blob) behaves exactly as today: skipped, with the verbatim-copy workaround message
- [ ] Every file apply writes (created/updated/repaired/merged) gets its base blob stored
      in the same durable per-file step that records its marker hash; an apply
      interrupted mid-run leaves no marker entry without its base
- [ ] A CRLF local variant merges against the LF base/incoming without line-ending-only
      conflicts, and merged output is written LF (ticket 27's stance)
- [ ] Cleanly merged `.mjs` files participate in the broken-import guard as written
      files; conflict-skips still count as skips for it
- [ ] If the merge engine is unavailable (e.g. git absent from PATH), apply degrades to
      skip-and-report with an explicit message — never a silent no-op (ADR 0002's
      failure mode)
- [ ] `dryRun` classifies merge/conflict without writing anything
- [ ] Regression tests for the above live in `scripts/lib/dist-apply.test.mjs`; the
      existing dist-apply tests stay green
