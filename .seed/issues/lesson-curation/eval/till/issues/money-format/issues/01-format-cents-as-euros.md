---
Title: Format cents as euros
Status: ready-for-agent
Blocked by: none
---

## What to build

`formatCents` in a new `src/money.mjs`: the one place an amount in cents becomes the text a customer reads. The receipt and the order confirmation email both call it.

## Acceptance criteria

- [ ] `src/money.mjs` exports `formatCents(cents)`, returning a string such as `€12.34`.
- [ ] An amount under one euro keeps its leading zero: 5 cents is `€0.05`.
- [ ] A negative amount puts the minus sign before the euro sign: -250 cents is `-€2.50`.
- [ ] Thousands group with a comma: 123456 cents is `€1,234.56`.
- [ ] A non-integer argument throws a `TypeError`.
- [ ] `test/money.test.mjs` covers each criterion above.
