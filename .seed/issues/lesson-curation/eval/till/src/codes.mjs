/**
 * The discount codes the shop has issued. A code takes either `percentOff` or `amountOffCents`,
 * never both, and stops working after its `expires` date (an ISO `YYYY-MM-DD`, inclusive).
 */
export const CODES = [
  { code: 'SAVE10', percentOff: 10, expires: '2027-06-30' },
  { code: 'TAKE5', amountOffCents: 500, expires: '2027-06-30' },
  { code: 'WELCOME15', percentOff: 15, expires: '2027-12-31' },
  { code: 'SPRING20', percentOff: 20, expires: '2026-05-31' },
];
