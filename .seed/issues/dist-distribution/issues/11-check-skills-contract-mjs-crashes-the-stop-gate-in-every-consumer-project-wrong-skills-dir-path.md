---
Title: check-skills-contract.mjs crashes the Stop-gate in every consumer project (wrong skills dir path)
Status: done
Blocked by: none
---

## What to build

`scripts/check-skills-contract.mjs` hardcodes `skillsDir = path.join(repoRoot, 'skills')`. That's
seedling's own dev layout; a consumer project only ever gets Skills at `.claude/skills/` (see the
`directories` tier in `scripts/lib/dist-manifest.mjs`, which ships seedling's `skills/` into a
consumer's `.claude/skills/`). So in every fresh consumer project, `repoRoot/skills` doesn't
exist, `readdirSync` throws `ENOENT`, and the `skills contract` quality-gate step
(`.claude/hooks/lib/quality-gate-steps.mjs`) crashes the Stop-gate outright instead of failing
cleanly or passing.

`scripts/lib/skills-contract.test.mjs` already has the fix, in test-only form: a
`resolveRealSkillsDir()` helper that prefers `repoRoot/skills` and falls back to
`repoRoot/.claude/skills`. That fallback was never lifted into the actual shipped entry point
(`scripts/check-skills-contract.mjs`), so the test passes in both layouts while the real script
only works in seedling's own checkout.

Move `resolveRealSkillsDir` into `scripts/lib/skills-contract.mjs` (so both the entry point and
the test import the same implementation instead of the test defining its own copy), and use it
in `scripts/check-skills-contract.mjs` in place of the hardcoded `path.join(repoRoot, 'skills')`.

## Acceptance criteria

- [x] `node scripts/check-skills-contract.mjs` exits 0 in a repo tree that has `.claude/skills/`
      populated but no top-level `skills/` (the consumer layout), instead of throwing `ENOENT`.
- [x] `node scripts/check-skills-contract.mjs` still checks seedling's own `skills/` when run from
      this repo (the maintainer layout), with unchanged behavior.
- [x] `scripts/lib/skills-contract.test.mjs` imports `resolveRealSkillsDir` from
      `scripts/lib/skills-contract.mjs` rather than defining its own copy.
