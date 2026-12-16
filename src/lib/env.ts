import { z } from "zod";

const PublicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z
    .string()
    .url()
    .optional()
    .default("http://localhost:3000"),
});

const ServerEnvSchema = z.object({
  DATABASE_URL: z.string().min(1).optional(),
  GEMINI_API_KEY: z.string().min(1).optional(),
  RESEND_API_KEY: z.string().min(1).optional(),
  RESEND_FROM_EMAIL: z.string().email().optional(),
  LLM_DAILY_SPEND_CAP_USD: z.coerce.number().positive().max(20).default(5),
  LLM_MAX_INPUT_CHARS: z.coerce.number().int().min(100).max(10000).default(2000),
  RATE_LIMIT_MAX_REQUESTS_PER_HOUR: z.coerce
    .number()
    .int()
    .min(1)
    .max(500)
    .default(20),
});

export function getPublicEnv() {
  return PublicEnvSchema.parse({
    NEXT_PUBLIC_APP_URL:
      process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  });
}

export function getServerEnv() {
  if (typeof window !== "undefined") {
    throw new Error(
      "Security violation: getServerEnv() cannot be called in client-side code.",
    );
  }

  return ServerEnvSchema.parse({
    DATABASE_URL: process.env.DATABASE_URL || undefined,
    GEMINI_API_KEY: process.env.GEMINI_API_KEY || undefined,
    RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
    RESEND_FROM_EMAIL: process.env.RESEND_FROM_EMAIL || undefined,
    LLM_DAILY_SPEND_CAP_USD: process.env.LLM_DAILY_SPEND_CAP_USD,
    LLM_MAX_INPUT_CHARS: process.env.LLM_MAX_INPUT_CHARS,
    RATE_LIMIT_MAX_REQUESTS_PER_HOUR:
      process.env.RATE_LIMIT_MAX_REQUESTS_PER_HOUR,
  });
}

export function getCredentialReadiness() {
  const env = getServerEnv();
  return {
    databaseConfigured: Boolean(env.DATABASE_URL),
    geminiConfigured: Boolean(env.GEMINI_API_KEY),
    resendConfigured: Boolean(env.RESEND_API_KEY && env.RESEND_FROM_EMAIL),
  };
}
