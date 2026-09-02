---
Title: README, ADR 0001 note, and a dry run against the real consumers
Status: ready-for-agent
Blocked by: 07, 08, 11
---

## What to build

The feature's closing pass: the docs say what apply now does, in the vocabulary it now prints, and a dry run against the real consumers confirms the report reads as intended before a release ships it.

- The README's "Updating later" section is rewritten around the report vocabulary (`created`, `updated`, `overwrote`, `merged`, `conflict`, `collision`, `kept`, `default-changed`, `repaired`) and the three commands (`diff`, `apply --force`/`--interactive`, `backfill-base`), plus the `migrate claude-md` follow-up. The manual recovery recipe — "copy the file verbatim out of `node_modules/seedling`" — is gone along with the need for it, and the broken-import guard's message no longer points at it.
- The distribution ADR gets a dated narrowing note, as ticket 31 of harness-hardening already added once: its consequence that "consumers who heavily customise a seedling-owned file lose automatic updates" is false for harness-class files (they never had a legitimate customisation) and true only for merge-class conflicts, now with a way out.
- A `--dry-run` of the feature branch against velato and drafty (the two consumers pinned to `v2.5.0`) is run and its report recorded in this ticket's comments: every line should be one of the fixed vocabulary, every `collision`/`conflict`/`default-changed` line should carry its next action, and the config-file noise the spec measured (10 of 16, 7 of 8) should be gone. If either report surprises, that is a finding for a new ticket, not a fix folded in here.

## Acceptance criteria

- [ ] "Updating later" in the README documents each report outcome and the command that resolves it, and no longer contains the copy-out-of-`node_modules` recipe; the README-heading parity test still passes against the guard's message
- [ ] The distribution ADR carries a dated note narrowing its customisation consequence to merge-class conflicts and pointing at this feature's spec
- [ ] `docs/agents/writing.md`'s manifest paragraph names the ownership class as part of registering a new file, and the manifest-doc-parity test passes
- [ ] The dry-run reports for velato and drafty are pasted into this ticket's comments, and every line in them starts with one of the fixed vocabulary tokens
- [ ] `npm run test:scripts`, `npm run lint`, and `npm run format:check` pass
