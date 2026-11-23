---
Title: Stop agents from gaming size limits, and route size warnings to a refactor
Status: done
Blocked by: none
---

## What to build

Size limits are meant to trigger a refactor. In consumer projects agents treat them as a number to get under, and the harness has no rule that says what to do instead. Hints that only make a problem visible get ignored; the fix is a rule an agent must act on, with a fixed outcome, as the review's verdicts are.

The harness owns one size limit: files per folder, under `structure` in `.seed/config.json`, checked by `seed.mjs check-structure`. A project's own size tooling, such as ESLint `max-lines`, is the consumer's concern.

### Observed failures (consumer project easy-crit, progression Batches #03 to #06)

1. **Reformatting to fit a limit.** Agents cleared an ESLint `max-lines` warning by collapsing a five-line call into two lines (`src/app/today/rider-status.ts`, three Batches in a row), wrote functions on two lines, or moved code out of a file and back in. The design pressure the warning signals was never addressed.
2. **The Lesson sweep recorded the gaming as a recipe.** Lesson `bbe248b7` reads "free a line elsewhere in the same change (merge a wrapped call, move a helper out)". The capture test passed a Do that satisfies a check without fixing its cause, so every later session is told to game the limit.
3. **`check-structure` misses slow growth.** It counts only the files a branch adds to a folder (`addedPerFolder` in `structure.mjs`). A folder that gains two or three files per branch never warns: `ui/src/app/screens/today/` reached 18 entries against a limit of 7. The architecture document meanwhile describes an absolute limit ("a folder past its limit groups its files by sub-concern").
4. **No rule says when the split happens.** A split usually turns up mid-implementation. An agent either games the limit, does an unannounced refactor inside the feature, or halts.

### What to change

- **A split this Issue causes belongs to this Issue** (`reference/implement.md`, Re-planning). When the Issue's own change takes a folder past its limit, the problem would not exist without the Issue, so the counterfactual test keeps the split inside it and opens nothing. A separate refactor Issue cannot run mid-claim: a session holds one claim at a time (ADR 0016), and `seed.mjs close` withholds every path dirty before its claim. When the crossing is foreseeable before coding, the move goes first: no behaviour change, test assertions unchanged, only import paths moving. Built names the split, so the Batch review can confirm the move changed no behaviour. When the split needs a design choice the conventions leave open (which sub-concern, which name), it is a stop under the existing stop condition.
- **A folder already over its limit is pre-existing** (`.claude/rules/seedling.md`, findings). Suggest a split Issue in the end report, add only what the Issue needs, and never reformat or shuffle files to meet the limit.
- **`check-structure` judges a folder by its total, against the merge-base** (`scripts/gate/structure/structure.mjs`, `check-structure.mjs`). For each folder the branch adds a file to, it counts direct entries, files and subfolders alike, so grouping by sub-concern lowers the count. A folder at or under its limit at the merge-base and over it at HEAD is a **warning**, which blocks landing as ADR 0016 states. A folder already over at the merge-base prints a **note**: advisory, and the end report suggests a split Issue for it. `reference/review.md` step 5 and the close bullet in `docs/issue-tracker.md` say a note never blocks.
- **A blocking baseline rule against gaming** (`reference/review-standards.md`). "Never reformat, collapse or shuttle code, nor add a `structure` exemption the user did not ask for, to satisfy a size limit." It sits beside the comment baseline and blocks like it, whatever tool set the limit: the gaming shows in the diff. Its fix verdict is fixed: revert the gaming edit and split per the rule above.
- **The Lesson sweep rejects gaming recipes** (`reference/remember.md`, capture-worthiness test). A lesson whose Do satisfies a check without fixing its cause fails the test; the sweep records the split route instead.
- **The Structural Conventions template says how a warning resolves** (`reference/document-architecture.md`). A structural warning is resolved by a split, never by reformatting or an unasked exemption.

### Out of scope

- A project's own size tooling (ESLint `max-lines` and the like): its limits, messages and configuration.
- Retiring lesson `bbe248b7`, which lives in easy-crit's memory log.

## Acceptance criteria

- [x] `implement.md` Re-planning states that a folder this Issue takes past its limit is split inside the Issue, opening no new Issue; the move goes first when foreseeable; Built names the split; and a split needing a design choice the conventions leave open is a stop.
- [x] `seedling.md`'s findings section routes a folder over its limit before the Issue to a suggested split Issue, and forbids reformatting or moving code to meet a limit.
- [x] `check-structure` counts a folder's direct entries at the merge-base and at HEAD, warns on a folder the branch takes past its limit, and prints a note for a folder already over; a test covers a folder that grows by one file per branch, warning on the branch that crosses the limit and noting on the next.
- [x] `review.md` step 5 and `issue-tracker.md`'s close bullet say a warning blocks and a note never does.
- [x] `review-standards.md` holds the anti-gaming rule, unasked exemptions included, as a blocking baseline a finding can quote, with its fixed fix verdict.
- [x] `remember.md`'s capture-worthiness test rejects a lesson whose Do satisfies a check without fixing its cause.
- [x] The Structural Conventions template in `document-architecture.md` says a structural warning is resolved by a split, never by reformatting or an unasked exemption.

## Built

- No new files. `structuralFindings()` in `scripts/gate/structure/structure.mjs` returns `{ warnings, notes }`; it takes `baseEntries(folder)` (a folder's direct entries at the merge-base) and `exists(path)` as callbacks, so the module stays pure. A folder's count after the branch is its merge-base entries plus the first path segment of each file added beneath it, kept only if on disk, so a split into subfolders lowers it and a deletion drops out.
- Placement decision: only folders the branch adds a file directly to are judged; a parent that gains a new subfolder is not. A note never sets the exit code.
- `check-structure.mjs` lists base entries with `git ls-tree -z --name-only <merge-base> -- <folder>/`, one folder at a time, and prints `structure warning:` and `structure note:` lines, each kind with its own closing instruction.
- The size-limit rule lives in `review-standards.md` (`## Size-limit rule`, Standards item (d)); `review.md`'s Severity list names it as quotable Standards evidence.
- The findings rule's source is `docs/instructions.md`; `.claude/rules/seedling.md` is regenerated from it by `seed.mjs rules`.
- Kept current with the check: `ARCHITECTURE.md` Structural Conventions and `reference/architecture.md`'s Flat dumps line describe the entry count; `implement.md` step 7 carries a note to the end report.
- Lesson 8ef6a133 applied: `scripts/lib/*-presence.test.mjs` and `rules.test.mjs` pass (93 of 93) after the doc rewording; `bin/sync.integration.test.mjs` renders seedling.md from its source rather than pinning text.
- Lesson 9b444efc applied: the added lines' only hits for the transition words are "Restructure now" and "on disk now", both runtime state.
- Lesson 0c669153 applied: the new git read is narrowed to one folder's direct entries, bounded by that folder rather than the repo; it passes no `maxBuffer` and no test feeds it 1 MB, since its output cannot approach the limit.

## Trackbacks

- The first run of the new "groups an over-limit folder into subfolders" test failed in its own setup: `git mv` refuses a destination folder that does not exist, so the test creates `reads/` and `writes/` first.
- The first `seed.mjs close` refused: the Built section's edit had matched two places in the Issue and was not applied.
