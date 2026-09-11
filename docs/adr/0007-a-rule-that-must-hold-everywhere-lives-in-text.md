# A rule that must hold everywhere lives in text, not in a hook

Seedling ships hooks and a `Stop` gate, so the obvious way to make a new rule stick is to
enforce it. That reasoning is wrong in the general case: seedling is used in projects where
Claude Code hooks are unavailable, and there every hook-delivered mechanism is silent at
once — no `Stop` gate (lint, `seed-validate-issues`, `seed-validate-memory`, the Skills
contract check, `test:scripts`), no `PreToolUse` guards (the `.env` edit block, the
ticket-creation guard), no `PostToolUse` formatting or `INDEX.md` regeneration. A rule
carried only by a hook does not degrade in that tree; it disappears. [ADR
0002](0002-portable-dependency-free-hook-scripts.md) established a weaker version of the
same hazard — a hook whose command fails is treated by the harness as "no objection," so
even a present hook fails open — and fixed the dependency cause without addressing absence.

This was decided while grilling [harness-hardening ticket
33](../../.seed/issues/harness-hardening/issues/33-put-document-ownership-and-prose-rules-in-context-at-write-time.md)
(2026-08-31), where a `PreToolUse` hook was the most elegant delivery for a write-time rule
and had to be rejected on portability alone.

## Considered Options

- **Hook-first, document as backup** — rejected. It reads as belt-and-braces but inverts the
  reliability order: the mechanism that works everywhere becomes the afterthought, written
  loosely because something else is "really" enforcing it. The manifest registration rule was
  this shape — enforced by `manifest-coverage.test.mjs`, described only in
  `scripts/lib/dist-manifest.mjs`'s own header — and two agents in a row rediscovered it by
  failing the gate.
- **Hooks only, and accept that hook-less projects lose the rule** — rejected. It makes the
  template's guarantees depend on the consumer's harness configuration, which nothing in a
  consumer's tree announces. The rule would be silently absent rather than visibly missing.
- **Text first, hooks as acceleration** — chosen.

## The rule

A rule that must hold in every consumer tree lives in text — a document, or Skill text — and
that text is the authority. Hooks and gates make a rule cheaper to obey where the harness
provides them; they never carry it alone. An npm script the pipeline already invokes is text's
equal here: `seed-start.mjs` prints the agent-memory digest itself rather than relying on the
`SessionStart` hook, which is why memory lessons still reach a session in a hook-less project.

`CONTEXT.md`'s **Write-seam nudge** reaches the same conclusion by an independent route —
"never a hook ... the judgment it asks for is exactly what a hook cannot make." That is a
capability argument; this is an availability one. Either is sufficient on its own.

## Consequences

- Ticket 33 delivers its write-time rules as `.seed/agents/docs/writing.md` plus one `CLAUDE.md`
  pointer, not as a `PreToolUse` hook, despite the hook being the better trigger where it runs.
- A proposal to enforce something new should say where the rule is written before it says how
  it is checked. "Add a gate step" is not a complete answer.
- Existing hook-only rules are latent gaps. The manifest registration rule was closed on
  2026-08-31 (`CLAUDE.md`, moving to `docs/agents/writing.md` under ticket 33); the rest of
  `.claude/settings.json`'s hook chain has not been audited against this ADR.
- 2026-09-11: the manifest registration rule moved again, from `docs/agents/writing.md` into
  `scripts/lib/dist-manifest.mjs`'s own header comment — seedling-maintainer-only, per ADR 0009.
- This does not argue for fewer hooks. Where the harness runs them they stay the cheapest way
  to make a written rule mechanical.
