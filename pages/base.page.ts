// pages/base.page.ts
// Abstract base class for all Page Objects.
//
// WHY A BASE CLASS?
// Centralises common concerns — navigation, logging, screenshot utilities —
// so individual page objects stay focused on their own interactions.
// It also provides a single place to update if the app's navigation
// structure changes (e.g. a global header redesign).
//
// DESIGN PRINCIPLE: Page objects expose *business-level* actions
// (e.g. "fillPaymentDetails") not raw Playwright commands. Test files
// should read like specifications, not like browser automation scripts.

import { Page, Locator, expect } from '@playwright/test';

export abstract class BasePage {
  protected readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  /**
   * Navigate to the page's canonical URL.
   * Each subclass overrides this to define its own route.
   */
  abstract goto(): Promise<void>;

  /**
   * Returns the current page URL for assertions.
   */
  get url(): string {
    return this.page.url();
  }

  /**
   * Waits for the page to reach a ready state — no pending network requests
   * and the DOM is stable. Uses 'networkidle' which is appropriate for SPAs
   * that fetch data on mount.
   *
   * CAVEAT: networkidle can be flaky on pages with polling/websockets.
   * If that becomes an issue, replace with a specific "loading complete"
   * indicator assertion (e.g. asserting a specific element is visible).
   */
  async waitForReady(): Promise<void> {
    await this.page.waitForLoadState('networkidle', { timeout: 20_000 });
  }

  /**
   * Takes a named screenshot. Used in test hooks for debugging.
   */
  async screenshot(name: string): Promise<void> {
    await this.page.screenshot({ path: `test-results/screenshots/${name}.png` });
  }

  /**
   * Asserts the page is on the expected URL (partial match).
   */
  async assertUrl(partialPath: string): Promise<void> {
    await expect(this.page).toHaveURL(new RegExp(partialPath));
  }

  /**
   * Waits for an element by test ID to be visible.
   * Centralises the data-testid selector convention.
   */
  protected byTestId(testId: string): Locator {
    return this.page.locator(`[data-testid="${testId}"]`);
  }
}
