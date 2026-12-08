import { randomUUID } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  buildFieldAad,
  decryptField,
  encryptField,
  type EncryptionKeyRing,
} from '@/lib/crypto/aes-gcm';
import { computeIpHmac, normalizeAzPhone } from '@/lib/crypto/blind-index';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { regionalWaitlist } from '@/lib/db/schema';
import { checkRateLimit, type RateLimitResult } from '@/lib/security/rate-limit';
import { verifyTurnstileToken, type TurnstileVerifyResult } from '@/lib/security/turnstile';
import { ClinicianOperationError } from '@/modules/clinician/errors';
import {
  WAITLIST_CITIES,
  WAITLIST_CITY_LABELS,
  WAITLIST_STATUSES,
  type WaitlistCitySlug,
  type WaitlistStatus,
} from './constants';

export { WAITLIST_CITIES, WAITLIST_CITY_LABELS, WAITLIST_STATUSES };
export type { WaitlistCitySlug, WaitlistStatus };

const CITY_ALIASES: Record<string, WaitlistCitySlug> = {
  lenkeran: 'lenkeran',
  lənkəran: 'lenkeran',
  лянкяран: 'lenkeran',
  seki: 'seki',
  şəki: 'seki',
  шеки: 'seki',
  gence: 'gence',
  gəncə: 'gence',
  гянджа: 'gence',
  salyan: 'salyan',
  сальян: 'salyan',
};

export function normalizeWaitlistCity(raw: string): WaitlistCitySlug | null {
  const key = raw.trim().toLowerCase();
  return CITY_ALIASES[key] ?? null;
}

export type WaitlistErrorCode = 'VALIDATION_FAILED' | 'TURNSTILE_FAILED' | 'RATE_LIMITED';

export class WaitlistError extends Error {
  constructor(
    public readonly code: WaitlistErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'WaitlistError';
  }
}

export const CreateWaitlistInputSchema = z.object({
  city: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .transform((val, ctx) => {
      const normalized = normalizeWaitlistCity(val);
      if (!normalized) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'city_invalid' });
        return z.NEVER;
      }
      return normalized;
    }),
  fullName: z.string().trim().min(2, 'name_required').max(120),
  phone: z
    .string()
    .trim()
    .min(7, 'phone_required')
    .max(30)
    .refine((val) => val.replace(/\D/g, '').length >= 7, { message: 'phone_required' }),
  specialtySlug: z.string().trim().max(80).nullable().optional(),
  turnstileToken: z.string().trim().min(1, 'turnstile_required'),
});

export const UpdateWaitlistStatusSchema = z.object({
  status: z.enum(WAITLIST_STATUSES),
});

export interface WaitlistCreatedDTO {
  id: string;
  city: WaitlistCitySlug;
  status: WaitlistStatus;
  createdAt: string;
}

export interface ClinicianWaitlistEntryDTO {
  id: string;
  city: WaitlistCitySlug;
  cityLabel: string;
  fullName: string;
  phone: string;
  specialtySlug: string | null;
  status: WaitlistStatus;
  createdAt: string;
}

export interface WaitlistDeps {
  db?: DrizzleDb;
  now?: Date;
  keyRing?: EncryptionKeyRing;
  verifyTurnstile?: (token: string, remoteIp?: string) => Promise<TurnstileVerifyResult>;
  rateLimiter?: (ipHmac: string) => Promise<RateLimitResult>;
}

const WAITLIST_RATE_LIMIT = {
  endpoint: 'regional_waitlist',
  limit: 5,
  windowSeconds: 15 * 60,
} as const;

