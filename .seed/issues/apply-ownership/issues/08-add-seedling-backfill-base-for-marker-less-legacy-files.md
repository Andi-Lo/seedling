---
Title: Add seedling backfill-base for marker-less legacy files
Status: ready-for-agent
Blocked by: 02, 06
---

## What to build

A consumer whose project predates the base store (velato: 13 of its 16 skips carry no marker entry at all) runs `seedling backfill-base` once, before the bump, and the next apply can three-way merge those files instead of reporting them as `conflict` forever.

- **`seedling backfill-base <path…>`** records, for each named path present in the target and absent from the marker (or present in the marker with no base blob on disk — the memory marker's current state in velato), the currently installed dist content as both marker hash and base blob. It never modifies the target file itself.
- **`seedling backfill-base --matching`** does the same for every marker-less shipped path whose target content already hashes equal to the installed dist content — the safe cases in bulk, so only the ambiguous ones need naming.
- A path whose content differs from the installed dist content is refused unless it was named explicitly. This is the one rule that keeps the command from ever claiming a consumer's own `scripts/setup.mjs` as seedling's.
- Idempotent: running it again after it has applied is a no-op. It reports what it recorded and what it refused, and leaves the result for `git diff` (the marker and base store are committed).

"Installed" means the seedling currently in `node_modules` — the version the consumer is about to bump _from_ — which is why the README tells the consumer to run it before `npm install`ing the new tag. Ticket 11's migration reads the previously pinned version the same way.

## Acceptance criteria

- [ ] For a named path present in the target with no marker entry, the marker gains that path's hash of the installed content and the base store gains the blob, and the target file is untouched
- [ ] For a named path with a marker entry but no base blob on disk, the blob is written and the marker entry is left as it was
- [ ] `--matching` records every marker-less shipped path whose target content equals the installed content and skips every one that differs, listing both sets
- [ ] A named path whose content differs from the installed content is recorded only because it was named; the same path under `--matching` alone is refused with a line naming it
- [ ] A path seedling does not ship, or one absent from the target, is a one-line error and nothing is recorded
- [ ] Running the command a second time reports nothing to do and changes no file
- [ ] After a backfill, an apply that ships a change touching different lines from the consumer's edit reports the file as `merged`, where before the backfill it reported `conflict`
