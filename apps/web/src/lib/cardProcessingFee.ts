/**
 * Estimated Stripe card processing cost passed on to the payer (NZD).
 * Defaults match typical NZ online card pricing. The API charges the card with the same formula,
 * using STRIPE_CARD_FEE_PERCENT / STRIPE_CARD_FEE_FIXED (keep them in step with these).
 */
export const DEFAULT_STRIPE_CARD_FEE_PERCENT = 0.029;
export const DEFAULT_STRIPE_CARD_FEE_FIXED_NZD = 0.3;

/** Total charged for card checkout: (per-person price × seats) + % + fixed (same formula as the API's checkout endpoint). */
export function cardCheckoutTotalFromBaseAmount(base: number): number {
  if (!Number.isFinite(base) || base <= 0) return 0;
  // Whole numbers only, so it rounds half-up exactly like the API's BigDecimal maths. Plain decimals
  // showed 1c less than the card was charged at some prices (e.g. $5 showed $5.44, charged $5.45).
  const cents = Math.round(base * 100);
  const ppm = Math.round(DEFAULT_STRIPE_CARD_FEE_PERCENT * 1_000_000);
  const fixedCents = Math.round(DEFAULT_STRIPE_CARD_FEE_FIXED_NZD * 100);
  const microCents = cents * (1_000_000 + ppm) + fixedCents * 1_000_000;
  return Math.floor((microCents + 500_000) / 1_000_000) / 100;
}

export function formatNzd(amount: number): string {
  return new Intl.NumberFormat("en-NZ", {
    style: "currency",
    currency: "NZD",
    minimumFractionDigits: 2,
  }).format(amount);
}
