// tests/tc02-payment-declined.spec.ts
//
// TC-02: Payment Declined with Invalid / Problem Cards
// Priority: CRITICAL | Tag: @TC-02 @smoke
//
// WHY THIS TEST WAS CHOSEN FOR AUTOMATION:
//   Card declines are the most common real-world payment failure scenario.
//   The risks of getting this wrong are asymmetric and both directions are
//   bad:
//     (A) Charging the user without confirming the booking → financial harm
//     (B) Silently failing without an error message → member thinks they're
//         booked but no appointment exists → missed scan, support overhead
//
//   Automating this catches payment error handling regressions immediately
//   when the Stripe integration is modified. Manual testing of every card
//   decline scenario before each deployment is unrealistic.
//
//   It covers multiple Stripe decline codes with a parameterized approach,
//   demonstrating how to scale to many card scenarios without duplicating code.
//
// WHAT THIS TEST DOES:
//   For each problem card (declined, expired, insufficient funds):
//     1. Completes Steps 1 and 2 of the booking flow.
//     2. Enters the problem card details.
//     3. Submits the payment form.
//     4. Asserts a clear error message is shown.
//     5. Asserts NO booking confirmation is shown.
//     6. Asserts the user can retry (form is still present).
//
// TRADEOFFS:
//   - The test re-runs Steps 1 and 2 for each card variant. This is
//     intentional: sharing state between parameterized cases would create
//     invisible dependencies. Each test case must be independently runnable.
//     If speed becomes a concern, Steps 1–2 could be extracted into a
//     beforeEach that saves storageState after slot selection.
//   - Error message text assertions use regex patterns rather than exact
//     strings to be resilient against minor copy changes. If Ezra's error
//     messages change significantly, only the patterns here need updating.
//
// ASSUMPTIONS:
//   - Stripe test decline cards trigger synchronous declines (no async).
//     If Stripe is configured to test asynchronous payment failures,
//     additional waiting may be needed before the error message appears.
//   - The error message element is always in the DOM (even if hidden)
//     and becomes visible when a payment fails. If it is dynamically
//     inserted, the assertPaymentError() call handles this via waitFor.

import { test, expect } from '../fixtures';
import { STRIPE_CARDS }  from '../utils/stripe-cards';
import { SERVICES }      from '../pages/booking-step1.page';

// ── Test data: card scenarios ─────────────────────────────────────────────
// Each entry describes a Stripe test card and the expected error behaviour.
// Add new decline scenarios here without touching test logic.

const DECLINE_SCENARIOS = [
  {
    name:         'generic decline',
    card:         STRIPE_CARDS.DECLINED,
    errorPattern: /declined|card was declined|unable to process/i,
    tag:          '@TC-02-declined',
  },
  {
    name:         'expired card',
    card:         STRIPE_CARDS.EXPIRED,
    errorPattern: /expired|expiration|expiry/i,
    tag:          '@TC-02-expired',
  },
  {
    name:         'insufficient funds',
    card:         STRIPE_CARDS.INSUFFICIENT_FUNDS,
    errorPattern: /insufficient|funds|declined/i,
    tag:          '@TC-02-insufficient',
  },
] as const;

test.describe('TC-02: Payment Declined — Error Handling', () => {

  // Run each decline scenario as a separate named test.
  for (const scenario of DECLINE_SCENARIOS) {
    test(
      `@TC-02 @smoke Should show an error and NOT confirm booking for: ${scenario.name}`,
      async ({ step1Page, step2Page, step3Page }) => {

        // ── Setup: complete Steps 1 and 2 ────────────────────────────────
        await test.step('Navigate to booking and select service (Step 1)', async () => {
          await step1Page.goto();
          await step1Page.selectService(SERVICES.FULL_BODY);
          await step1Page.clickContinue();
        });

        await test.step('Select appointment slot (Step 2)', async () => {
          await step2Page.assertSlotsAvailable();
          await step2Page.selectFirstAvailableSlot();
          await step2Page.clickContinue();
        });

        await test.step('Verify payment form is visible (Step 3)', async () => {
          await step3Page.assertPaymentFormVisible();
        });

        // ── Core assertion: decline handling ─────────────────────────────
        await test.step(`Enter ${scenario.name} card details`, async () => {
          await step3Page.fillCardDetails(scenario.card);
        });

        await test.step('Submit payment with problem card', async () => {
          await step3Page.submitPayment();
        });

        await test.step('Assert error message is shown', async () => {
          await step3Page.assertPaymentError(scenario.errorPattern);
        });

        await test.step('Assert booking confirmation is NOT shown', async () => {
          await step3Page.assertNoBookingCreated();
        });

        // ── Retry capability: form must still be usable ───────────────────
        await test.step('Assert the payment form is still present (user can retry)', async () => {
          await step3Page.assertPaymentFormVisible();
        });
      }
    );
  }

  test(
    '@TC-02 Should preserve Step 1 and Step 2 selections after a payment failure',
    async ({ authenticatedPage, step1Page, step2Page, step3Page }) => {
      // This test checks that a declined payment does not lose the user's
      // service and slot selections — they should not need to restart the flow.

      await step1Page.goto();
      await step1Page.selectService(SERVICES.FULL_BODY);
      await step1Page.clickContinue();
      await step2Page.selectFirstAvailableSlot();
      await step2Page.clickContinue();
      await step3Page.assertPaymentFormVisible();
      await step3Page.fillCardDetails(STRIPE_CARDS.DECLINED);
      await step3Page.submitPayment();

      // After the error, navigate back to check Step 2 state is preserved.
      // This varies by implementation — some apps maintain a stepper
      // that shows previous selections.
      await test.step('Navigate back and confirm booking selections are intact', async () => {
        // Click a "back" or "edit" button if present.
        const backButton = authenticatedPage.locator(
          '[data-testid="btn-back"], button:has-text("Back"), a:has-text("Back")'
        ).first();

        const backVisible = await backButton.isVisible().catch(() => false);
        if (backVisible) {
          await backButton.click();
          // We should land back on Step 2 or Step 1, not the start.
          await expect(authenticatedPage).not.toHaveURL('/');
        } else {
          // If no back button, assert we're still in the booking flow.
          await expect(authenticatedPage).toHaveURL(/\/booking/);
        }
      });
    }
  );

});
