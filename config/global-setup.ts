// config/global-setup.ts
// Runs once before the entire test suite.
// Responsibilities:
//   1. Validate required environment variables are present.
//   2. Create two isolated test member accounts (Member A + Member B) via the
//      member portal API so tests never share state with real members.
//   3. Write the resolved credentials into process.env so every worker
//      can read them from fixtures/auth.ts without re-doing auth.
//
// ASSUMPTION: The member portal exposes a REST endpoint for account creation
// that does not require email verification on staging. If it does, this hook
// should be extended to intercept the verification email via a test mailbox
// service (e.g. Mailosaur or mailhog).
//
// SCALABILITY NOTE: For a larger suite, globalSetup becomes the right place
// to seed an entire set of personas (admin, member-with-booking, member-
// without-questionnaire, etc.) and store their tokens in a shared fixture
// file so individual tests can compose the state they need without re-logging.

import { chromium, FullConfig } from '@playwright/test';
import { AccountFactory } from '../utils/account-factory';
import { validateEnv } from '../utils/env-validator';

export default async function globalSetup(config: FullConfig): Promise<void> {
  console.log('\n[global-setup] Validating environment variables...');
  validateEnv([
    'BASE_URL',
    'MEMBER_PORTAL_URL',
    'TEST_MEMBER_A_EMAIL',
    'TEST_MEMBER_A_PASSWORD',
    'TEST_MEMBER_B_EMAIL',
    'TEST_MEMBER_B_PASSWORD',
  ]);

  // Use a headless browser to create the two test accounts on the member
  // portal. This mirrors what a real user does and avoids direct DB seeding
  // (which we don't have access to on staging).
  const browser = await chromium.launch();
  const context = await browser.newContext({
    baseURL: process.env.MEMBER_PORTAL_URL,
    ignoreHTTPSErrors: true,
  });

  try {
    const factory = new AccountFactory(context);

    console.log('[global-setup] Creating Member A test account...');
    await factory.createMemberIfNotExists({
      email:    process.env.TEST_MEMBER_A_EMAIL!,
      password: process.env.TEST_MEMBER_A_PASSWORD!,
      name:     'Test Member Alpha',
    });

    console.log('[global-setup] Creating Member B test account...');
    await factory.createMemberIfNotExists({
      email:    process.env.TEST_MEMBER_B_EMAIL!,
      password: process.env.TEST_MEMBER_B_PASSWORD!,
      name:     'Test Member Beta',
    });

    console.log('[global-setup] Test accounts ready.');
  } finally {
    await context.close();
    await browser.close();
  }
}
