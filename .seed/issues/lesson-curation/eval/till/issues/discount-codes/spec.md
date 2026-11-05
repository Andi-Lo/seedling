---
State: effort
---

## Problem Statement

The shop hands out discount codes in newsletters and on parcel inserts, but the checkout cannot take them. Support staff apply codes by hand after the order, which costs a refund per order and gets the amount wrong about once a week. Customers who type a code and see no change abandon the cart.

## Solution

The checkout takes the codes a customer enters, applies the right discount to the subtotal, and says why any code it did not use was refused. The receipt shows the discount as its own line.

## User Stories

1. As a customer, I want to type a code in any letter case, so that `save10` works as well as `SAVE10`.
2. As a customer, I want an expired code refused with a reason, so that I know why my total did not change.
3. As a customer, I want a mistyped code refused with a reason, so that I can correct it.
4. As a customer, I want to see which code was used when I entered several, so that I am not surprised at payment.
5. As the shop, I want codes never to combine, so that a newsletter code and a parcel code cannot stack into a loss.
6. As the shop, I want the total never to go below zero, so that a large code on a small order cannot produce a credit.
7. As a customer, I want the receipt to list the discount on its own line, so that I can check it.
8. As support staff, I want every refusal to carry a stable reason, so that I can answer a customer's question from the order record.

## Implementation Decisions

### The code catalog

- `src/codes.mjs` holds the catalog as `CODES`, one record per code: `code`, either `percentOff` or `amountOffCents`, and `expires`.
- A code's `expires` date is inclusive: a code expiring on `2027-06-30` still works on that day.
- The catalog stays a plain array. Loading it from the shop's admin is a later feature.

### Discount codes

`applyCodes` in `src/discounts.mjs` takes the subtotal in cents, the codes the customer entered, and today's date as `YYYY-MM-DD`. It returns `{ totalCents, applied, refused }`: `applied` is the code that was used, or `null`, and `refused` lists `{ code, reason }` for every entered code it did not use, in the order entered.

- **Matching.** A code matches the catalog case-insensitively, after trimming surrounding whitespace: `save10` is `SAVE10`.
- **Refusals.** A code past its `expires` date is refused with reason `expired`, and a code not in the catalog with reason `unknown`. A refused code changes nothing.
- **One code per order.** Codes never combine. When the customer enters several valid codes, only the one giving the largest discount applies, and every other valid code is refused with reason `not combinable`.
- **Floor.** The total never drops below zero: a discount larger than the subtotal brings the total to `0`.

### Percent rounding

- A percent discount is computed on the subtotal in cents and rounds half up to the whole cent: 15% of 1,999 cents is 299.85, so 300 cents off.
- An amount discount needs no rounding.

### The receipt

- The receipt lists each item, then the subtotal, then the discount as `Discount (<CODE>)` with a minus sign, then the total.
- A refused code does not appear on the receipt.
- Formatting cents as euros is shared with the order confirmation email and lives in its own module.

### What the checkout shows

- Beside the code field, the checkout shows the applied code and each refusal's reason in plain words: `expired` reads "This code has expired", `unknown` reads "We don't recognise this code", and `not combinable` reads "Only one code can be used per order".
- The checkout calls `applyCodes` again whenever a code is added or removed; the function holds no state.

## Testing Decisions

- Each module gets a test file beside the existing ones under `test/`, using Node's built-in runner.
- Tests call the exported functions and check their return values; they never reach into module internals.
- Dates are passed in, never read from the clock, so tests do not depend on the day they run.

## Out of Scope

- Codes limited to certain products or customers.
- Free shipping codes.
- Loading the catalog from the shop's admin.
- The checkout page itself; this feature delivers the functions it calls.

## Further Notes

- The catalog's `SPRING20` has already expired and stays in the catalog so support can explain refusals of it.
