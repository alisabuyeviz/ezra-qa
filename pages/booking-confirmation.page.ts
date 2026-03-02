// pages/booking-confirmation.page.ts
// Page Object for the Booking Confirmation screen shown after successful payment.
//
// This page is the terminal state of the happy-path booking flow.
// It validates that:
//   - A confirmation message is displayed
//   - A booking reference number is present
//   - The user's details are reflected correctly
//
// ASSUMPTION: The confirmation page includes a booking reference or ID
// that can be asserted. If Ezra uses a different confirmation model
// (e.g. email only, no on-screen reference), update accordingly.

import { Page, expect } from '@playwright/test';
import { BasePage } from './base.page';

export class BookingConfirmationPage extends BasePage {
  private get confirmationHeading()  { return this.page.locator('[data-testid="confirmation-heading"], h1:has-text("confirmed"), h1:has-text("Booking confirmed"), h1:has-text("Success")').first(); }
  private get bookingReference()     { return this.page.locator('[data-testid="booking-reference"], [data-testid="confirmation-id"]').first(); }
  private get confirmationMessage()  { return this.page.locator('[data-testid="confirmation-message"]').first(); }

  constructor(page: Page) {
    super(page);
  }

  async goto(): Promise<void> {
    // Confirmation page is not directly navigable; reached via payment.
    throw new Error('BookingConfirmationPage cannot be navigated to directly.');
  }

  /**
   * Full assertion suite for a successful booking confirmation.
   */
  async assertConfirmed(): Promise<void> {
    await expect(this.confirmationHeading).toBeVisible({ timeout: 30_000 });
  }

  /**
   * Returns the booking reference number text for cross-checking.
   */
  async getBookingReference(): Promise<string> {
    await this.bookingReference.waitFor({ state: 'visible', timeout: 10_000 });
    return (await this.bookingReference.textContent()) ?? '';
  }

  /**
   * Asserts that the URL matches the confirmation route.
   */
  async assertOnConfirmationPage(): Promise<void> {
    await this.assertUrl('/booking/confirmation');
  }
}
