import { z } from 'zod';

const BASE64_32_BYTE_SCHEMA = z
  .string()
  .min(1, 'Encryption key is required')
  .refine(
    (value) => {
      try {
        return Buffer.from(value, 'base64').length === 32;
      } catch {
        return false;
      }
    },
    { message: 'CLINIC_ENCRYPTION_KEY must decode to exactly 32 bytes (base64)' }
  );

const BooleanStringSchema = z
  .enum(['true', 'false', '1', '0', ''])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const PreviousKeysSchema = z
  .string()
  .optional()
  .default('{}')
  .transform((raw, ctx): Record<string, string> => {
    const trimmed = raw.trim();
    if (!trimmed) return {};
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      ctx.addIssue({
        code: 'custom',
        message: 'CLINIC_ENCRYPTION_PREVIOUS_KEYS must be valid JSON object',
      });
      return z.NEVER;
    }

    const recordSchema = z.record(z.string().min(1), BASE64_32_BYTE_SCHEMA);
    const result = recordSchema.safeParse(parsed);
    if (!result.success) {
      ctx.addIssue({
        code: 'custom',
        message: 'CLINIC_ENCRYPTION_PREVIOUS_KEYS values must be 32-byte base64 keys',
      });
      return z.NEVER;
    }
    return result.data;
  });

const ServerEnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    APP_URL: z.url().default('http://localhost:3000'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    CLINIC_ENCRYPTION_KEY: BASE64_32_BYTE_SCHEMA,
    CLINIC_ENCRYPTION_KEY_ID: z
      .string()
      .regex(/^[a-zA-Z0-9_-]{1,16}$/, 'CLINIC_ENCRYPTION_KEY_ID must be 1-16 safe chars')
      .default('k1'),
    CLINIC_ENCRYPTION_PREVIOUS_KEYS: PreviousKeysSchema,
    CLINIC_HMAC_SECRET: z.string().min(32, 'CLINIC_HMAC_SECRET must be at least 32 characters'),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().default(''),
    TURNSTILE_SECRET_KEY: z.string().default(''),
    TURNSTILE_BYPASS_DEV: BooleanStringSchema,
    AI_PROVIDER: z.enum(['gemini', 'groq', 'ollama', 'disabled']).default('gemini'),
    GEMINI_API_KEY: z.string().optional().default(''),
    GEMINI_MODEL: z.string().default('gemini-3.5-flash-lite'),
    GROQ_API_KEY: z.string().optional().default(''),
    GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
    OLLAMA_BASE_URL: z.url().default('http://localhost:11434'),
    OLLAMA_MODEL: z.string().default('medgemma:4b'),
    ENABLE_BEFORE_AFTER: BooleanStringSchema,
    ENABLE_ONLINE_CONSULTATION: BooleanStringSchema,
    ENABLE_AI_ASSIST: z
      .enum(['true', 'false', '1', '0', ''])
      .optional()
      .transform((v) => (v === undefined || v === '' ? true : v === 'true' || v === '1')),
    CLINICIAN_ADMIN_PASSWORD: z.string().optional().default(''),
    COORDINATOR_PASSWORD: z.string().optional().default(''),
    GOOGLE_CALENDAR_ID: z.string().optional().default(''),
    GOOGLE_SERVICE_ACCOUNT_EMAIL: z.string().optional().default(''),
    GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: z.string().optional().default(''),
    WHATSAPP_CLOUD_ACCESS_TOKEN: z.string().optional().default(''),
    WHATSAPP_CLOUD_PHONE_NUMBER_ID: z.string().optional().default(''),
    WHATSAPP_CLOUD_API_VERSION: z.string().optional().default('v21.0'),
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production' && env.TURNSTILE_BYPASS_DEV) {
      ctx.addIssue({
        code: 'custom',
        path: ['TURNSTILE_BYPASS_DEV'],
        message: 'TURNSTILE_BYPASS_DEV cannot be enabled in production',
      });
    }
    if (env.NODE_ENV === 'production' && env.CLINICIAN_ADMIN_PASSWORD.trim().length < 12) {
      ctx.addIssue({
        code: 'custom',
        path: ['CLINICIAN_ADMIN_PASSWORD'],
        message:
          'CLINICIAN_ADMIN_PASSWORD is required in production and must be at least 12 characters',
      });
    }
  })
  .transform((env) => ({
    ...env,
    CLINICIAN_ADMIN_PASSWORD:
      env.CLINICIAN_ADMIN_PASSWORD.trim() ||
      (env.NODE_ENV !== 'production' ? 'ClinicDemo2026!' : ''),
    COORDINATOR_PASSWORD:
      env.COORDINATOR_PASSWORD.trim() || (env.NODE_ENV !== 'production' ? 'ClinicCoord2026!' : ''),
  }));

const PublicEnvSchema = z.object({
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().default(''),
});

export type ServerEnv = z.infer<typeof ServerEnvSchema>;
export type PublicEnv = z.infer<typeof PublicEnvSchema>;

let cachedServerEnv: ServerEnv | null = null;

export function parseServerEnv(raw: Record<string, string | undefined>): ServerEnv {
  const result = ServerEnvSchema.safeParse(raw);
  if (!result.success) {
    const details = result.error.issues
      .map((issue) => `${issue.path.join('.') || 'env'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid server environment configuration: ${details}`);
  }
  return result.data;
}

export function getServerEnv(): ServerEnv {
  if (!cachedServerEnv) {
    cachedServerEnv = parseServerEnv(process.env);
  }
  return cachedServerEnv;
}

export function resetServerEnvCache(): void {
  cachedServerEnv = null;
}

export function getPublicEnv(): PublicEnv {
  return PublicEnvSchema.parse({
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '',
  });
}
