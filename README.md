# Ezra QA — Playwright E2E Test Suite

Automated end-to-end tests for the Ezra booking flow, built with [Playwright](https://playwright.dev/) and TypeScript using the **Page Object Model (POM)** pattern.

---

## Table of Contents

1. [Test Cases Automated & Why](#test-cases-automated--why)
2. [Project Structure](#project-structure)
3. [Architecture Decisions](#architecture-decisions)
4. [Setup](#setup)
5. [Running Tests](#running-tests)
6. [CI/CD](#cicd)
7. [Tradeoffs & Assumptions](#tradeoffs--assumptions)
8. [Future Improvements](#future-improvements)

---

## Test Cases Automated & Why

Three test cases from Part 1 were selected for automation. Selection criteria: highest ROI (catches the most critical regressions fastest), most stable to automate (predictable flow, clear pass/fail), and best representative of different testing concerns.

### TC-01 — Successful End-to-End Booking (Happy Path) `@smoke`
**Why:** This is the single most valuable test in the suite. It exercises every layer of the system in one pass — auth, service selection, slot selection, Stripe payment, booking persistence, and confirmation. If this test fails, Ezra cannot accept bookings. It runs on every deployment as the primary smoke check. It also includes a duplicate-submission guard to prevent double-charges.

### TC-02 — Payment Declined (Multiple Card Scenarios) `@smoke`
**Why:** Card declines are the most common real-world payment failure. Getting error handling wrong is a two-sided risk: charge the user without a booking, or silently fail without telling them. This test is parameterized across three Stripe decline codes (generic decline, expired card, insufficient funds) using a single test pattern — demonstrating scalable test design. Automating this guards against regressions every time the Stripe integration is touched.

### TC-03 — Unauthenticated Access Prevention `@smoke @security`
**Why:** Authentication gating is a security control, not just a UX feature. In a healthcare product, unauthenticated access to the booking flow could expose appointment availability, allow unidentified bookings, or bypass PHI protections. This test is trivially automatable (clear session → hit URL → assert redirect) and must pass on every single deployment. It also validates deep link preservation — a critical conversion metric for members arriving from email campaigns.

---

## Project Structure

```
ezra-qa/
├── .github/
│   └── workflows/
│       └── e2e.yml              # GitHub Actions CI pipeline
├── config/
│   ├── global-setup.ts          # Creates test accounts before suite runs
│   └── global-teardown.ts       # Cleans up test data after suite
├── fixtures/
│   └── index.ts                 # Custom Playwright fixtures (DI for Page Objects + auth)
├── pages/                       # Page Object Model layer
│   ├── base.page.ts             # Abstract base — shared nav, selectors, utilities
│   ├── sign-in.page.ts          # Sign-in form interactions
│   ├── booking-step1.page.ts    # Service selection
│   ├── booking-step2.page.ts    # Appointment slot selection
│   ├── booking-step3.page.ts    # Payment (Stripe iframe handling)
│   └── booking-confirmation.page.ts
├── tests/                       # Test specifications
│   ├── tc01-happy-path-booking.spec.ts
│   ├── tc02-payment-declined.spec.ts
│   └── tc03-unauthenticated-access.spec.ts
├── utils/
│   ├── account-factory.ts       # Programmatic test account creation/deletion
│   ├── env-validator.ts         # Fail-fast env var validation
│   ├── stripe-cards.ts          # Stripe test card constants (single source of truth)
│   └── wait-helpers.ts          # Reusable wait/assertion utilities
├── .env.example                 # Environment variable template
├── .gitignore
├── package.json
├── playwright.config.ts         # Central Playwright configuration
├── README.md
└── tsconfig.json
```

---

## Architecture Decisions

### Page Object Model
Each page/screen of the application has a dedicated class that encapsulates its selectors and interactions. Tests import Page Objects rather than raw Playwright locators.

**Benefits:**
- Selectors live in one place — a DOM change is a single-file fix
- Tests read like specifications, not browser scripts
- Page Objects can be composed (Step1 → Step2 → Step3) to express complex flows cleanly

### Custom Fixtures
Tests declare what they need (`step1Page`, `authenticatedPage`, `unauthenticatedPage`) and Playwright handles lifecycle. This avoids boilerplate `beforeEach` blocks and makes dependencies explicit.

### Auth State Caching
Authentication is performed once per worker and cached as a `storageState` JSON file (`.auth/`). Subsequent tests in the same worker re-use the session token without re-logging in. The cache expires after 55 minutes to stay within typical JWT lifetimes.

### Stripe Iframe Handling
Stripe Elements renders inside a cross-origin `<iframe>`. Playwright's `frameLocator()` API is used to pierce the iframe boundary without requiring a context switch. Selectors use Stripe's stable `data-elements-stable-field-name` attributes where available, with fallback to `placeholder` text.

### Parameterized Decline Tests
TC-02 uses a data-driven pattern: card scenarios are defined as a typed array of objects and a `for...of` loop generates individual `test()` calls. Adding a new decline scenario is a one-line addition to the `DECLINE_SCENARIOS` array — no test logic duplication.

---

## Setup

### Prerequisites

- Node.js ≥ 18
- npm ≥ 9

### Installation

```bash
# Clone the repository
git clone https://github.com/your-org/ezra-qa.git
cd ezra-qa

# Install dependencies
npm install

# Install Playwright browsers
npx playwright install chromium --with-deps
```

### Environment Configuration

```bash
# Copy the template
cp .env.example .env

# Edit .env and fill in all values
# Key variables:
#   BASE_URL               — https://staging-hub.ezra.com
#   MEMBER_PORTAL_URL      — https://myezra-staging.ezra.com
#   TEST_MEMBER_A_EMAIL    — a dedicated test account email
#   TEST_MEMBER_A_PASSWORD — its password
#   TEST_MEMBER_B_EMAIL    — second test account (for IDOR tests)
#   TEST_MEMBER_B_PASSWORD — its password
#   STRIPE_MODE            — must be "test"
```

> **Important:** Test accounts should be created on `myezra-staging.ezra.com` before the first run. `global-setup.ts` will attempt to create them automatically if they don't exist.

---

## Running Tests

```bash
# Run the full suite (headless)
npm test

# Run with browser visible (useful for debugging)
npm run test:headed

# Run in debug mode (pauses at each step)
npm run test:debug

# Run only the smoke tests
npm run test:smoke

# Run a specific test case by tag
npm run test:tc01
npm run test:tc02
npm run test:tc03

# Open the HTML report after a run
npm run test:report
```

---

## CI/CD

The GitHub Actions workflow (`.github/workflows/e2e.yml`) runs automatically on:
- Push to `main` or `develop`
- Pull requests targeting `main`
- Manual trigger (with optional tag filter)

**Required GitHub Secrets** (set in repo Settings → Secrets):
```
BASE_URL
MEMBER_PORTAL_URL
TEST_MEMBER_A_EMAIL
TEST_MEMBER_A_PASSWORD
TEST_MEMBER_B_EMAIL
TEST_MEMBER_B_PASSWORD
```

On failure, the workflow uploads the Playwright HTML report and trace files as downloadable artifacts (retained for 14 days).

---

## Tradeoffs & Assumptions

### Tradeoffs

| Decision | Tradeoff |
|---|---|
| Staging-based E2E tests | Real network latency; test data persists if teardown fails; Stripe round-trips add ~3–5s per payment test |
| Auth state caching | Slightly stale sessions (up to 55 min old); not suitable if auth logic is under active change |
| `workers: 1` in CI | Slower suite execution; prevents race conditions on shared staging state |
| POM with `data-testid` selectors | Requires FE engineers to maintain test IDs; more robust than CSS class selectors |
| Parameterized decline tests | All scenarios run the full Steps 1–2 setup each time; adds ~20s per scenario but guarantees isolation |
| Chromium-only in CI | Faster runs; misses Firefox/Safari-specific bugs; add other browsers as the suite matures |

### Assumptions

1. **Stripe is in test mode** on staging. The `.env` validator checks for `STRIPE_MODE=test`. If live keys are ever used on staging, payment tests would create real charges.
2. **Card Element (not Payment Element)** is used. If Ezra migrates to Stripe Payment Element, the iframe selector in `booking-step3.page.ts` must be updated.
3. **At least one appointment slot is available** on the staging calendar. If the staging calendar is frozen or empty, TC-01 and TC-02 will fail at Step 2. A slot-seeding step would need to be added to `global-setup.ts`.
4. **`data-testid` attributes exist** on key interactive elements. If they don't, selectors fall back to ARIA roles and text matching, which is less stable. Adding `data-testid` to the production components is a recommended engineering practice.
5. **No email verification** is required for account creation on staging. If it is, `global-setup.ts` needs to be extended with a mailbox interception step (e.g. Mailosaur).
6. **No CAPTCHA** on sign-in or registration on staging. CAPTCHAs must be disabled or bypassed via a test mode flag for E2E tests to work.

---

## Future Improvements

### Short-term (next sprint)
- **TC-04: 3DS Authentication** — the `complete3DSChallenge()` method is already stubbed in `BookingStep3Page`; just needs a spec file
- **TC-06: Back Navigation Preserves Selections** — straightforward to add once TC-01 is stable
- **Mailosaur integration** — for email-based account verification and booking confirmation email assertions
- **Axe-core accessibility checks** — inject `axe-playwright` and run accessibility audits on each page as part of the smoke suite

### Medium-term
- **API-layer contract tests** — use Playwright's `page.request` to run the HTTP requests from ITC-PRIV-001 (IDOR tests) as part of the automated suite
- **Visual regression testing** — integrate Playwright's screenshot comparison or Percy for visual diff detection
- **Cross-browser matrix** — un-comment Firefox and WebKit projects in `playwright.config.ts`
- **Mobile viewport tests** — TC-12 (mobile responsiveness) using the `mobile-chrome` project
- **Parallel test data isolation** — generate unique test account pairs per worker so `workers` can be increased safely

### Long-term
- **Seed API / test harness** — replace UI-based account creation in `AccountFactory` with a direct API call to a Ezra internal seed endpoint, reducing setup time from ~10s to ~200ms
- **Performance budgets** — assert that each booking step loads within an acceptable time threshold (e.g. Step 3 payment form visible within 3s)
- **Flakiness dashboard** — track test pass rates over time to identify inherently flaky tests for targeted stabilisation

---

## Notes on Selector Strategy

Selectors are defined in Page Objects following this priority order:

1. `data-testid` — preferred; decoupled from visual design
2. ARIA role + accessible name — stable and semantically meaningful
3. `placeholder` text — used for Stripe fields (no testid available)
4. CSS class — last resort; avoid where possible

If a selector breaks after a UI change, update only the relevant Page Object — not every test that touches that element.
# ezra-qa
