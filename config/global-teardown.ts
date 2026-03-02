// config/global-teardown.ts
// Runs once after the entire test suite completes (pass or fail).
// Responsibilities:
//   - Delete the two test member accounts created in global-setup.
//   - Remove any bookings or questionnaire data created during test runs.
//
// DESIGN DECISION: Cleanup is best-effort. If teardown fails (e.g. staging
// is down), we log a warning rather than throwing — a failed teardown should
// never mask a real test failure.
//
// FUTURE IMPROVEMENT: In a mature suite, test accounts should be tagged with
// a creation timestamp so a scheduled job can purge any orphaned accounts
// older than 24 hours, guarding against cleanup failures accumulating.

import { chromium, FullConfig } from '@playwright/test';
import { AccountFactory } from '../utils/account-factory';

export default async function globalTeardown(config: FullConfig): Promise<void> {
  console.log('\n[global-teardown] Cleaning up test accounts...');

  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: process.env.MEMBER_PORTAL_URL,
    ignoreHTTPSErrors: true,
  });

  try {
    const factory = new AccountFactory(context);

    await factory.deleteMemberIfExists(process.env.TEST_MEMBER_A_EMAIL!);
    await factory.deleteMemberIfExists(process.env.TEST_MEMBER_B_EMAIL!);

    console.log('[global-teardown] Cleanup complete.');
  } catch (err) {
    // Log but do not rethrow — teardown failure must not mask test results.
    console.warn('[global-teardown] WARNING: cleanup encountered an error:', err);
  } finally {
    await context.close();
    await browser.close();
  }
}
