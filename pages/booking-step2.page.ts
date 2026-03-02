// pages/booking-step2.page.ts
// Page Object for Booking Step 2: Appointment Slot Selection.
//
// Handles the date/time picker interaction for selecting a scan appointment.
//
// ASSUMPTION: The appointment picker renders available slots as clickable
// elements. The first available slot is selected by default in happy-path
// tests to avoid hardcoding dates that may become unavailable.
//
// FUTURE IMPROVEMENT: Accept a specific date/time as parameter to allow
// precise slot selection when testing rescheduling or conflict scenarios.

import { Page, Locator, expect } from '@playwright/test';
import { BasePage } from './base.page';

export class BookingStep2Page extends BasePage {
  // ── Locators ──────────────────────────────────────────────────────────────
  private get availableSlots()  { return this.page.locator('[data-testid="appointment-slot"]:not([disabled]), [data-available="true"]'); }
  private get continueButton()  { return this.page.locator('[data-testid="btn-continue"], button:has-text("Continue"), button:has-text("Next")').first(); }
  private get noSlotsMessage()  { return this.page.locator('[data-testid="no-slots-message"], text=/no available/i').first(); }
  private get selectedSlot()    { return this.page.locator('[data-testid="appointment-slot"][aria-selected="true"], [data-selected="true"]').first(); }

  constructor(page: Page) {
    super(page);
  }

  async goto(): Promise<void> {
    // Step 2 is not directly navigable without Step 1 state.
    // Navigate to the booking root and rely on the flow to land here.
    await this.page.goto('/booking/step-2');
    await this.waitForReady();
  }

  /**
   * Selects the first available appointment slot.
   * In production tests you may want a smarter strategy — e.g. choosing
   * a slot at least 2 days out to account for booking lead-time rules.
   */
  async selectFirstAvailableSlot(): Promise<void> {
    const firstSlot = this.availableSlots.first();
    await firstSlot.waitFor({ state: 'visible', timeout: 15_000 });
    await firstSlot.click();

    // Confirm the slot registers as selected.
    await expect(this.selectedSlot).toBeVisible({ timeout: 5_000 })
      .catch(async () => {
        // Fallback assertion if aria-selected is not used.
        await expect(firstSlot).toHaveClass(/selected|active|chosen/);
      });
  }

  /**
   * Advances to Step 3 (Payment).
   */
  async clickContinue(): Promise<void> {
    await this.continueButton.click();
  }

  /**
   * Asserts that the "no available slots" message is visible.
   * Used in TC-05.
   */
  async assertNoSlotsMessage(): Promise<void> {
    await expect(this.noSlotsMessage).toBeVisible({ timeout: 10_000 });
  }

  /**
   * Asserts that at least one slot is available and rendered.
   */
  async assertSlotsAvailable(): Promise<void> {
    await expect(this.availableSlots.first()).toBeVisible({ timeout: 15_000 });
  }
}
