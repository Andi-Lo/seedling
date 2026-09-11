---
Title: Write the missing .env and unbounded-find rules into text, and name /fix's escalate pattern
Status: ready-for-agent
Blocked by: none
---

## What to build

Two independent write-it-down fixes, neither needing new mechanism — both about a rule that
currently exists only informally:

1. Audit every hook in `.claude/settings.json` (plus `seed-check-ticket-hook.mjs` and
   `seed-session-hook.mjs`) against
   [ADR 0007](../../../../docs/adr/0007-a-rule-that-must-hold-everywhere-lives-in-text.md)'s own
   standard: if this hook didn't run, would the agent still learn its rule from text? For each
   gap found — starting from the two already identified (`.claude/hooks/env-block.mjs`'s `.env`
   rule, `.claude/hooks/unbounded-find-guard.mjs`'s rule) — write that rule into whichever doc
   `.seed/agents/docs/writing.md`'s ownership map says owns the topic.
2. `/fix`'s "two attempts, then escalate, never guess, never loop" pattern currently lives only
   inside its own guardrail prose. Pull it into one named, documented convention a future Skill
   can point at instead of re-deriving its own stop condition, and update `skills/fix/SKILL.md`
   to reference it rather than restate it.

## Background

Found during a harness review (2026-09-11) that also surfaced tickets 43 and 44. ADR 0007 itself
names this audit as not yet done: "the rest of `.claude/settings.json`'s hook chain has not been
audited against this ADR."

## Acceptance criteria

- [ ] Every hook audited has a one-line note (in this ticket's own body, under a findings
      section) naming where its rule lives in text, or that a fix landed
- [ ] `.env`-block's rule and unbounded-`find`'s rule each appear in the doc that owns their
      topic per `writing.md`
- [ ] The bounded-retry-then-escalate pattern is documented once, in one place, with a name
- [ ] `skills/fix/SKILL.md` references that document instead of restating the pattern inline
- [ ] `npm run format`, `npm run lint`, and `npm run test:scripts` all pass
