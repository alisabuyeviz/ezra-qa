// pages/booking-step1.page.ts
// Page Object for Booking Step 1: Service / Scan Selection.
//
// This is the entry point of the booking flow. Its primary responsibilities
// are:
//   - Selecting a scan/service type (e.g. Full Body MRI)
//   - Advancing to Step 2
//   - Validating that the step is inaccessible to unauthenticated users
//
// ASSUMPTION: Services are rendered as a list of clickable cards, each
// identifiable by a data-testid or ARIA role. The exact testids will need
// to be confirmed against the real staging DOM via browser DevTools.
//
// SCALABILITY: If Ezra adds more scan types, only the `SERVICES` constant
// below needs updating — test files reference service names symbolically,
// not by raw selector strings.

import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base.page';

// Symbolic service names used in tests.
// Map these to the actual data-testid or text labels on the staging portal.
export const SERVICES = {
  FULL_BODY:  'full-body',
  PROSTATE:   'prostate',
  BRAIN:      'brain',
} as const;

export type ServiceKey = keyof typeof SERVICES;

export class BookingStep1Page extends BasePage {
  // ── Locators ──────────────────────────────────────────────────────────────
  private get stepIndicator()  { return this.byTestId('booking-step-1'); }
  private get continueButton() { return this.page.locator('[data-testid="btn-continue"], button:has-text("Continue"), button:has-text("Next")').first(); }
  private get validationError(){ return this.page.locator('[data-testid="validation-error"], [role="alert"]').first(); }

  private serviceCard(serviceKey: string): Locator {
    // Try data-testid first, fall back to text-based matching.
    return this.page.locator(`[data-testid="service-${serviceKey}"], [data-service="${serviceKey}"]`).first();
  }

  constructor(page: Page) {
    super(page);
  }

  async goto(): Promise<void> {
    await this.page.goto('/booking');
    await this.waitForReady();
  }

  /**
   * Navigates directly to the booking flow via a constructed deep link.
   * Used in TC-03 to test unauthenticated access.
   */
  async gotoDirectLink(): Promise<void> {
    await this.page.goto('/booking/step-1');
  }

  /**
   * Selects a service by its symbolic key.
   */
  async selectService(serviceKey: string = SERVICES.FULL_BODY): Promise<void> {
    const card = this.serviceCard(serviceKey);
    await card.waitFor({ state: 'visible', timeout: 10_000 });
    await card.click();

    // Confirm selection is reflected visually (e.g. "selected" aria attribute
    // or a checked state).
    await expect(card).toHaveAttribute('aria-selected', 'true')
      .catch(async () => {
        // Fallback: some UIs use a CSS class instead of aria-selected.
        await expect(card).toHaveClass(/selected|active|checked/);
      });
  }

  /**
   * Clicks Continue without selecting a service.
   * Used to trigger Step 1 validation errors (TC-09).
   */
  async clickContinueWithoutSelection(): Promise<void> {
    await this.continueButton.click();
  }

  /**
   * Advances to Step 2. Assumes a service has already been selected.
   */
  async clickContinue(): Promise<void> {
    await this.continueButton.click();
  }

  /**
   * Asserts that a validation error is shown when no service is selected.
   */
  async assertValidationError(): Promise<void> {
    await expect(this.validationError).toBeVisible({ timeout: 5_000 });
  }

  /**
   * Asserts that Step 1 content is rendered (used to confirm the user
   * is on this step after navigation).
   */
  async assertStepVisible(): Promise<void> {
    // Try step indicator first; fall back to URL check.
    const isVisible = await this.stepIndicator.isVisible().catch(() => false);
    if (!isVisible) {
      await this.assertUrl('/booking');
    }
  }
}
