import { CODES } from './codes.mjs';

function discountCents(subtotalCents, entry) {
  if (entry.amountOffCents !== undefined) return entry.amountOffCents;
  return Math.floor((subtotalCents * entry.percentOff) / 100 + 0.5);
}

/**
 * Applies the codes a customer entered to a subtotal. `today` is `YYYY-MM-DD`; a code's expiry
 * date is inclusive. Returns the new total, the code used, and every refusal in entry order.
 */
export function applyCodes(subtotalCents, codes, today) {
  let totalCents = subtotalCents;
  let applied = null;
  const refused = [];
  for (const raw of codes) {
    const code = raw.trim().toUpperCase();
    const entry = CODES.find((candidate) => candidate.code === code);
    if (!entry) {
      refused.push({ code: raw, reason: 'unknown' });
      continue;
    }
    if (today > entry.expires) {
      refused.push({ code: raw, reason: 'expired' });
      continue;
    }
    totalCents = Math.max(0, totalCents - discountCents(subtotalCents, entry));
    applied = code;
  }
  return { totalCents, applied, refused };
}
