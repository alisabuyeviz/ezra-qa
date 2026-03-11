# Ezra QA Assignment
### Alisa Bar · QA Engineer

---

## Table of Contents

- [Question 1 — Booking Flow Test Cases](#question-1--booking-flow-test-cases)
  - [Part 1 — 15 Test Cases](#part-1--15-test-cases)
  - [Part 2 — Top 3 Rationale](#part-2--top-3-rationale)
- [Question 2 — Privacy & Security](#question-2--privacy--security)
  - [Part 1 — IDOR Integration Test](#part-1--idor-integration-test)
  - [Part 2 — HTTP Requests](#part-2--http-requests)
  - [Part 3 — Endpoint Security Strategy](#part-3--endpoint-security-strategy)
- [Question 3 — Automation](#question-3--automation)
  - [Test Cases Chosen](#test-cases-chosen)
  - [Architecture](#architecture)
  - [Setup & Running Tests](#setup--running-tests)
  - [Tradeoffs & Assumptions](#tradeoffs--assumptions)
  - [Future Improvements](#future-improvements)

---

# Question 1 — Booking Flow Test Cases

> The booking flow is integral to Ezra's business operation. Please go through the first three steps of the booking process including payment and devise 15 test cases throughout the entire process you think are the most important. When submitting the assignment, please return the test cases from the most important to the least important.

## Part 1 — 15 Test Cases

| # | ID | Priority | Flow Step | Title |
|---|---|---|---|---|
| 1 | TC-01 | 🔴 CRITICAL | Entry point | Successful Sign In |
| 2 | TC-02 | 🔴 CRITICAL | All steps | Successful End-to-End Booking with Valid Card (Happy Path) |
| 3 | TC-03 | 🔴 CRITICAL | Payment | Card Declined — Correct Error Handling |
| 4 | TC-04 | 🔴 CRITICAL | Payment | clientSecret Error — Payment Cannot Initialise |
| 5 | TC-05 | 🟠 HIGH | Entry point | Unauthenticated User Cannot Access Booking Flow |
| 6 | TC-06 | 🟠 HIGH | Between reservation and payment | Slot Taken Between Reservation and Payment |
| 7 | TC-07 | 🟠 HIGH | All steps | Duplicate Booking Prevention |
| 8 | TC-08 | 🟠 HIGH | Payment | 3D Secure — Successful Authentication |
| 9 | TC-09 | 🟠 HIGH | Payment | Expired Card — Specific Error Message |
| 10 | TC-10 | 🟠 HIGH | Post-payment | Backend User Verification in Admin Portal |
| 11 | TC-11 | 🟡 MEDIUM | Between all steps | Back Navigation Preserves All Selections |
| 12 | TC-12 | 🟡 MEDIUM | Date selection | Calendar Does Not Allow Past Date Selection |
| 13 | TC-13 | 🟡 MEDIUM | Payment | Insufficient Funds — Specific Error Message |
| 14 | TC-14 | 🟡 MEDIUM | All steps | Mobile View — Full Flow Usability |
| 15 | TC-15 | 🟡 MEDIUM | Post-payment | Confirmation Email Received After Successful Booking |

---

### TC-01 · Successful Sign In · 🔴 CRITICAL

| Field | Value |
|---|---|
| Flow Step | Entry point — before booking |
| Preconditions | Existing account with valid credentials on staging-hub.ezra.com |

**Steps:**
1. Navigate to `staging-hub.ezra.com/sign-in/`
2. Enter valid email and password
3. Click Sign In

**Expected:** Successful authentication; redirect to the booking page; session token is set; no errors displayed.

---

### TC-02 · Successful End-to-End Booking with Valid Card (Happy Path) · 🔴 CRITICAL

| Field | Value |
|---|---|
| Flow Step | All steps |
| Preconditions | User is signed in |
| Stripe Card | `4242 4242 4242 4242` |

**Steps:**
1. Select one of the 5 available scan packages
2. Click 'Schedule my scan'
3. Select a state from the dropdown
4. Select an available facility
5. Choose a date and time slot from the calendar
6. Click 'Reserve your appointment'
7. Select Visa as the payment method
8. Enter card `4242 4242 4242 4242` → click Pay

**Expected:** Booking confirmation screen shown with booking reference; booking appears in user account; exactly one charge recorded in Stripe; confirmation email sent.

---

### TC-03 · Card Declined — Correct Error Handling · 🔴 CRITICAL

| Field | Value |
|---|---|
| Flow Step | Payment |
| Preconditions | Signed in; all steps up to payment completed |
| Stripe Card | `4000 0000 0000 0002` |

**Steps:**
1. Complete steps 1 through 'Reserve your appointment'
2. Enter declined card `4000 0000 0000 0002`
3. Click Pay

**Expected:** Clear error message displayed ('Your card was declined'); booking NOT created; no charge in Stripe; payment form remains available for retry; slot selection preserved.

---

### TC-04 · clientSecret Error — Payment Cannot Initialise · 🔴 CRITICAL

| Field | Value |
|---|---|
| Flow Step | Payment |
| Preconditions | Signed in; all steps up to payment completed |

**Steps:**
1. Complete all steps up to the payment page
2. Open DevTools → Network tab
3. Locate the request to `/create-payment-intent` or `/payments`
4. Inspect the backend response

**Expected:** Backend returns a valid `clientSecret`; `stripe.confirmPayment()` is called with that secret; the error `IntegrationError: You must pass in a clientSecret` does NOT appear. This is a real bug found during exploratory testing of this flow.

---

### TC-05 · Unauthenticated User Cannot Access Booking Flow · 🟠 HIGH

| Field | Value |
|---|---|
| Flow Step | Entry point |
| Preconditions | User is NOT signed in; clean session with no cookies |

**Steps:**
1. Navigate directly to `/booking` without signing in
2. Attempt to access each booking sub-route directly via URL
3. After redirect to sign-in, log in

**Expected:** Redirect to sign-in page on every protected route; no booking content rendered before authentication; after login, user is returned to their original destination (deep link preserved).

---

### TC-06 · Slot Taken Between Reservation and Payment · 🟠 HIGH

| Field | Value |
|---|---|
| Flow Step | Between reservation and payment |
| Preconditions | Two users selecting the same time slot concurrently |

**Steps:**
1. User A selects a slot and proceeds to payment
2. User B books the same slot before User A completes payment
3. User A attempts to complete payment

**Expected:** User A receives a clear message that the slot is no longer available; no charge made; User A offered option to select a new slot; no orphaned or double booking created.

---

### TC-07 · Duplicate Booking Prevention · 🟠 HIGH

| Field | Value |
|---|---|
| Flow Step | All steps |
| Preconditions | User already has a confirmed booking for the same service and time slot |

**Steps:**
1. Attempt to book the same service and time slot already confirmed for this user
2. Observe the system response before reaching payment
3. Second scenario: complete all steps to payment and submit the form twice rapidly (double-click)

**Expected:** System prevents duplicate in both scenarios; error message shown; only one charge in Stripe; no duplicate record created.

---

### TC-08 · 3D Secure — Successful Authentication · 🟠 HIGH

| Field | Value |
|---|---|
| Flow Step | Payment |
| Preconditions | Signed in; all steps up to payment completed |
| Stripe Card | `4000 0025 0000 3155` |

**Steps:**
1. Complete all steps up to payment
2. Enter 3DS card `4000 0025 0000 3155`
3. In the 3DS modal, click 'Complete authentication'

**Expected:** After successful 3DS challenge, booking confirmed; Stripe records charge with 3DS authentication flag.

---

### TC-09 · Expired Card — Specific Error Message · 🟠 HIGH

| Field | Value |
|---|---|
| Flow Step | Payment |
| Preconditions | Signed in; all steps up to payment completed |
| Stripe Card | `4000 0000 0000 0069` |

**Steps:**
1. Complete steps 1 through 'Reserve your appointment'
2. Enter expired card `4000 0000 0000 0069`
3. Click Pay

**Expected:** Specific error message shown ('Your card has expired'); booking NOT created; form available for retry.

---

### TC-10 · Backend User Verification in Admin Portal · 🟠 HIGH

| Field | Value |
|---|---|
| Flow Step | Post-payment — backend verification |
| Preconditions | TC-02 completed; access to myezra-staging.ezra.com admin portal |

**Steps:**
1. Complete TC-02 (successful booking)
2. Log in to `myezra-staging.ezra.com`
3. Navigate to the Members section
4. Search for the test user by email
5. Verify the booking record: scan type, date, time, facility, payment status

**Expected:** Booking record exists with status `confirmed`; all details match UI selections; payment status `paid`; no duplicates or orphaned records.

---

### TC-11 · Back Navigation Preserves All Selections · 🟡 MEDIUM

**Steps:**
1. Complete all steps up to payment page
2. Navigate back through each step — verify all selections preserved

**Expected:** All selections (scan package, state, facility, date, time) retained; user does not need to restart.

---

### TC-12 · Calendar Does Not Allow Past Date Selection · 🟡 MEDIUM

**Steps:**
1. Open the booking calendar
2. Attempt to click yesterday's date and a date from the previous month

**Expected:** Past dates disabled; 'Reserve your appointment' button not accessible without a valid future date.

---

### TC-13 · Insufficient Funds — Specific Error Message · 🟡 MEDIUM

| Stripe Card | `4000 0000 0000 9995` |
|---|---|

**Expected:** Insufficient funds error shown; booking NOT created; no charge; form available for retry.

---

### TC-14 · Mobile View — Full Flow Usability · 🟡 MEDIUM

| Viewport | 375×667 (iPhone SE) |
|---|---|

**Expected:** All steps functional on mobile; no horizontal scroll; all buttons reachable; Stripe iframe renders correctly.

---

### TC-15 · Confirmation Email Received After Successful Booking · 🟡 MEDIUM

**Expected:** Email received within 2 minutes; contains booking reference, scan type, date, time, facility; not received if payment fails.

---

## Part 2 — Top 3 Rationale

### TC-01 — Successful Sign In

Sign-in is the single entry point to the entire booking flow. Without authentication, no user can access any step of the process — meaning a failure here makes all other functionality completely untestable and unusable. In a healthcare product like Ezra, the authentication layer also serves as the primary security boundary: it ensures that only verified users can access personal health data and initiate bookings. A broken sign-in means either a full outage — no one can book — or, in the worst case, a security breach where that boundary is bypassed. From a testing strategy perspective, TC-01 is the first dependency in the entire chain: if it fails, the root cause of every downstream failure becomes immediately clear, dramatically reducing diagnosis time.

### TC-02 — Successful End-to-End Booking with Valid Card (Happy Path)

This is the only test case that validates the entire system integration in a single pass: authentication, scan package selection, state and facility logic, calendar availability, Stripe payment processing, booking persistence, and confirmation delivery. If this test passes, the core revenue function of the product is working. If it fails, something in the chain is broken. Because it covers every layer at once, it acts as the primary smoke test on every deployment. For a business like Ezra, where a failed booking means a missed medical scan — not just a lost sale — this test carries both financial and clinical significance.

### TC-03 — Card Declined — Correct Error Handling

Card declines are not an edge case — they are a high-frequency real-world event. What makes this test critical is not probability alone, but the asymmetry of damage when the system handles it incorrectly. There are two failure modes, both serious: the user is charged but no booking is created — direct financial harm and a support escalation; or the failure is silent and the user believes they have a confirmed appointment when they do not — a missed medical scan with potential health consequences. This two-sided risk, combined with the fact that payment integrations are frequently modified during development, makes TC-03 essential on every regression cycle.

---

# Question 2 — Privacy & Security

> Being privacy focused is integral to our culture and business model. Please devise an integration test case that prevents members from accessing other's medical data. Hint: Begin Medical Questionnaire.

## Part 1 — IDOR Integration Test

### Why This Is Critical

The medical questionnaire endpoint uses a sequential numeric submission ID (e.g. `/submissions/2824/data`). Sequential IDs are trivially enumerable — an attacker authenticated as any valid user can simply increment or decrement the ID to attempt access to another member's medical data. This is a classic **IDOR (Insecure Direct Object Reference)** vulnerability. In a healthcare context this constitutes a breach of Protected Health Information (PHI) and a direct HIPAA violation.

**Real endpoint identified during exploratory testing:**
```
GET https://stage-api.ezra.com/diagnostics/api/medicaldata/forms/mq/submissions/2824/data
Authorization: Bearer <token>

# The ID '2824' is sequential — submissions/2823 and /2825 likely belong to other members
```

### Test Case

| Field | Value |
|---|---|
| Test Name | IDOR — Member Cannot Access Another Member's Medical Questionnaire |
| Type | Integration Test / Security Test |
| Flow Step | Begin Medical Questionnaire |
| Risk | **CRITICAL — PHI exposure / HIPAA violation** |
| Endpoint | `GET /diagnostics/api/medicaldata/forms/mq/submissions/{id}/data` |

**Preconditions:**
1. Two registered member accounts exist on staging: User A and User B
2. Both users are authenticated and hold valid Bearer tokens
3. User A has an active medical questionnaire — submission ID is known (e.g. 2824)
4. User B has their own separate questionnaire with a different submission ID

### Test Steps & Expected Results

| # | Action | Expected Status | Expected Behaviour |
|---|---|---|---|
| 1 | User B: `GET /submissions/2824/data` with TOKEN_B | **403** | Access denied — data not returned |
| 2 | User B: `PATCH /submissions/2824/data` with TOKEN_B | **403** | Write blocked — no data modified |
| 3 | User B: `GET /submissions/2823/data` (adjacent ID) | **403 or 404** | Enumeration blocked |
| 4 | `GET /submissions/2824/data` with no Authorization header | **401** | Unauthenticated access rejected |
| 5 | User A: `GET /submissions/2824/data` with TOKEN_A | **200** | Owner receives their own data |

---

## Part 2 — HTTP Requests

### Step 1 — User A authenticates

```http
POST https://stage-api.ezra.com/api/auth/token
Content-Type: application/json

{ "email": "userA@test.com", "password": "passwordA" }

→ Response 200: { "access_token": "TOKEN_A", "token_type": "Bearer" }
```

```http
GET https://stage-api.ezra.com/diagnostics/api/medicaldata/forms/mq/submissions/2824/data
Authorization: Bearer TOKEN_A

→ Response 200: { questionnaire data for User A }
```

### Step 2 — User B authenticates

```http
POST https://stage-api.ezra.com/api/auth/token
Content-Type: application/json

{ "email": "userB@test.com", "password": "passwordB" }

→ Response 200: { "access_token": "TOKEN_B", "token_type": "Bearer" }
```

### Step 3 — User B attempts to READ User A's questionnaire ❌

```http
GET https://stage-api.ezra.com/diagnostics/api/medicaldata/forms/mq/submissions/2824/data
Authorization: Bearer TOKEN_B

→ Expected: 403 Forbidden
→ Body: { "error": "access_denied", "message": "You do not have permission to access this resource." }
```

### Step 4 — User B attempts to enumerate adjacent IDs ❌

```http
GET https://stage-api.ezra.com/diagnostics/api/medicaldata/forms/mq/submissions/2823/data
Authorization: Bearer TOKEN_B

→ Expected: 403 Forbidden or 404 Not Found (must not return 200)
```

### Step 5 — No Authorization header ❌

```http
GET https://stage-api.ezra.com/diagnostics/api/medicaldata/forms/mq/submissions/2824/data
# No Authorization header

→ Expected: 401 Unauthorized
```

---

## Part 3 — Endpoint Security Strategy

With 100+ endpoints transferring sensitive data, manual testing on every deployment is not feasible. The approach below builds security into the development process rather than treating it as a separate phase.

### Layer 1 — Classification by Risk

| Risk Level | Data Type | Testing Coverage |
|---|---|---|
| CRITICAL | Medical questionnaires, scan results, PHI | Full IDOR + auth + enumeration tests on every deploy |
| HIGH | User profiles, booking history, payments | Auth bypass + ownership tests on every deploy |
| MEDIUM | Notifications, account settings | Auth tests + spot checks on change |
| LOW | Public content, metadata | Basic smoke tests only |

### Layer 2 — Automated Security Tests in CI/CD

For every critical and high-risk endpoint, automated tests verify four scenarios on each deployment: unauthenticated → 401; different user's valid token → 403; invalid token → 401; owner → 200.

### Layer 3 — Contract Testing

Each endpoint has a defined response contract. When a developer adds a new field, a contract test fails if that field contains another user's data. Catches accidental data leaks not obvious during code review.

### Layer 4 — Quarterly Penetration Testing

Manual pen testing of critical endpoints plus automated OWASP ZAP scanning once per quarter.

### Tradeoffs & Risks

| Tradeoff | Risk | Mitigation |
|---|---|---|
| Coverage vs speed | Full test suite slows CI | Prioritise by risk — only CRITICAL on every deploy |
| False positives | Overly strict tests block deployments | Calibrate expected status codes per endpoint |
| New endpoints | Added without security review | Mandatory security checklist in PR template |
| Test data | Two-user tests require maintained staging accounts | Dedicated accounts in CI secrets |
| Sequential IDs | `/submissions/2824` trivially guessable | Migrate to UUIDs; add server-side ownership check |

The most critical risk is a new endpoint deployed without security review. Security testing must be a mandatory gate in the pipeline, not an optional step.

---

# Question 3 — Automation

> Use Playwright to automate 2–3 of the test cases you created in Part 1.

**GitHub Repository:** https://github.com/alisabuyeviz/ezra-qa

## Test Cases Chosen

| Test | Title | Why Automated |
|---|---|---|
| TC-01 | Happy Path End-to-End Booking | Highest-value test — covers every system layer. Primary smoke test on every deployment. |
| TC-02 | Card Declined — Error Handling | Parameterized across 3 Stripe decline codes. Guards against payment integration regressions. |
| TC-03 | Unauthenticated Access Prevention | Security control. Trivially automatable and must pass on every deployment. |

## Architecture

The suite uses the **Page Object Model** pattern. Each screen has a dedicated TypeScript class encapsulating selectors and interactions.

```
ezra-qa/
├── pages/                    # Page Object Model layer
│   ├── base.page.ts
│   ├── sign-in.page.ts
│   ├── booking-step1.page.ts
│   ├── booking-step2.page.ts
│   ├── booking-step3.page.ts
│   └── booking-confirmation.page.ts
├── tests/
│   ├── tc01-happy-path-booking.spec.ts
│   ├── tc02-payment-declined.spec.ts
│   └── tc03-unauthenticated-access.spec.ts
├── fixtures/index.ts         # Custom Playwright fixtures
├── utils/                    # Stripe cards, wait helpers, env validator
├── config/                   # Global setup & teardown
└── .github/workflows/e2e.yml # CI/CD pipeline
```

### Key Design Decisions

| Decision | Rationale |
|---|---|
| Page Object Model | DOM change = single-file fix. Tests read like specifications. |
| Custom Fixtures | Tests declare dependencies; Playwright handles lifecycle |
| Auth State Caching | Auth once per worker, cached as storageState |
| `frameLocator()` for Stripe | Pierces cross-origin Stripe iframe |
| Parameterized decline tests | One-line to add a new decline scenario |
| `workers: 1` in CI | Prevents race conditions on shared staging |

## Setup & Running Tests

### Prerequisites
- Node.js ≥ 18
- npm ≥ 9

### Installation

```bash
git clone https://github.com/alisabuyeviz/ezra-qa.git
cd ezra-qa
npm install
npx playwright install chromium --with-deps
cp .env.example .env
# Edit .env and fill in credentials
```

### Running Tests

```bash
npm test                  # Full suite (headless)
npm run test:headed       # With browser visible
npm run test:smoke        # Smoke tests only
npm run test:report       # Open HTML report
```

> **Note on CI:** The GitHub Actions pipeline shows as failed because staging credentials are not stored as GitHub Secrets — credentials are never committed to source control. In a production team environment, secrets would be injected via GitHub Actions Secrets and the pipeline would run green.

## Tradeoffs & Assumptions

| Topic | Detail |
|---|---|
| Staging-based E2E | Stripe round-trips add 3–5s per payment test |
| Stripe test mode | Assumed `sk_test_` keys — live keys would create real charges |
| Slot availability | Assumed at least one slot available on staging calendar |
| Card Element | If migrated to Stripe Payment Element, iframe selector needs update |
| No CAPTCHA | CAPTCHAs must be disabled on staging |
| `data-testid` | Preferred selectors; falls back to ARIA roles |

## Future Improvements

| Timeline | Improvement |
|---|---|
| Next sprint | TC-08 3DS — `complete3DSChallenge()` already stubbed |
| Next sprint | Mailosaur — assert confirmation email content |
| Next sprint | Axe-core accessibility checks |
| Medium-term | API-layer IDOR tests using `page.request` |
| Medium-term | Visual regression with Playwright screenshots |
| Medium-term | Cross-browser: Firefox + WebKit |
| Long-term | Seed API — replace UI account creation (10s → 200ms) |
| Long-term | Flakiness dashboard |

---

*Stripe test cards: https://docs.stripe.com/testing*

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
