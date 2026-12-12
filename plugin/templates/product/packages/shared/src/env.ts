import { z } from "zod";

// Every service variable is optional, because locally each adapter works without its key.
// Production checks run in assertProductionEnv(), which /deploy wires into the build.
const optional = z.string().trim().min(1).optional().catch(undefined);

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_CONTACT_EMAIL: optional,
  NEXT_PUBLIC_SUPABASE_URL: optional, // founder:db
  NEXT_PUBLIC_SUPABASE_ANON_KEY: optional, // founder:db
  SUPABASE_SERVICE_ROLE_KEY: optional, // founder:db
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: optional, // founder:captcha
  TURNSTILE_SECRET_KEY: optional, // founder:captcha
  STRIPE_SECRET_KEY: optional, // founder:payments
  STRIPE_WEBHOOK_SECRET: optional, // founder:payments
  NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY: optional, // founder:payments
  RESEND_API_KEY: optional, // founder:email
  EMAIL_FROM: optional, // founder:email
  NEXT_PUBLIC_POSTHOG_KEY: optional, // founder:analytics
  NEXT_PUBLIC_POSTHOG_HOST: optional, // founder:analytics
  SENTRY_DSN: optional,
  APP_VERSION: optional, // the deployed commit, set by the host or the deploy step
  UPSTASH_REDIS_REST_URL: optional, // founder:ratelimit
  UPSTASH_REDIS_REST_TOKEN: optional, // founder:ratelimit
});

export type ServerEnv = z.infer<typeof schema>;

/** Parses process.env on every call, so tests can change variables between calls. Server code only. */
export function serverEnv(source: Record<string, string | undefined> = process.env): ServerEnv {
  const parsed = schema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.issues.map((i) => i.path.join(".")).join(", ")}`);
  }
  return parsed.data;
}

/** Variables production can't run without. /deploy adds this check to the production build. */
export const PRODUCTION_REQUIRED = [
  "NEXT_PUBLIC_SUPABASE_URL", // founder:db
  "NEXT_PUBLIC_SUPABASE_ANON_KEY", // founder:db
  "SUPABASE_SERVICE_ROLE_KEY", // founder:db
  "TURNSTILE_SECRET_KEY", // founder:captcha
  "RESEND_API_KEY", // founder:email
  "EMAIL_FROM", // founder:email
] as const satisfies readonly (keyof ServerEnv)[];

export function assertProductionEnv(env: ServerEnv = serverEnv()): void {
  const missing = PRODUCTION_REQUIRED.filter((key) => !env[key]);
  if (missing.length > 0) throw new Error(`Missing production variables: ${missing.join(", ")}`);
}
