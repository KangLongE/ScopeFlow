import { z } from "zod";
import { validateDeploymentEnvironment } from "./deployment-environment";
import { ApiError } from "./errors";

const schema = z.object({
  DATABASE_URL: z.string().min(1).refine(value => value.startsWith("postgresql://") || value.startsWith("postgres://"), "DATABASE_URL must be PostgreSQL"),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  FRONTEND_URL: z.url(),
  COOKIE_DOMAIN: z.string().trim().optional().transform(value => value || undefined),
  GROQ_API_KEY: z.string().trim().min(1).optional(),
  AI_PROVIDER: z.literal("groq").default("groq"),
  AI_FAST_MODEL: z.string().min(1).default("openai/gpt-oss-20b"),
  AI_STANDARD_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  AI_REASONING_MODEL: z.string().min(1).default("openai/gpt-oss-120b"),
  AI_MODEL_PRICES: z.string().refine(value => { try { return typeof JSON.parse(value) === "object"; } catch { return false; } }, "AI_MODEL_PRICES must be JSON").default("{}"),
  AI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(90000).default(45000),
  AI_MAX_OUTPUT_TOKENS: z.coerce.number().int().min(512).max(12000).default(6000),
  AI_REQUEST_TOKEN_BUDGET: z.coerce.number().int().min(2048).max(131072).default(8000),
});

export function parseAppEnvironment(values: Record<string, string | undefined>) {
  const environment = validateDeploymentEnvironment(values);
  const key = environment === "development" ? undefined : environment === "test" ? "test-only" : values.GROQ_API_KEY;
  const parsed = schema.parse({ ...values, GROQ_API_KEY: key });
  if ((environment === "preview" || environment === "production") && !parsed.GROQ_API_KEY) {
    throw new Error("Environment configuration failed: GROQ_API_KEY_REQUIRED");
  }
  return { ...parsed, AI_PROVIDER: environment === "development" ? "disabled" as const : parsed.AI_PROVIDER };
}

let cached: ReturnType<typeof parseAppEnvironment> | undefined;
export function env() { return cached ??= parseAppEnvironment(process.env); }
export const getEnv = env;
export function validateEnv() { env(); }

export function requireAIEnabled() {
  const env = getEnv();
  if (!env.GROQ_API_KEY) throw new ApiError("AI_DISABLED", "로컬 개발 환경에서는 AI가 꺼져 있습니다. 수동 검토를 계속할 수 있습니다.", 403);
  return { ...env, GROQ_API_KEY: env.GROQ_API_KEY };
}
