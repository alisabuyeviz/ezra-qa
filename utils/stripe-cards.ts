// utils/stripe-cards.ts
// Stripe test card numbers used across the payment test cases.
// Centralised here so a card number change is a single-line edit.
// All cards are from the official Stripe testing docs:
// https://docs.stripe.com/testing
//
// IMPORTANT: These are test-mode card numbers only. They will never
// result in real charges and must never be used in production environments.

export const STRIPE_CARDS = {
  /** Standard Visa — succeeds immediately, no authentication required. */
  VALID_VISA: {
    number:  '4242 4242 4242 4242',
    expiry:  '12/34',
    cvc:     '123',
    zip:     '10001',
  },

  /** Always declined by the card issuer. */
  DECLINED: {
    number:  '4000 0000 0000 0002',
    expiry:  '12/34',
    cvc:     '123',
    zip:     '10001',
  },

  /** Requires 3D Secure authentication challenge. */
  THREE_D_SECURE: {
    number:  '4000 0025 0000 3155',
    expiry:  '12/34',
    cvc:     '123',
    zip:     '10001',
  },

  /** Card is expired. */
  EXPIRED: {
    number:  '4000 0000 0000 0069',
    expiry:  '12/23', // Intentionally past date
    cvc:     '123',
    zip:     '10001',
  },

  /** Insufficient funds. */
  INSUFFICIENT_FUNDS: {
    number:  '4000 0000 0000 9995',
    expiry:  '12/34',
    cvc:     '123',
    zip:     '10001',
  },
} as const;

export type StripeCard = typeof STRIPE_CARDS[keyof typeof STRIPE_CARDS];
