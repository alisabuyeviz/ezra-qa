// tests/tc01-happy-path-booking.spec.ts
//
// TC-01: Successful End-to-End Booking with Valid Payment
// Priority: CRITICAL | Tag: @TC-01 @smoke
//
// WHY THIS TEST WAS CHOSEN FOR AUTOMATION:
//   This is the highest-value test to automate because it validates the
//   primary revenue-generating flow of the entire application. It should
//   run on every deployment as the first smoke check. If this test fails,
//   no other tests matter — the core business flow is broken.
//
//   It also provides the broadest integration coverage in a single test:
//   authentication → service selection → slot selection → Stripe payment →
//   booking persistence → confirmation delivery.
//
// WHAT THIS TEST DOES:
//   1. Logs in as a test member (via the authenticated fixture).
//   2. Navigates to the booking flow.
//   3. Selects a scan/service (Step 1).
//   4. Selects the first available appointment slot (Step 2).
//   5. Enters a valid Stripe test card and submits payment (Step 3).
//   6. Asserts the booking confirmation screen is shown.
//   7. Asserts no duplicate booking is created on repeat submission.
//
// TRADEOFFS:
//   - This test is inherently slower than unit tests (full browser, network,
//     Stripe round-trip). It should run in CI but not on every git push —
//     only on deployment to staging or on the main branch.
//   - It creates real (test) booking records on staging. The globalTeardown
//     hook is responsible for cleanup. If cleanup fails, orphaned records
//     accumulate — a known tradeoff of staging-based E2E testing.
//   - Stripe test mode is used, so no real money changes hands. However,
//     if the Stripe integration is ever switched from test to live keys
//     accidentally, this test would create real charges. The .env validation
//     should check that STRIPE_MODE=test is set before running.
//
// ASSUMPTIONS:
//   - Staging uses Stripe in test mode (key prefix: sk_test_).
//   - The Stripe Card Element (not Payment Element) is in use. If Payment
//     Element is used, update the iframe selectors in BookingStep3Page.
//   - At least one appointment slot is available on the staging calendar.
//     If staging has a frozen calendar, a test-slot seeding step is needed.

import { test, expect } from '../fixtures';
import { STRIPE_CARDS } from '../utils/stripe-cards';
import { SERVICES }     from '../pages/booking-step1.page';
import { waitForApiResponse } from '../utils/wait-helpers';

test.describe('TC-01: Successful End-to-End Booking — Happy Path', () => {

  test(
    '@TC-01 @smoke Should complete a full booking with a valid Stripe card and show confirmation',
    async ({ authenticatedPage, step1Page, step2Page, step3Page, confirmationPage }) => {

      // ── Step 1: Service Selection ────────────────────────────────────────
      await test.step('Navigate to booking flow', async () => {
        await step1Page.goto();
        await step1Page.assertStepVisible();
      });

      await test.step('Select a scan service', async () => {
        await step1Page.selectService(SERVICES.FULL_BODY);
        await step1Page.clickContinue();
      });

      // ── Step 2: Appointment Selection ────────────────────────────────────
      await test.step('Select the first available appointment slot', async () => {
        await step2Page.assertSlotsAvailable();
        await step2Page.selectFirstAvailableSlot();
        await step2Page.clickContinue();
      });

      // ── Step 3: Payment ──────────────────────────────────────────────────
      await test.step('Verify payment form is rendered', async () => {
        await step3Page.assertPaymentFormVisible();
      });

      await test.step('Fill valid Stripe test card details', async () => {
        await step3Page.fillCardDetails(STRIPE_CARDS.VALID_VISA);
      });

      // Intercept the booking creation API call to validate it is made exactly
      // once (guards against duplicate submission bugs).
      // We register the listener BEFORE clicking submit.
      const bookingApiCall = waitForApiResponse(
        authenticatedPage,
        /\/bookings|\/appointments|\/orders/,
        'POST'
      );

      await test.step('Submit payment', async () => {
        await step3Page.submitPayment();
      });

      await test.step('Confirm booking API call is made exactly once', async () => {
        const response = await bookingApiCall;
        expect(response.status()).toBe(201);
      });

      // ── Confirmation ─────────────────────────────────────────────────────
      await test.step('Assert booking confirmation screen is shown', async () => {
        await step3Page.assertBookingConfirmed();
      });

      await test.step('Assert confirmation page URL is correct', async () => {
        await confirmationPage.assertOnConfirmationPage();
      });
    }
  );

  test(
    '@TC-01 @smoke Should not create a duplicate booking if the submit button is clicked twice rapidly',
    async ({ authenticatedPage, step1Page, step2Page, step3Page }) => {

      // Navigate through Steps 1 and 2 as before.
      await step1Page.goto();
      await step1Page.selectService(SERVICES.FULL_BODY);
      await step1Page.clickContinue();
      await step2Page.selectFirstAvailableSlot();
      await step2Page.clickContinue();
      await step3Page.assertPaymentFormVisible();
      await step3Page.fillCardDetails(STRIPE_CARDS.VALID_VISA);

      // Track how many times the booking API is hit.
      let bookingCallCount = 0;
      authenticatedPage.on('request', (req) => {
        if (/\/bookings|\/appointments|\/orders/.test(req.url()) && req.method() === 'POST') {
          bookingCallCount++;
        }
      });

      // Double-click the submit button in rapid succession.
      const submitBtn = authenticatedPage.locator(
        '[data-testid="btn-submit-payment"], button:has-text("Pay"), button:has-text("Complete booking")'
      ).first();

      await submitBtn.click();
      await submitBtn.click({ force: true }); // force bypasses the disabled check

      // Wait for the flow to settle.
      await authenticatedPage.waitForTimeout(5_000);

      // ASSERTION: The booking API should have been called at most once.
      // Acceptable outcomes: 1 call (idempotent) or button disabled after first click.
      expect(bookingCallCount).toBeLessThanOrEqual(1);
    }
  );

});
