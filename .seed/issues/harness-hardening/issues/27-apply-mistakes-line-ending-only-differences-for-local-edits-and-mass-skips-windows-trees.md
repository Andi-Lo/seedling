---
Title: apply mistakes line-ending-only differences for local edits and mass-skips Windows trees
Status: done
Blocked by: none
---

## What to build

Reported as a suspected regression of ticket 24: after bumping to v2.3.1,
`npx seedling apply` in the velato worktree
(`.claude/worktrees/ride-day-waypoints-place-remove-5641a7`) reported
`skipped … (locally edited — review manually)` for every skill file and many
hook/config files. None of them were edited.

Findings, measured in that worktree:

- The on-disk `.claude/skills/clean-code/SKILL.md` hashes to `1f6ac843…`,
  which is byte-exact `sha256(CRLF(v2.3.1 shipped content))` — identical
  content, CRLF line endings. The same pattern covers the whole skip list:
  every path is a text file.
- git reports the file clean: velato carries seedling's `.gitattributes`
  (`* text=auto eol=lf`), so git normalizes CRLF working-tree bytes away
  during status. The one comparison that sees the difference is apply's own
  byte-exact sha256, which is why "locally edited" looks impossible to the
  user — no tool they normally consult shows a diff.
- The worktree's `.seedling-version` is healthy (ref v2.3.1, 106 files) but
  holds no entries for the skipped files: skipped files are never recorded,
  so the state is self-perpetuating.
- **Not a ticket-24 regression.** v2.3.0 classifies a CRLF tree identically;
  ticket 24's `matchesIncoming` repair cannot fire because that comparison
  is byte-exact too. The 2.3.0 run in the same worktree only _created_
  `quality-gate-decision.mjs` (creation cannot skip), so the mass skip was
  latent, not new. How the tree became CRLF is a consumer-side event
  (Windows tooling; `core.autocrlf=true` is set globally there), but CRLF
  working trees are routine on Windows and apply must not misread them as
  edits.

Fix in `scripts/lib/dist-apply.mjs`: make every content comparison
line-ending-insensitive, the same stance git's `text=auto` takes.

- Hash text content with CRLF normalized to LF, at the byte level (no
  decoding), for both classification and marker recording. Content with a
  NUL byte is binary: hash raw, never normalized. Shipped files are LF, so
  normalized hashes of shipped content equal today's raw hashes — existing
  consumer markers stay valid with no migration.
- A target file whose only difference from the incoming content is line
  endings then classifies as `matchesIncoming` → repaired: rewritten with
  the shipped (LF) bytes and re-recorded, converting a stranded CRLF tree
  back to LF — which is also what the shipped `.gitattributes` declares the
  tree should be.
- A file matching the _marker_ modulo line endings classifies
  `matchesLastApplied` → updated normally.
- Deliberate consequence, documented here: a consumer edit that consists
  _only_ of flipping line endings no longer counts as a local edit and will
  be overwritten. That is the same judgement `text=auto` makes.

## Acceptance criteria

- [x] A target file that is the CRLF variant of the incoming dist content
      is repaired (rewritten LF, marker resynced), not skipped, even when
      its marker entry is stale or missing
- [x] A target file that is the CRLF variant of what the marker recorded is
      updated to new dist content, not skipped
- [x] A binary file (content containing NUL) differing only in 0x0D bytes
      is still treated as locally edited — normalization never applies to
      binary content
- [x] A genuinely edited text file (differs beyond line endings) is still
      skipped exactly as today
- [x] Regression tests for the above live in
      `scripts/lib/dist-apply.test.mjs`; the existing dist-apply tests stay
      green
- [x] A dry-run of the fixed apply against a CRLF-stranded tree classifies
      the previously skipped files as repairs, verified against the real
      velato worktree data
