// pages/booking-step3.page.ts
// Page Object for Booking Step 3: Payment.
//
// STRIPE IFRAME HANDLING — the most technically nuanced part of this suite.
//
// Stripe Elements renders card input fields inside a cross-origin <iframe>.
// Playwright cannot directly interact with cross-origin iframes via the
// normal locator API. The correct approach is:
//
//   const stripeFrame = page.frameLocator('iframe[name^="__privateStripeFrame"]');
//   await stripeFrame.locator('[placeholder="Card number"]').fill('...');
//
// This works because Playwright's frameLocator pierces iframes without
// needing to switch context (unlike Selenium's driver.switchTo().frame()).
//
// ALTERNATIVE: If Stripe's Payment Element (newer) is used instead of
// Card Element, the iframe name pattern differs. Check the staging DOM
// and update STRIPE_IFRAME_SELECTOR accordingly.
//
// ASSUMPTION: The payment page uses Stripe Card Element (separate fields
// for number / expiry / CVC). If it uses Payment Element (single combined
// field), the selectors in fillCardDetails() need updating.

import { Page, FrameLocator, Locator, expect } from '@playwright/test';
import { BasePage } from './base.page';
import { StripeCard } from '../utils/stripe-cards';

// iframe name prefix for Stripe Card Element.
// Update this if Stripe Payment Element is used instead.
const STRIPE_IFRAME_SELECTOR = 'iframe[name^="__privateStripeFrame"], iframe[title*="Secure card"]';

export class BookingStep3Page extends BasePage {
  // ── Locators (outside Stripe iframe) ─────────────────────────────────────
  private get submitButton()     { return this.page.locator('[data-testid="btn-submit-payment"], button:has-text("Pay"), button:has-text("Complete booking")').first(); }
  private get paymentError()     { return this.page.locator('[data-testid="payment-error"], [role="alert"]').first(); }
  private get successIndicator() { return this.page.locator('[data-testid="booking-confirmation"], [data-testid="success-message"], h1:has-text("confirmed"), h1:has-text("Booking confirmed")').first(); }
  private get loadingSpinner()   { return this.page.locator('[data-testid="loading"], [aria-busy="true"]'); }

  // ── Stripe iframe locator ─────────────────────────────────────────────────
  // Returns the frame locator; resolved lazily so it always points to the
  // current iframe instance even after Stripe re-renders.
  private get stripeFrame(): FrameLocator {
    return this.page.frameLocator(STRIPE_IFRAME_SELECTOR);
  }

  // Stripe field locators (within iframe)
  private get cardNumberField() {
    return this.stripeFrame.locator('[placeholder="Card number"], [name="cardnumber"], [data-elements-stable-field-name="cardNumber"]').first();
  }
  private get expiryField() {
    return this.stripeFrame.locator('[placeholder="MM / YY"], [placeholder="MM/YY"], [name="exp-date"], [data-elements-stable-field-name="cardExpiry"]').first();
  }
  private get cvcField() {
    return this.stripeFrame.locator('[placeholder="CVC"], [placeholder="CVV"], [name="cvc"], [data-elements-stable-field-name="cardCvc"]').first();
  }

  constructor(page: Page) {
    super(page);
  }

  async goto(): Promise<void> {
    await this.page.goto('/booking/step-3');
    await this.waitForReady();
  }

  /**
   * Fills all Stripe card detail fields.
   *
   * TYPE-BY-TYPE note: Stripe card inputs are sensitive about how characters
   * are entered. Using .fill() directly on the iframe field works in most
   * cases; if not, use .type() with a small delay to simulate keystroke-by-
   * keystroke input (as a real user would type).
   */
  async fillCardDetails(card: StripeCard): Promise<void> {
    // Wait for the Stripe iframe to be ready before interacting.
    await this.cardNumberField.waitFor({ state: 'visible', timeout: 15_000 });

    // Fill card number — some Stripe implementations require clicking first.
    await this.cardNumberField.click();
    await this.cardNumberField.fill(card.number);

    await this.expiryField.click();
    await this.expiryField.fill(card.expiry);

    await this.cvcField.click();
    await this.cvcField.fill(card.cvc);

    // Fill ZIP/postal code if the field exists outside the iframe.
    const zipField = this.page.locator('[data-testid="input-zip"], [placeholder="ZIP"]').first();
    const zipVisible = await zipField.isVisible().catch(() => false);
    if (zipVisible && 'zip' in card) {
      await zipField.fill(card.zip);
    }
  }

  /**
   * Submits the payment form.
   * Does NOT await confirmation — call assertBookingConfirmed() separately
   * so tests can observe intermediate states.
   */
  async submitPayment(): Promise<void> {
    await this.submitButton.click();
  }

  /**
   * Full happy-path payment: fill details + submit + await confirmation.
   */
  async completePayment(card: StripeCard): Promise<void> {
    await this.fillCardDetails(card);
    await this.submitPayment();
    await this.assertBookingConfirmed();
  }

  /**
   * Asserts that the booking confirmation screen is shown.
   * Allows generous timeout since payment processing involves a network round-
   * trip to Stripe and a webhook back to Ezra's backend.
   */
  async assertBookingConfirmed(): Promise<void> {
    await expect(this.successIndicator).toBeVisible({ timeout: 30_000 });
  }

  /**
   * Asserts that a payment error message is visible.
   * Used for TC-02 (declined card) and TC-07 (expired card).
   */
  async assertPaymentError(expectedText?: string | RegExp): Promise<void> {
    await expect(this.paymentError).toBeVisible({ timeout: 15_000 });
    if (expectedText) {
      await expect(this.paymentError).toContainText(expectedText);
    }
  }

  /**
   * Asserts no booking was created — confirms the user is NOT on a
   * confirmation page and no success indicator is visible.
   */
  async assertNoBookingCreated(): Promise<void> {
    await expect(this.successIndicator).not.toBeVisible({ timeout: 5_000 });
  }

  /**
   * Handles the 3DS authentication modal.
   * The 3DS challenge is rendered in a separate popup or iframe.
   * This implementation handles Stripe's test 3DS modal specifically.
   */
  async complete3DSChallenge(action: 'complete' | 'fail' = 'complete'): Promise<void> {
    // Stripe's 3DS test modal appears as a new frame with a title containing
    // "3D Secure". Wait for it to appear.
    const threeDSFrame = this.page.frameLocator('iframe[name*="3ds"], iframe[title*="3D Secure"]').first();

    // The test modal has "Complete authentication" and "Fail authentication" buttons.
    const buttonText = action === 'complete' ? /complete/i : /fail/i;
    const challengeButton = threeDSFrame.locator(`button:has-text("${buttonText}")`).first();

    await challengeButton.waitFor({ state: 'visible', timeout: 15_000 });
    await challengeButton.click();
  }

  /**
   * Asserts the payment step form is visible (used as entry assertion).
   */
  async assertPaymentFormVisible(): Promise<void> {
    await expect(this.submitButton).toBeVisible({ timeout: 10_000 });
    await this.cardNumberField.waitFor({ state: 'visible', timeout: 15_000 });
  }
}
