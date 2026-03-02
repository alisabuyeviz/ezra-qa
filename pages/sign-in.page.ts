// pages/sign-in.page.ts
// Page Object for the Ezra member sign-in screen.
// URL: https://staging-hub.ezra.com/sign-in/
//
// SELECTOR STRATEGY:
//   Priority order: data-testid > role > label > placeholder > CSS class.
//   data-testid is preferred as it is decoupled from visual design changes.
//   Where data-testid is absent we fall back to ARIA role + accessible name,
//   which is stable and semantically meaningful.
//
// ASSUMPTION: The sign-in form has a standard email/password layout.
//   If the portal uses a magic-link or SSO flow, this page object needs
//   to be extended with those paths.

import { Page, expect } from '@playwright/test';
import { BasePage } from './base.page';
import { waitForNavigation } from '../utils/wait-helpers';

export class SignInPage extends BasePage {
  // ── Locators ──────────────────────────────────────────────────────────────
  // Defined as getters so they are lazily evaluated and always reflect the
  // current DOM state. Avoids stale element handle issues.
  private get emailInput()    { return this.page.locator('[data-testid="input-email"], input[type="email"], input[name="email"]').first(); }
  private get passwordInput() { return this.page.locator('[data-testid="input-password"], input[type="password"]').first(); }
  private get submitButton()  { return this.page.locator('[data-testid="btn-sign-in"], button[type="submit"]').first(); }
  private get errorMessage()  { return this.page.locator('[data-testid="auth-error"], [role="alert"]').first(); }

  constructor(page: Page) {
    super(page);
  }

  async goto(): Promise<void> {
    await this.page.goto('/sign-in/');
    await this.waitForReady();
  }

  /**
   * Fills credentials and submits the sign-in form.
   * Waits for navigation away from the sign-in page to confirm success.
   */
  async signIn(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();

    // Wait for redirect away from sign-in, indicating successful auth.
    // Timeout is generous to allow for any token exchange round-trips.
    await waitForNavigation(
      this.page,
      (url) => !url.pathname.includes('/sign-in'),
      20_000
    );
  }

  /**
   * Fills credentials and submits, but does NOT await navigation.
   * Use this when testing a failed login where no redirect is expected.
   */
  async attemptSignIn(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }

  /**
   * Asserts an error message is visible after a failed sign-in attempt.
   */
  async assertErrorVisible(expectedText?: string | RegExp): Promise<void> {
    await expect(this.errorMessage).toBeVisible();
    if (expectedText) {
      await expect(this.errorMessage).toContainText(expectedText);
    }
  }

  /**
   * Asserts the sign-in form is shown (used to verify redirect-to-login
   * for unauthenticated users).
   */
  async assertSignInFormVisible(): Promise<void> {
    await expect(this.emailInput).toBeVisible({ timeout: 10_000 });
    await expect(this.submitButton).toBeVisible();
  }
}
