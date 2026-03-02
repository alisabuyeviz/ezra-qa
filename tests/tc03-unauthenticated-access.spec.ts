// tests/tc03-unauthenticated-access.spec.ts
//
// TC-03: Unauthenticated User Cannot Access Booking Flow
// Priority: CRITICAL | Tag: @TC-03 @smoke @security
//
// WHY THIS TEST WAS CHOSEN FOR AUTOMATION:
//   Authentication gating is a security control — not just a UX feature.
//   In a healthcare-adjacent product, an unauthenticated user accessing the
//   booking flow could:
//     (A) See appointment availability that should be member-only
//     (B) Initiate a booking without a billing identity, creating orphaned records
//     (C) Access pre-filled personal data if the app caches it across sessions
//
//   This test is ideal for automation because:
//     1. It is trivially reproducible (clear cookies → hit URL → assert redirect).
//     2. It must pass on EVERY deployment — auth regressions have historically
//        been introduced by middleware refactors or SPA route guard changes.
//     3. It doubles as a "deep link preservation" test — a critical conversion
//        UX metric. Users arriving from email campaigns must land back at
//        their booking context after logging in.
//
// WHAT THIS TEST DOES:
//   1. Attempts to access the booking flow without authentication.
//   2. Asserts a redirect to the sign-in page occurs.
//   3. Logs in from the redirected sign-in page.
//   4. Asserts the user is returned to the booking context (deep link preserved).
//   5. Tests direct URL manipulation to each booking sub-route.
//   6. Tests that API calls without auth tokens return 401.
//
// TRADEOFFS:
//   - "Deep link preservation" (test 2) is dependent on the app storing the
//     intended destination before redirecting. If Ezra uses a `?redirect=`
//     query parameter or localStorage for this, the implementation detail
//     doesn't affect this test — we only care about the end behaviour.
//   - We use the `unauthenticatedPage` fixture (clean context, no cookies)
//     rather than simply logging out, because logout flows can have race
//     conditions. A clean context is the most reliable way to simulate a
//     truly unauthenticated state.
//
// ASSUMPTIONS:
//   - The booking flow requires authentication. Some booking flows allow a
//     "guest checkout" path — if Ezra adds this, the test must be updated
//     to assert that guest checkout still doesn't expose other members' data.
//   - The sign-in page URL contains '/sign-in'.
//   - After login, the app redirects to the original URL. If it always
//     redirects to a dashboard, the deep-link assertion should be adjusted.

import { test, expect } from '../fixtures';
import { SignInPage }       from '../pages/sign-in.page';
import { BookingStep1Page } from '../pages/booking-step1.page';

// Booking routes that must be protected.
// Add new booking sub-routes here as they are added to the application.
const PROTECTED_ROUTES = [
  '/booking',
  '/booking/step-1',
  '/booking/step-2',
  '/booking/step-3',
] as const;

test.describe('TC-03: Unauthenticated Access Prevention', () => {

  test(
    '@TC-03 @smoke @security Should redirect unauthenticated user to sign-in when accessing booking flow',
    async ({ unauthenticatedPage }) => {
      const signInPage = new SignInPage(unauthenticatedPage);
      const bookingPage = new BookingStep1Page(unauthenticatedPage);

      await test.step('Attempt to navigate to booking flow without authentication', async () => {
        await bookingPage.goto();
      });

      await test.step('Assert redirect to sign-in page occurred', async () => {
        await expect(unauthenticatedPage).toHaveURL(/\/sign-in/, { timeout: 10_000 });
        await signInPage.assertSignInFormVisible();
      });

      await test.step('Assert no booking content is visible to unauthenticated user', async () => {
        // Service cards, appointment pickers, and payment forms must not be visible.
        const bookingContent = unauthenticatedPage.locator(
          '[data-testid="service-full-body"], [data-testid="appointment-slot"], [data-testid="btn-submit-payment"]'
        );
        await expect(bookingContent).not.toBeVisible();
      });
    }
  );

  test(
    '@TC-03 @smoke @security Should preserve the booking deep link and return to it after sign-in',
    async ({ unauthenticatedPage }) => {
      const signInPage = new SignInPage(unauthenticatedPage);

      // Attempt to access booking directly.
      await test.step('Navigate to booking URL directly (unauthenticated)', async () => {
        await unauthenticatedPage.goto('/booking');
      });

      await test.step('Assert redirect to sign-in', async () => {
        await expect(unauthenticatedPage).toHaveURL(/\/sign-in/, { timeout: 10_000 });
      });

      await test.step('Sign in from the redirected page', async () => {
        await signInPage.signIn(
          process.env.TEST_MEMBER_A_EMAIL    ?? '',
          process.env.TEST_MEMBER_A_PASSWORD ?? ''
        );
      });

      await test.step('Assert user is returned to booking context (deep link preserved)', async () => {
        // After login, the user should land on the booking route — NOT the homepage.
        // This validates that the redirect-after-login mechanism works.
        await expect(unauthenticatedPage).toHaveURL(/\/booking/, { timeout: 15_000 });
      });
    }
  );

  test(
    '@TC-03 @security Should redirect on all protected booking sub-routes',
    async ({ browser }) => {
      // Parameterised test: each protected route is checked independently.
      for (const route of PROTECTED_ROUTES) {
        // Fresh context for each route to ensure no session bleed.
        const context = await browser.newContext({
          ignoreHTTPSErrors: true,
          storageState: { cookies: [], origins: [] },
        });
        const page = await context.newPage();

        await test.step(`Assert redirect for route: ${route}`, async () => {
          await page.goto(route);
          await expect(page).toHaveURL(/\/sign-in/, { timeout: 10_000 });
        });

        await context.close();
      }
    }
  );

  test(
    '@TC-03 @security Should return HTTP 401 for booking API calls without an auth token',
    async ({ unauthenticatedPage }) => {
      // Direct API probe — verifies the backend enforces auth independently
      // of the frontend route guards. Route guards are a UX protection;
      // API auth is the real security boundary.

      await test.step('Send unauthenticated request to booking API', async () => {
        const response = await unauthenticatedPage.request.get(
          `${process.env.BASE_URL}/api/bookings`,
          { headers: { Accept: 'application/json' } }
        );

        // Must be 401 Unauthorized or 403 Forbidden.
        // 302 redirect is NOT acceptable for API calls (only for browser navigation).
        expect([401, 403]).toContain(response.status());
      });
    }
  );

});
