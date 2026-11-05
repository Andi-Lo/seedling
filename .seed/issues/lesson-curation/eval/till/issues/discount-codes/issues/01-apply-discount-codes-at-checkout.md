---
Title: Apply discount codes at checkout
Status: ready-for-agent
Blocked by: none
---

## What to build

The spec's "Discount codes" section, with its "Percent rounding" rule: `applyCodes` in a new `src/discounts.mjs`, reading the catalog in `src/codes.mjs`. The receipt line is Issue 02.

## Acceptance criteria

- [ ] `src/discounts.mjs` exports `applyCodes(subtotalCents, codes, today)`, returning `{ totalCents, applied, refused }` as the spec describes.
- [ ] A code matches case-insensitively and ignores surrounding whitespace.
- [ ] An expired code is refused with reason `expired`, and a code not in the catalog with reason `unknown`; neither changes the total.
- [ ] A code's expiry date is inclusive.
- [ ] A percent discount rounds half up to the whole cent.
- [ ] The total never drops below zero.
- [ ] `test/discounts.test.mjs` covers each criterion above.
- [ ] The README's usage section shows a call to `applyCodes`.
