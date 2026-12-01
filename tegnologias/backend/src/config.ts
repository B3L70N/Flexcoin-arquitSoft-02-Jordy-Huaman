import "dotenv/config";
import { z } from "zod";
import { getAddress } from "viem";

const checksumAddress = z.string()
  .regex(/^0x[a-fA-F0-9]{40}$/)
  .refine((value) => {
    try {
      getAddress(value);
      return true;
    } catch {
      return false;
    }
  }, "must be a valid checksummed EVM address");

const booleanFromString = z
  .enum(["true", "false"])
  .default("false")
  .transform((value) => value === "true");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(3000),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
  DATABASE_URL: z.string().url(),
  JWT_ACCESS_SECRET: z.string().min(32),
  APP_ORIGIN: z.string().url(),
  COOKIE_SECURE: booleanFromString,
  DATABASE_SSL: booleanFromString,
  POLYGON_CHAIN_ID: z.enum(["137", "80002"]).default("80002").transform(Number),
  POLYGON_AMOY_USDC_ADDRESS: z
    .union([z.literal(""), checksumAddress])
    .default(""),
  AI_PROVIDER: z.enum(["fake", "groq"]).optional(),
  GROQ_API_KEY: z.string().default(""),
  GROQ_MODEL: z.string().min(1).default("openai/gpt-oss-20b"),
  AI_REQUEST_TIMEOUT_MS: z.coerce.number().int().min(1000).max(30000).default(8000),
  OUTBOX_POLL_INTERVAL_MS: z.coerce.number().int().min(500).max(60000).default(5000),
  OUTBOX_BATCH_SIZE: z.coerce.number().int().min(1).max(100).default(10),
  OUTBOX_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(30).default(8),
  ENABLE_INLINE_OUTBOX_WORKER: z.enum(["true", "false"]).default("true").transform((value) => value === "true"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  throw new Error(`Invalid environment configuration: ${parsedEnv.error.message}`);
}

if (parsedEnv.data.NODE_ENV === "production" && !parsedEnv.data.COOKIE_SECURE) {
  throw new Error("COOKIE_SECURE must be true in production");
}
if (parsedEnv.data.NODE_ENV === "production" && parsedEnv.data.TRUST_PROXY_HOPS < 1) {
  throw new Error("TRUST_PROXY_HOPS must be at least 1 in production behind HTTPS proxy");
}
const aiProvider = parsedEnv.data.AI_PROVIDER ??
  (parsedEnv.data.NODE_ENV === "production" ? "groq" : "fake");
if (aiProvider === "groq" && !parsedEnv.data.GROQ_API_KEY) {
  throw new Error("GROQ_API_KEY is required when AI_PROVIDER=groq");
}

export const config = {
  nodeEnv: parsedEnv.data.NODE_ENV,
  port: parsedEnv.data.PORT,
  trustProxyHops: parsedEnv.data.TRUST_PROXY_HOPS,
  databaseUrl: parsedEnv.data.DATABASE_URL,
  databaseSsl: parsedEnv.data.DATABASE_SSL,
  jwtAccessSecret: parsedEnv.data.JWT_ACCESS_SECRET,
  appOrigin: new URL(parsedEnv.data.APP_ORIGIN).origin,
  cookieSecure: parsedEnv.data.COOKIE_SECURE,
  polygonChainId: parsedEnv.data.POLYGON_CHAIN_ID,
  polygonAmoyUsdcAddress: parsedEnv.data.POLYGON_AMOY_USDC_ADDRESS || undefined,
  aiProvider,
  groqApiKey: parsedEnv.data.GROQ_API_KEY,
  groqModel: parsedEnv.data.GROQ_MODEL,
  aiRequestTimeoutMs: parsedEnv.data.AI_REQUEST_TIMEOUT_MS,
  outboxPollIntervalMs: parsedEnv.data.OUTBOX_POLL_INTERVAL_MS,
  outboxBatchSize: parsedEnv.data.OUTBOX_BATCH_SIZE,
  outboxMaxAttempts: parsedEnv.data.OUTBOX_MAX_ATTEMPTS,
  enableInlineOutboxWorker: parsedEnv.data.ENABLE_INLINE_OUTBOX_WORKER,
};
