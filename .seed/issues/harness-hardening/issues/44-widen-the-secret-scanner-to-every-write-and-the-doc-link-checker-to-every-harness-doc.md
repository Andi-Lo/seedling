---
Title: Widen the secret scanner to every write, and the doc-link checker to every harness doc
Status: ready-for-agent
Blocked by: none
---

## What to build

Two independent extensions of mechanisms that already exist and are already tested, each
currently scoped narrower than the risk or the doc-rot class it actually covers:

1. The memory log's secret guardrail (`scanForSecrets` in
   `.seed/scripts/lib/seed-memory-validate.mjs`) currently only protects
   `.seed/memory/log.jsonl`. A new `PreToolUse` hook, shaped like `.claude/hooks/env-block.mjs`,
   runs it against the new content of every `Write`/`Edit` — any file, not only the memory log —
   and blocks on a hit, with the same allow-pragma/allowlist escape hatch the memory log already
   has for false positives.
2. `checkSkillsContract`'s dead-relative-link and dangling-reference checks
   (`scripts/lib/skills-contract.mjs`) currently only scan `skills/`. The same checking now also
   runs against `.seed/agents/docs/*.md` and `docs/adr/*.md`, catching the identical class of doc
   rot outside the one directory that currently gets it.

## Background

Found during a harness review (2026-09-11) that also surfaced tickets 43 and 45.

## Acceptance criteria

- [ ] A fixture `Write`/`Edit` whose new content contains an AWS-shaped key, a PEM block, a JWT,
      or a high-entropy token is blocked outside the memory log, citing which detector fired
      (never the matched text)
- [ ] The existing allow-pragma and allowlist mechanisms work identically for this new surface
- [ ] `.env` files keep going through their existing, separate, unconditional block in
      `env-block.mjs` — this hook doesn't change that path
- [ ] A dead relative link and a dangling `/skill`-style reference in a `.seed/agents/docs/*.md`
      or `docs/adr/*.md` file are flagged the same way an equivalent violation in `skills/`
      already is
- [ ] Existing memory-log and Skills-contract behavior is unchanged for every case already
      covered
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
