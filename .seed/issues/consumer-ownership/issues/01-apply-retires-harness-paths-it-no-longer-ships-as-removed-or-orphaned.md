---
Title: Apply retires harness paths it no longer ships as removed or orphaned
Status: ready-for-agent
Blocked by: none
---

## What to build

Today a path that leaves the manifest leaves a marker-recorded copy in every consumer's tree
forever — apply has no outcome for it. This ticket adds the two: **Removed** and **Orphaned**
(see `CONTEXT.md`), the mirror of `harness` being written unconditionally.

For each path present in the consumer's marker but absent from the incoming manifest, whose
recorded class is `harness`:

- content hash equals the marker hash → the file is deleted, reported `removed`, marker entry
  dropped. The only bytes apply ever deletes are bytes it provably wrote.
- content differs → never deleted, reported `orphaned`, with the next action inline: for a doc,
  the mirrored Project doc path (`docs/agents/<name>.md`); for a script, the config-class seam.
- missing from the tree → marker entry dropped silently.

Paths whose recorded class is `config` or `merge` are never touched and never reported. The
marker must therefore carry (or be able to derive) the class a path had when it was written — if
today's marker records only hashes, this ticket decides how the retirement classifier learns the
class of a path the incoming manifest no longer names, and records the decision in the apply
module's header.

`--force <path>` resolves an `orphaned` path to deletion. `--dry-run` lists both outcomes with
what would happen. The broken-import guard treats `orphaned` as a stale source, the same as
`conflict` and `collision`.

Fixed report vocabulary, one line per file: `removed <path>` and `orphaned <path> — <next action>`.

This is the general retirement mechanism harness-node-modules will use for its ~100 code paths;
build it for that, not for the ten docs ticket 02 moves. Spec: `.seed/issues/consumer-ownership/spec.md`;
decision: `docs/adr/0009`.

## Acceptance criteria

- [ ] A retired `harness` path matching its marker hash is deleted and the plan lists it as
      `removed`; its marker entry is gone after apply.
- [ ] A retired `harness` path whose content differs is left byte-identical, listed as `orphaned`,
      and the message names the mirrored Project doc path (for a `.md`) or the config seam.
- [ ] A retired `harness` path absent from the tree drops its marker entry with no report line.
- [ ] A retired `config`-class and a retired `merge`-class path are untouched and unreported.
- [ ] `--force <path>` on an `orphaned` path deletes it and drops the marker entry.
- [ ] `--dry-run` lists `removed` and `orphaned` lines without touching the tree.
- [ ] The broken-import guard exits non-zero when a freshly written file imports from an
      `orphaned` path.
- [ ] `CONTEXT.md`'s **Removed**/**Orphaned** entries still describe the shipped behaviour;
      amend them if implementation forced a change.
- [ ] `node --test scripts/lib/dist-apply.test.mjs` passes.
