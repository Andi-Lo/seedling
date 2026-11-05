/**
 * Sums a cart's line items into a subtotal in cents. Each item is `{ sku, unitCents, quantity }`;
 * a quantity below 1 or a non-integer price is refused rather than rounded.
 */
export function subtotalCents(items) {
  let total = 0;
  for (const { sku, unitCents, quantity } of items) {
    if (!Number.isInteger(unitCents) || unitCents < 0) {
      throw new RangeError(`${sku}: unitCents must be a non-negative integer`);
    }
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new RangeError(`${sku}: quantity must be a positive integer`);
    }
    total += unitCents * quantity;
  }
  return total;
}
