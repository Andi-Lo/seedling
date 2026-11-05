---
Title: Every lesson takes the When / Do / Check / Because shape
Status: ready-for-agent
Blocked by: none
---

## What to build

The spec's "The lesson shape" and "Writing rules in `/seed remember`" (user stories 1–10, and the shape half of 32): the rules an agent writes to, and the refusal that holds them.

What the spec does not say:

- **Export the shape check as one pure function.** Issue 04's legacy-shape flag reuses it, so the rule lives in one place.
- **Gate it the way the content cap is gated,** on a committed baseline. A `local` log is untracked, has no baseline, and would otherwise re-check every legacy line on every turn.
- **`agent-memory/23`'s essay route lands here,** as the "Essays are docs" rule.

## Acceptance criteria

- [ ] `seed.mjs remember` refuses a lesson or supersede whose `content` lacks `When:`, `Do:`, `Check:`, and `Because:` in that order, each followed by text, and names the first missing label; tombstones are unaffected.
- [ ] `seed.mjs validate-memory` fails a newly added shapeless line, passes a committed legacy line, and passes an untracked `local` log of legacy lines.
- [ ] `/seed remember` step 3 carries the four labels, each writing rule with a failing and a passing example, the missing-step words, the backticked-path rule, the self-test, the essay route, and the spec-section lesson as its worked example.
- [ ] `/seed remember` step 1's "Actionable" test reads: you can write a Do and a Check.
- [ ] The memory harness doc's Schema and Writing sections describe the shape and point at step 3 instead of restating its rules.
- [ ] Unit tests cover the shape rule and its gating; a presence test anchors step 3's rules to its section.
