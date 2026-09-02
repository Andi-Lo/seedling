---
Title: Harness-class files are overwritten or reported as a collision, never skipped
Status: ready-for-agent
Blocked by: 01
---

## What to build

A consumer bumping seedling sees every `harness`-class file land under one of three outcomes, each with a defined next action, and never `skipped`:

- **`updated`** — the file carries a marker entry and matches what apply last wrote. Same as today.
- **`overwrote`** — the file carries a marker entry but was edited locally. Apply writes the incoming version anyway, because a local edit to a harness file was always drift by seedling's own rule, and names the file so the consumer learns the patch has to go upstream instead of discovering it silently reverted three commits later.
- **`collision`** — the path exists in the consumer's tree but apply has never recorded it (no marker entry), so apply cannot tell it from the consumer's own file of the same name (velato's `scripts/setup.mjs`). Never written. The report line carries both resolutions inline: `--force <path>` if it was seedling's file all along, rename it if it is the consumer's. `--force` itself arrives in ticket 07 and `backfill-base` in ticket 08; this ticket prints the hint and leaves the file alone.

This ticket also introduces the fixed report vocabulary the rest of the feature extends — one line per file, first token from a small fixed set, so a Skill reading a consumer's report can act on it without parsing prose — and makes `--dry-run` print the full report, collisions included, without writing anything. `config`- and `merge`-class files keep today's checksum behaviour until tickets 03 and 06; only `harness` changes here.

## Acceptance criteria

- [ ] A harness-class file with a marker entry and a local edit is written with the incoming content and reported as `overwrote`, and its marker hash and base blob record the incoming content
- [ ] A harness-class path present in the target with no marker entry is left byte-for-byte untouched, reported as `collision`, and the line names both `--force <path>` and rename as the resolutions
- [ ] A harness-class file that matches its marker entry is `updated` exactly as before, and one that already equals incoming is `repaired` exactly as before
- [ ] `--dry-run` prints every line the real run would, including `collision` and `overwrote`, and writes nothing (no file, no marker, no base blob)
- [ ] The plan no longer routes a harness-class file to `skip`; a test asserts the outcome set for harness paths is exactly `created`/`updated`/`repaired`/`overwrote`/`collision`
- [ ] The real-tree apply test still passes, and applying twice in a row against a fresh target reports only `updated`/`repaired` the second time
