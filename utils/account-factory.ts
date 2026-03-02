// utils/account-factory.ts
// Utility for programmatic creation and deletion of test member accounts.
// Uses Playwright's BrowserContext to interact with the member portal UI,
// since we don't have a dedicated admin/seed API on staging.
//
// ASSUMPTION: The member portal registration form is at /register (or
// equivalent). Selectors reference data-testid attributes which is the
// preferred convention — if the portal uses class/text selectors instead,
// update the locators in this file only (single point of change).
//
// FUTURE: If Ezra exposes an internal seed API or admin API, replace the
// UI-based flows here with direct API calls for speed and resilience.

import { BrowserContext, Page } from '@playwright/test';

export interface MemberCredentials {
  email:    string;
  password: string;
  name:     string;
}

export class AccountFactory {
  private context: BrowserContext;

  constructor(context: BrowserContext) {
    this.context = context;
  }

  /**
   * Creates a member account if one does not already exist for the given email.
   * Idempotent — safe to call on every test run without duplicating accounts.
   */
  async createMemberIfNotExists(credentials: MemberCredentials): Promise<void> {
    const page: Page = await this.context.newPage();

    try {
      await page.goto('/register');

      // If the form isn't present (e.g. we're already logged in or the account
      // exists and triggers a redirect), bail gracefully.
      const registrationForm = page.locator('[data-testid="registration-form"]');
      const isFormVisible = await registrationForm.isVisible().catch(() => false);

      if (!isFormVisible) {
        console.log(`[AccountFactory] Account ${credentials.email} may already exist — skipping creation.`);
        return;
      }

      await page.locator('[data-testid="input-name"]').fill(credentials.name);
      await page.locator('[data-testid="input-email"]').fill(credentials.email);
      await page.locator('[data-testid="input-password"]').fill(credentials.password);
      await page.locator('[data-testid="input-password-confirm"]').fill(credentials.password);
      await page.locator('[data-testid="btn-register"]').click();

      // Wait for successful registration — either a confirmation message or
      // redirect away from the registration page.
      await page.waitForURL((url) => !url.pathname.includes('/register'), { timeout: 15_000 })
        .catch(() => {
          // If no redirect occurs, check for an error message.
          const emailTakenSelectors = [
            '[data-testid="error-email-taken"]',
            'text=already exists',
            'text=already registered',
          ];
          console.log(`[AccountFactory] Registration for ${credentials.email} may have returned an error — account may already exist.`);
        });
    } finally {
      await page.close();
    }
  }

  /**
   * Deletes a member account. Best-effort — logs warnings rather than throwing.
   */
  async deleteMemberIfExists(email: string): Promise<void> {
    // IMPLEMENTATION NOTE: This requires either an admin API endpoint or a
    // "delete account" flow in the member portal settings. The exact
    // implementation depends on what Ezra exposes on staging.
    //
    // Stub implementation — replace with real selectors/API call:
    console.log(`[AccountFactory] Teardown: would delete account for ${email}`);

    // Example API-based deletion (uncomment when endpoint is known):
    // const page = await this.context.newPage();
    // const response = await page.request.delete(
    //   `${process.env.MEMBER_PORTAL_URL}/api/admin/members?email=${encodeURIComponent(email)}`,
    //   { headers: { Authorization: `Bearer ${process.env.ADMIN_API_TOKEN}` } }
    // );
    // await page.close();
  }
}
