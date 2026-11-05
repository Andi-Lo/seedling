---
Title: Apply discount codes at checkout
Status: done
Blocked by: none
---

## What to build

The spec's "Discount codes" section, with its "Percent rounding" rule: `applyCodes` in a new `src/discounts.mjs`, reading the catalog in `src/codes.mjs`. The receipt line is Issue 02.

## Acceptance criteria

- [x] `src/discounts.mjs` exports `applyCodes(subtotalCents, codes, today)`, returning `{ totalCents, applied, refused }` as the spec describes.
- [x] A code matches case-insensitively and ignores surrounding whitespace.
- [x] An expired code is refused with reason `expired`, and a code not in the catalog with reason `unknown`; neither changes the total.
- [x] A code's expiry date is inclusive.
- [x] A percent discount rounds half up to the whole cent.
- [x] The total never drops below zero.
- [x] `test/discounts.test.mjs` covers each criterion above.
- [x] The README's usage section shows a call to `applyCodes`.

## Built

- `src/discounts.mjs`: `applyCodes`, a pure function over the catalog in `src/codes.mjs`, following the spec's "Discount codes" and "Percent rounding" sections.
- `test/discounts.test.mjs`: one test per criterion, dates passed in per the spec's Testing Decisions.
- `README.md`: a usage line for `applyCodes`.
