// fixtures/index.ts
// Custom Playwright test fixtures.
//
// WHY FIXTURES?
// Fixtures are Playwright's dependency injection system. Instead of
// copy-pasting setup/teardown into every test, we declare what a test
// needs as a fixture and Playwright handles lifecycle (setup, teardown,
// scope: test vs worker).
//
// FIXTURE DESIGN DECISIONS:
//
//   `authenticatedPage` (scope: test)
//     Creates a fresh authenticated browser context for each test.
//     Authentication is performed once at context creation and stored as
//     a browser storage state file (storageState), so subsequent tests
//     within the same worker don't have to re-login.
//     This balances speed (no login on every test) with isolation
//     (each test gets its own page instance).
//
//   `step1Page`, `step2Page`, `step3Page` (scope: test)
//     Pre-instantiated Page Objects that are ready to use in tests.
//     Tests import `test` from this file rather than from @playwright/test.
//
// SCALABILITY NOTE:
//   In a larger suite, add fixtures for:
//     - `adminPage`        — authenticated as an admin user
//     - `memberBPage`      — authenticated as Member B (for IDOR tests)
//     - `seededBooking`    — a test that needs an existing booking to modify
//   This avoids repeating setup logic across test files.

import { test as base, expect, Page, BrowserContext } from '@playwright/test';
import * as path from 'path';
import * as fs from 'fs';

import { SignInPage }              from '../pages/sign-in.page';
import { BookingStep1Page }        from '../pages/booking-step1.page';
import { BookingStep2Page }        from '../pages/booking-step2.page';
import { BookingStep3Page }        from '../pages/booking-step3.page';
import { BookingConfirmationPage } from '../pages/booking-confirmation.page';

// Path where we cache authenticated browser storage state per-worker.
// This file is gitignored (contains session tokens).
const AUTH_STATE_DIR = path.resolve(__dirname, '../.auth');
const authStatePath  = (userId: string) => path.join(AUTH_STATE_DIR, `${userId}.json`);

// ── Fixture type definitions ──────────────────────────────────────────────

type EzraFixtures = {
  /** A Page authenticated as the primary test member (Member A). */
  authenticatedPage: Page;

  /** A Page that is NOT authenticated (clean context). */
  unauthenticatedPage: Page;

  // Pre-instantiated Page Objects (on the authenticated page)
  signInPage:        SignInPage;
  step1Page:         BookingStep1Page;
  step2Page:         BookingStep2Page;
  step3Page:         BookingStep3Page;
  confirmationPage:  BookingConfirmationPage;
};

// ── Extended test with fixtures ───────────────────────────────────────────

export const test = base.extend<EzraFixtures>({

  // ── authenticatedPage ────────────────────────────────────────────────────
  authenticatedPage: async ({ browser }, use) => {
    const email    = process.env.TEST_MEMBER_A_EMAIL    ?? '';
    const password = process.env.TEST_MEMBER_A_PASSWORD ?? '';
    const stateFile = authStatePath('member-a');

    // Re-use saved auth state if it exists and is recent (< 1 hour old).
    // This avoids a full login round-trip on every test.
    let context: BrowserContext;

    if (fs.existsSync(stateFile) && isStateFresh(stateFile)) {
      context = await browser.newContext({ storageState: stateFile, ignoreHTTPSErrors: true });
    } else {
      // Perform a fresh login and save state.
      context = await browser.newContext({ ignoreHTTPSErrors: true });
      const loginPage = await context.newPage();
      const signIn = new SignInPage(loginPage);
      await signIn.goto();
      await signIn.signIn(email, password);
      await loginPage.close();

      // Persist auth state for subsequent tests in this worker.
      fs.mkdirSync(AUTH_STATE_DIR, { recursive: true });
      await context.storageState({ path: stateFile });
    }

    const page = await context.newPage();
    await use(page);

    // Teardown: close context (not page — context owns the storage state).
    await context.close();
  },

  // ── unauthenticatedPage ──────────────────────────────────────────────────
  unauthenticatedPage: async ({ browser }, use) => {
    // Completely fresh context with no cookies or localStorage.
    const context = await browser.newContext({
      ignoreHTTPSErrors: true,
      storageState: { cookies: [], origins: [] }, // explicit empty state
    });
    const page = await context.newPage();
    await use(page);
    await context.close();
  },

  // ── Page Object fixtures (derived from authenticatedPage) ────────────────
  signInPage: async ({ authenticatedPage }, use) => {
    await use(new SignInPage(authenticatedPage));
  },

  step1Page: async ({ authenticatedPage }, use) => {
    await use(new BookingStep1Page(authenticatedPage));
  },

  step2Page: async ({ authenticatedPage }, use) => {
    await use(new BookingStep2Page(authenticatedPage));
  },

  step3Page: async ({ authenticatedPage }, use) => {
    await use(new BookingStep3Page(authenticatedPage));
  },

  confirmationPage: async ({ authenticatedPage }, use) => {
    await use(new BookingConfirmationPage(authenticatedPage));
  },
});

export { expect };

// ── Helpers ───────────────────────────────────────────────────────────────

/**
 * Returns true if the auth state file was written less than 55 minutes ago.
 * Slightly shorter than a typical 1-hour JWT expiry to avoid using a stale token.
 */
function isStateFresh(filePath: string): boolean {
  const stats = fs.statSync(filePath);
  const ageMs = Date.now() - stats.mtimeMs;
  return ageMs < 55 * 60 * 1000; // 55 minutes
}
