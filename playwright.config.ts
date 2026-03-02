// playwright.config.ts
// Central Playwright configuration.
// All environment-specific values are read from .env (never hardcoded here).
// See .env.example for required variables.

import { defineConfig, devices } from '@playwright/test';
import * as dotenv from 'dotenv';
import * as path from 'path';

// Load .env from project root. In CI these are injected as environment
// variables directly, so dotenv is a no-op when they are already set.
dotenv.config({ path: path.resolve(__dirname, '.env') });

export default defineConfig({
  // ── Discovery ────────────────────────────────────────────────────────────
  testDir: './tests',
  testMatch: '**/*.spec.ts',

  // ── Parallelism ──────────────────────────────────────────────────────────
  // Workers: 1 in CI to avoid flaky race conditions on shared staging data.
  // Locally increase to speed up the suite (e.g. WORKERS=4 npm test).
  // NOTE: TC-01 and TC-02 share a Stripe mock state so they must never run
  //       in parallel. This is enforced via the 'serial' worker in those specs.
  fullyParallel: false,
  workers: process.env.CI ? 1 : (parseInt(process.env.WORKERS ?? '1')),

  // ── Retries ──────────────────────────────────────────────────────────────
  // Retry once in CI to absorb transient network glitches against staging.
  // Zero retries locally so failures are obvious immediately.
  retries: process.env.CI ? 1 : 0,

  // ── Timeouts ─────────────────────────────────────────────────────────────
  timeout: 45_000,          // Per-test timeout (ms)
  expect: { timeout: 10_000 }, // Assertion timeout

  // ── Reporters ────────────────────────────────────────────────────────────
  reporter: process.env.CI
    ? [['github'], ['html', { outputFolder: 'playwright-report', open: 'never' }]]
    : [['list'], ['html', { outputFolder: 'playwright-report', open: 'on-failure' }]],

  // ── Global setup/teardown ────────────────────────────────────────────────
  // globalSetup and globalTeardown hooks live in config/global-setup.ts.
  // They handle: creating test accounts, seeding questionnaire data, cleanup.
  globalSetup:    require.resolve('./config/global-setup'),
  globalTeardown: require.resolve('./config/global-teardown'),

  // ── Shared context options ────────────────────────────────────────────────
  use: {
    baseURL: process.env.BASE_URL ?? 'https://staging-hub.ezra.com',

    // Always record a trace on the first retry so post-mortem debugging
    // on CI is possible without re-running.
    trace: 'on-first-retry',

    // Screenshot only on failure; keeps artifact storage lean.
    screenshot: 'only-on-failure',

    // Video only on failure in CI.
    video: process.env.CI ? 'on-first-retry' : 'off',

    // Consistent viewport for visual stability.
    viewport: { width: 1280, height: 800 },

    // All staging traffic goes through HTTPS; ignore self-signed certs
    // in staging environments.
    ignoreHTTPSErrors: true,
  },

  // ── Projects (browsers) ──────────────────────────────────────────────────
  // Production coverage would include Firefox + WebKit.
  // For this submission Chromium is the primary target; others are annotated
  // so they are easy to un-comment when browser matrix is needed.
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
    // {
    //   name: 'firefox',
    //   use: { ...devices['Desktop Firefox'] },
    // },
    // {
    //   name: 'webkit',
    //   use: { ...devices['Desktop Safari'] },
    // },
    // Mobile smoke — un-comment to cover TC-12 (mobile responsiveness).
    // {
    //   name: 'mobile-chrome',
    //   use: { ...devices['Pixel 7'] },
    // },
  ],

  // ── Artifact output ──────────────────────────────────────────────────────
  outputDir: 'test-results',
});
