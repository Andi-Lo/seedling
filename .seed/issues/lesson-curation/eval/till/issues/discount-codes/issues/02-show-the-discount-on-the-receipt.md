---
Title: Show the discount on the receipt
Status: ready-for-agent
Blocked by: 01
---

## What to build

The spec's "The receipt" section: `formatReceipt` in a new `src/receipt.mjs` lists the items, the subtotal, the discount line from `applyCodes`, and the total.

## Acceptance criteria

- [ ] `src/receipt.mjs` exports `formatReceipt(items, codes, today)`, returning the receipt as an array of lines.
- [ ] The discount line reads `Discount (<CODE>)` with a minus sign and appears only when a code was applied.
- [ ] A refused code does not appear on the receipt.
- [ ] Amounts format through the money module the order confirmation email uses.
- [ ] `test/receipt.test.mjs` covers each criterion above.
