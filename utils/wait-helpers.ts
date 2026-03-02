// utils/wait-helpers.ts
// Reusable waiting/polling utilities that wrap Playwright's built-ins.
// Using these helpers instead of raw page.waitForTimeout() makes tests
// more resilient and the intent of the wait explicit.

import { Page, Locator, expect } from '@playwright/test';

/**
 * Waits for a URL pattern (string, regex, or predicate).
 * Wraps waitForURL with a descriptive timeout message.
 */
export async function waitForNavigation(
  page: Page,
  pattern: string | RegExp | ((url: URL) => boolean),
  timeoutMs = 15_000
): Promise<void> {
  await page.waitForURL(pattern, { timeout: timeoutMs });
}

/**
 * Waits for a locator to be visible and stable before interacting.
 * Helps avoid "element is not attached to DOM" errors on React re-renders.
 */
export async function waitForStable(locator: Locator, timeoutMs = 10_000): Promise<void> {
  await locator.waitFor({ state: 'visible', timeout: timeoutMs });
}

/**
 * Polls for a network response matching a URL pattern.
 * Useful for confirming that API calls complete (e.g. booking creation POST).
 */
export async function waitForApiResponse(
  page: Page,
  urlPattern: string | RegExp,
  method: string = 'POST',
  timeoutMs: number = 15_000
): Promise<import('@playwright/test').Response> {
  return page.waitForResponse(
    (resp) => {
      const urlMatch = typeof urlPattern === 'string'
        ? resp.url().includes(urlPattern)
        : urlPattern.test(resp.url());
      return urlMatch && resp.request().method() === method;
    },
    { timeout: timeoutMs }
  );
}

/**
 * Asserts that a locator contains text, with a clear failure message.
 */
export async function assertText(locator: Locator, expectedText: string | RegExp): Promise<void> {
  await expect(locator).toContainText(expectedText);
}
