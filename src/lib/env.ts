/**
 * Centralized environment access + feature flags.
 *
 * The app is designed to run with the *minimum* set of variables (DATABASE_URL
 * + JWT_SECRET). Every optional integration (GitHub OAuth, AI, webhooks) is
 * gated behind a feature flag so the product degrades gracefully instead of
 * crashing when a key is absent — critical for a zero-config demo.
 */

export const env = {
  DATABASE_URL: process.env.DATABASE_URL ?? "",
  JWT_SECRET: process.env.JWT_SECRET ?? "dev-insecure-secret-change-me",
  // Optional dedicated key for encrypting stored secrets (GitHub tokens) at
  // rest. Falls back to JWT_SECRET when unset.
  TOKEN_ENCRYPTION_KEY: process.env.TOKEN_ENCRYPTION_KEY ?? "",
  APP_URL: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",

  GITHUB_CLIENT_ID: process.env.GITHUB_CLIENT_ID ?? "",
  GITHUB_CLIENT_SECRET: process.env.GITHUB_CLIENT_SECRET ?? "",
  GITHUB_WEBHOOK_SECRET: process.env.GITHUB_WEBHOOK_SECRET ?? "",

  AI_PROVIDER: (process.env.AI_PROVIDER ?? "gemini").toLowerCase(),
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? "",
  GEMINI_MODEL: process.env.GEMINI_MODEL ?? "gemini-2.0-flash",
  // Comma-separated models tried in order if the primary model errors (e.g. a
  // model name not available for the given key). Makes the assistant resilient
  // to Google renaming / retiring model ids.
  GEMINI_FALLBACK_MODELS:
    process.env.GEMINI_FALLBACK_MODELS ?? "gemini-1.5-flash,gemini-1.5-flash-8b",
  OPENAI_API_KEY: process.env.OPENAI_API_KEY ?? "",
  OPENAI_MODEL: process.env.OPENAI_MODEL ?? "gpt-4o-mini",
  // Max agentic tool-calling rounds per question before the model must answer.
  AI_MAX_TOOL_STEPS: Number(process.env.AI_MAX_TOOL_STEPS ?? 5),

  CRON_SECRET: process.env.CRON_SECRET ?? "",

  DEMO_EMAIL: process.env.DEMO_EMAIL ?? "demo@devhub.dev",
  DEMO_PASSWORD: process.env.DEMO_PASSWORD ?? "demodemo",

  NODE_ENV: process.env.NODE_ENV ?? "development",
} as const;

/**
 * Fail closed in production: a missing or weak JWT secret would let anyone forge
 * a session for any user (full account takeover). In development we allow the
 * built-in default for zero-config DX.
 */
// Checked at runtime only — `next build` also sets NODE_ENV=production, and we
// don't want a missing build-time secret to break compilation.
if (env.NODE_ENV === "production" && process.env.NEXT_PHASE !== "phase-production-build") {
  const raw = process.env.JWT_SECRET;
  if (!raw || raw.length < 32 || raw === "dev-insecure-secret-change-me") {
    throw new Error(
      "JWT_SECRET must be set to a strong value (32+ characters) in production. " +
        "Generate one with: openssl rand -base64 48",
    );
  }
}

export const features = {
  /** GitHub OAuth "Connect with GitHub" button is available. */
  githubOAuth: Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET),
  /** GitHub webhook signature verification is configured. */
  githubWebhooks: Boolean(env.GITHUB_WEBHOOK_SECRET),
  /** An LLM key is present; otherwise the assistant uses the rule-based engine. */
  aiLlm:
    (env.AI_PROVIDER === "gemini" && Boolean(env.GEMINI_API_KEY)) ||
    (env.AI_PROVIDER === "openai" && Boolean(env.OPENAI_API_KEY)),
  /** Cron endpoints are protected by a shared secret. */
  cronSecured: Boolean(env.CRON_SECRET),
} as const;

/** Values that are safe to send to the browser. */
export const publicFeatures = {
  githubOAuth: features.githubOAuth,
  aiLlm: features.aiLlm,
} as const;

export function isProd() {
  return env.NODE_ENV === "production";
}
