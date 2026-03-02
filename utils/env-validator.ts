// utils/env-validator.ts
// Validates required environment variables at startup.
// Fails fast with a clear, actionable error rather than a cryptic
// "Cannot read properties of undefined" deep inside a test.

export function validateEnv(required: string[]): void {
  const missing = required.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `[env-validator] Missing required environment variables:\n` +
      missing.map((k) => `  - ${k}`).join('\n') +
      `\n\nCopy .env.example to .env and fill in the values.`
    );
  }
}