export async function createWaitlistEntry(
  rawInput: unknown,
  clientIp: string,
  deps: WaitlistDeps = {}
): Promise<WaitlistCreatedDTO> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  // 1. PostgreSQL rate limit
  const ipHmac = computeIpHmac(clientIp);
  const rateResult = deps.rateLimiter
    ? await deps.rateLimiter(ipHmac)
    : await checkRateLimit(
        {
          endpoint: WAITLIST_RATE_LIMIT.endpoint,
          ipHmac,
          limit: WAITLIST_RATE_LIMIT.limit,
          windowSeconds: WAITLIST_RATE_LIMIT.windowSeconds,
          now,
        },
        db
      );

  if (!rateResult.allowed) {
    throw new WaitlistError(
      'RATE_LIMITED',
      429,
      'Too many waitlist requests',
      undefined,
      rateResult.retryAfterSeconds
    );
  }

  // 2. Zod validation
  const parsed = CreateWaitlistInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] ? String(issue.path[0]) : 'form';
      fieldErrors[key] = issue.message;
    }
    throw new WaitlistError('VALIDATION_FAILED', 400, 'Invalid waitlist input', fieldErrors);
  }

  const input = parsed.data;

  // 3. Turnstile verification
  const turnstileResult = deps.verifyTurnstile
    ? await deps.verifyTurnstile(input.turnstileToken, clientIp)
    : await verifyTurnstileToken(input.turnstileToken, { remoteIp: clientIp });

  if (!turnstileResult.ok) {
    throw new WaitlistError('TURNSTILE_FAILED', 400, 'Security verification failed');
  }

  // 4. Encrypt PII with row-bound AAD
  const recordId = randomUUID();
  const normalizedPhone = normalizeAzPhone(input.phone);
  const fullNameCiphertext = encryptField(
    input.fullName,
    buildFieldAad('regional_waitlist', recordId, 'full_name_ciphertext'),
    deps.keyRing
  );
  const phoneCiphertext = encryptField(
    normalizedPhone,
    buildFieldAad('regional_waitlist', recordId, 'phone_ciphertext'),
    deps.keyRing
  );

  await db.insert(regionalWaitlist).values({
    id: recordId,
    city: input.city,
    fullNameCiphertext,
    phoneCiphertext,
    specialtySlug: input.specialtySlug || null,
    status: 'waiting',
    createdAt: now,
  });

  return {
    id: recordId,
    city: input.city,
    status: 'waiting',
    createdAt: now.toISOString(),
  };
}

export async function listClinicianWaitlist(
  db: DrizzleDb = getDb(),
  keyRing?: EncryptionKeyRing
): Promise<ClinicianWaitlistEntryDTO[]> {
  const rows = await db.select().from(regionalWaitlist).orderBy(desc(regionalWaitlist.createdAt));

  return rows.map((row) => {
    const citySlug = (normalizeWaitlistCity(row.city) ?? 'lenkeran') as WaitlistCitySlug;
    return {
      id: row.id,
      city: citySlug,
      cityLabel: WAITLIST_CITY_LABELS[citySlug],
      fullName: decryptField(
        row.fullNameCiphertext,
        buildFieldAad('regional_waitlist', row.id, 'full_name_ciphertext'),
        keyRing
      ),
      phone: decryptField(
        row.phoneCiphertext,
        buildFieldAad('regional_waitlist', row.id, 'phone_ciphertext'),
        keyRing
      ),
      specialtySlug: row.specialtySlug,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
    };
  });
}

export async function updateClinicianWaitlistStatus(
  id: string,
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<{ id: string; status: WaitlistStatus }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış qeyd identifikatoru');
  }

  const parsed = UpdateWaitlistStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError('VALIDATION_FAILED', 400, 'Status düzgün deyil');
  }

  const [updated] = await db
    .update(regionalWaitlist)
    .set({ status: parsed.data.status })
    .where(eq(regionalWaitlist.id, id))
    .returning({ id: regionalWaitlist.id, status: regionalWaitlist.status });

  if (!updated) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Qeyd tapılmadı');
  }

  return { id: updated.id, status: updated.status };
}

export async function deleteClinicianWaitlistEntry(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış qeyd identifikatoru');
  }

  const deleted = await db
    .delete(regionalWaitlist)
    .where(eq(regionalWaitlist.id, id))
    .returning({ id: regionalWaitlist.id });

  if (!deleted[0]) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Qeyd tapılmadı');
  }

  return deleted[0];
}
