---
Title: Fold code-comments into /code-review's Standards axis as a hard gate
Status: done
Blocked by: none
---

## What to build

`/code-comments` (`skills/code-comments/SKILL.md`) is pure guidance today — nothing invokes it as a check, so agents write comments that violate its rules with nothing catching the drift. `docs/adr/0004-seedling-owns-skill-content.md`'s addendum documents exactly this happening: comment-style drift shipped and had to be cleaned up by hand because no session had the skill loaded at all.

`/code-review`'s Standards axis (`skills/code-review/SKILL.md` §3-4) already carries a "smell baseline" — a fixed set of Fowler code smells pasted into the Standards sub-agent's prompt on every run, regardless of what the repo documents. Add `/code-comments` alongside it, same treatment, so every Standards-axis pass judges comment quality too.

Scope and enforcement, settled in the grilling session that produced this ticket:

- **No new invocation point, no mechanical trigger.** A git-diff regex pre-filter (to auto-fire a review whenever a diff touched a comment-like line) was considered and rejected: the false-positive surface across arbitrary text files was too wide, and both existing axes already work by having the sub-agent read the whole diff, not by string-matching first. `/code-comments` rides `/code-review`'s existing invocation points only — `/implement`'s ask-gated handoff ("ask me if I should hand over to code-review, after adding non-trivial code") and `/orchestrate`'s once-per-batch Standards-only final review. `/fix` gets no new review step of its own; it stays the thing findings route to, per the existing findings fork in `docs/WORKFLOW.md`.
- **Folded into the Standards axis, not a third parallel axis.** Two axes stay Standards vs Spec — comment quality is a "does this follow convention" question, the same category the smell baseline already covers, not a new orthogonal concern.
- **A hard gate, unlike the rest of the axis.** Smell-baseline findings stay judgement calls, and documented-standard violations stay repo-specific hard-or-soft calls — but code-comments findings are a third report category the Standards sub-agent must label distinctly, and the caller (`/implement`) must treat as non-optional: every one has to be resolved — fixed, or the flagged comment rewritten until its own text clears code-comments' own why-comment bar — before `seed:close` runs.
- **No new record type for an overruled finding.** If a flagged comment is kept rather than removed, the resolution _is_ rewriting it so it independently earns its keep under code-comments' existing rules (surface vs why vs restatement). Nothing gets written to a Closure note or anywhere else.

## Acceptance criteria

- [x] `skills/code-review/SKILL.md` §3 documents a comment baseline alongside the existing smell baseline: the Standards axis always carries `/code-comments`'s rules, and repo-documented standards still override where they conflict.
- [x] `skills/code-review/SKILL.md` §4's Standards sub-agent prompt includes `/code-comments`'s full content pasted in (same treatment as the smell baseline), and its brief adds a third report category — code-comments violations, cited by rule and hunk — explicitly marked must-resolve, distinct from the judgement-call smells and the documented-standard violations.
- [x] `skills/implement/SKILL.md` states that when `/code-review` runs, code-comments findings must all be resolved (fixed, or the comment rewritten to clear its own why-comment bar) before `npm run seed:close` — the one exception to "apply review fixes where applicable."
- [x] `.claude/skills/` mirror regenerated via `npm run skills:sync` so the built copy matches `skills/` (per `docs/adr/0004-seedling-owns-skill-content.md`; `scripts/lib/skills-mirror.test.mjs` under `npm run test:scripts` would otherwise catch the drift).
- [x] `npm run format` and `npm run lint` pass
- [x] `npm run test:scripts` passes
