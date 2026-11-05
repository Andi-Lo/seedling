import { CODES } from './codes.mjs';

function discountCents(subtotalCents, entry) {
  if (entry.amountOffCents !== undefined) return entry.amountOffCents;
  return Math.floor((subtotalCents * entry.percentOff) / 100 + 0.5);
}

/**
 * Applies the codes a customer entered to a subtotal. `today` is `YYYY-MM-DD`; a code's expiry
 * date is inclusive. Codes never combine: the valid code with the largest discount applies, and
 * every other valid code is refused as `not combinable`. Refusals keep the entry order.
 */
export function applyCodes(subtotalCents, codes, today) {
  const checked = codes.map((raw) => {
    const code = raw.trim().toUpperCase();
    const entry = CODES.find((candidate) => candidate.code === code);
    if (!entry) return { raw, reason: 'unknown' };
    if (today > entry.expires) return { raw, reason: 'expired' };
    return { raw, code, discount: discountCents(subtotalCents, entry) };
  });

  const best = checked
    .filter((item) => item.reason === undefined)
    .reduce((top, item) => (top === null || item.discount > top.discount ? item : top), null);

  const refused = checked
    .filter((item) => item !== best)
    .map((item) => ({ code: item.raw, reason: item.reason ?? 'not combinable' }));

  return {
    totalCents: best === null ? subtotalCents : Math.max(0, subtotalCents - best.discount),
    applied: best === null ? null : best.code,
    refused,
  };
}
