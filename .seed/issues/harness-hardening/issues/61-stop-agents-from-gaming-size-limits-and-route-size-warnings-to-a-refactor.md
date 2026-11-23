---
Title: Stop agents from gaming size limits, and route size warnings to a refactor
Status: needs-triage
Blocked by: none
---

## What to build

Size limits (lines per file, files per folder) are meant to trigger a refactor. In consumer projects agents treat them as a number to get under, and the harness has no rule that says what to do instead. Hints that only make a problem visible get ignored; the fix has to be a rule an agent must act on, with a fixed outcome, as the review's verdicts are.

### Observed failures (consumer project easy-crit, progression Batches #03 to #06)

1. **Reformatting to fit a line limit.** An ESLint `max-lines` warning at 300 lines was cleared by collapsing a five-line call into two lines (`src/app/today/rider-status.ts`, three Batches in a row). Other agents wrote functions on two lines, or moved code out of a file and back in, to stay under the cap. The design pressure the warning signals was never addressed.
2. **The Lesson sweep recorded the gaming as a recipe.** Lesson `bbe248b7` reads "free a line elsewhere in the same change (merge a wrapped call, move a helper out)". The sweep's capture test passed a Do that satisfies a check without fixing its cause, so every later session is told to game the limit.
3. **`check-structure` misses slow growth.** It counts only the files a branch adds to a folder (`gate/structure/structure.mjs`, `addedPerFolder`). A folder that gains two or three files per branch never warns: `ui/src/app/screens/today/` reached 18 entries against a limit of 7. The architecture document meanwhile describes an absolute limit ("a folder past its limit groups its files by sub-concern").
4. **No rule says when the refactor happens.** A split is usually discovered mid-implementation. Today an agent either games the limit, does an unasked refactor inside the feature, or halts. Postponing it as a separate ticket merges worse code to main; folding it in unannounced mixes a move with a feature in one diff.

### What to change

- **Prerequisite refactor when the ticket crosses the line** (`reference/implement.md`, Re-planning). When the Issue's own change pushes a file or folder over its limit, the Batch adds a refactor Issue with `seed.mjs new-issue --blocks <current>`, does it first as a pure move (no behaviour change, existing tests unchanged, its own commit and close), then continues the feature. This needs no permission: the work exists only because of the spec. When the split needs a design choice the conventions leave open (which sub-concern, which name), it is a stop under the existing stop condition.
- **Postpone when the limit was already crossed** (`.claude/rules/seedling.md`, findings). A file or folder over its limit before the Issue began is pre-existing: suggest a split Issue in the end report, add only the minimum to it, and never reformat or shuffle code to meet the limit.
- **A blocking Standards rule against gaming** (`reference/review-standards.md`). "Never reformat, collapse or shuttle code to satisfy a size limit." A diff that does so is blocking, quoting this rule, and its fix verdict is fixed in advance: revert the gaming edit and apply the prerequisite-refactor rule.
- **The Lesson sweep rejects gaming recipes** (`reference/remember.md`, capture-worthiness test). A lesson whose Do satisfies a check without fixing its cause fails the test; the sweep writes the refactor route instead.
- **`check-structure` warns on absolute size** (`gate/structure/structure.mjs`). Warn when a branch adds a file to a folder whose total entries after the branch exceed the limit, not only when the branch's own additions do. Keep it a warning: the routing above decides what happens next.

## Acceptance criteria

- [ ] `implement.md` Re-planning states the prerequisite-refactor rule: the trigger (this Issue's change crosses a size limit), `new-issue --blocks`, a pure move closed before the feature continues, and the stop when the split needs a design choice.
- [ ] `seedling.md`'s findings section routes a size limit crossed before the Issue to a suggested split Issue, and forbids reformatting or moving code to meet a limit.
- [ ] `review-standards.md` holds the anti-gaming rule as a documented standard a blocking finding can quote, with its fixed fix verdict.
- [ ] `remember.md`'s capture-worthiness test rejects a lesson whose Do satisfies a check without fixing its cause.
- [ ] `check-structure` warns when a branch adds a file to a folder whose total exceeds its limit; a test covers a folder that grows by one file per branch past the limit.
- [ ] The architecture-document guidance says a size warning is resolved by a split, never by reformatting.
