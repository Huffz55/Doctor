import { randomBytes, timingSafeEqual } from 'node:crypto';
import { and, eq, gt, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { buildFieldAad, decryptField, type EncryptionKeyRing } from '@/lib/crypto/aes-gcm';
import { computeIpHmac, generateSecureToken, hashTokenSha256 } from '@/lib/crypto/blind-index';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { appointmentRequests, patientReviews, reviewInvites, specialties } from '@/lib/db/schema';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getBakuIsoDate } from '@/lib/scheduling/clinic-dates';
import { checkRateLimit, type RateLimitResult } from '@/lib/security/rate-limit';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const REVIEW_INVITE_TTL_DAYS = 14;

const REVIEW_LOOKUP_RATE_LIMIT = {
  endpoint: 'review_invite_lookup',
  limit: 20,
  windowSeconds: 15 * 60,
} as const;

const REVIEW_SUBMIT_RATE_LIMIT = {
  endpoint: 'review_submit',
  limit: 5,
  windowSeconds: 15 * 60,
} as const;

export type ReviewInviteErrorCode =
  | 'INVALID_ID'
  | 'NOT_FOUND'
  | 'INVALID_OR_EXPIRED'
  | 'ALREADY_USED'
  | 'VALIDATION_FAILED'
  | 'RATE_LIMITED';

export class ReviewInviteError extends Error {
  constructor(
    public readonly code: ReviewInviteErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'ReviewInviteError';
  }
}

export interface ReviewInviteCreatedDTO {
  id: string;
  publicPath: string;
  publicUrl: string;
  whatsappUrl: string;
  whatsappMessage: string;
  expiresAt: string;
}

export interface PublicReviewInviteDTO {
  clinicName: string;
  specialtyLabel: string;
}

export interface ReviewServiceDeps {
  db?: DrizzleDb;
  now?: Date;
  origin?: string;
  keyRing?: EncryptionKeyRing;
  rateLimiter?: (ipHmac: string) => Promise<RateLimitResult>;
}

export const SubmitPatientReviewSchema = z.object({
  code: z.string().trim().min(16, 'Dəvət kodu etibarsızdır').max(128, 'Dəvət kodu etibarsızdır'),
  rating: z.coerce.number().int().min(1).max(5),
  authorDisplayName: z
    .string()
    .trim()
    .min(2, 'Adınız ən azı 2 simvol olmalıdır')
    .max(80, 'Ad ən çox 80 simvol ola bilər'),
  quote: z
    .string()
    .trim()
    .min(10, 'Rəy mətni ən azı 10 simvol olmalıdır')
    .max(1000, 'Rəy mətni ən çox 1000 simvol ola bilər'),
  locale: z.enum(['az', 'ru', 'en']).default('az'),
});

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

async function enforceReviewRateLimit(
  cfg: { endpoint: string; limit: number; windowSeconds: number },
  clientIp: string,
  deps: ReviewServiceDeps,
  db: DrizzleDb,
  now: Date
): Promise<void> {
  const ipHmac = computeIpHmac(clientIp);
  const rateResult = deps.rateLimiter
    ? await deps.rateLimiter(ipHmac)
    : await checkRateLimit(
        {
          endpoint: cfg.endpoint,
          ipHmac,
          limit: cfg.limit,
          windowSeconds: cfg.windowSeconds,
          now,
        },
        db
      );

  if (!rateResult.allowed) {
    throw new ReviewInviteError(
      'RATE_LIMITED',
      429,
      'Çox sayda sorğu göndərildi, bir az sonra yenidən cəhd edin',
      rateResult.retryAfterSeconds
    );
  }
}

export async function createReviewInviteForAppointment(
  appointmentId: string,
  deps: ReviewServiceDeps = {}
): Promise<ReviewInviteCreatedDTO> {
  if (!z.string().uuid().safeParse(appointmentId).success) {
    throw new ReviewInviteError('INVALID_ID', 400, 'Yanlış müraciət identifikatoru');
  }

  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  const [row] = await db
    .select({
      appointment: appointmentRequests,
      specialty: specialties,
    })
    .from(appointmentRequests)
    .leftJoin(specialties, eq(appointmentRequests.specialtyId, specialties.id))
    .where(eq(appointmentRequests.id, appointmentId))
    .limit(1);

  if (!row) {
    throw new ReviewInviteError('NOT_FOUND', 404, 'Qəbul müraciəti tapılmadı');
  }

  const patientName = decryptField(
    row.appointment.patientNameEnc,
    buildFieldAad('appointment_requests', row.appointment.id, 'patient_name_enc'),
    deps.keyRing
  );
  const patientPhone = decryptField(
    row.appointment.patientPhoneEnc,
    buildFieldAad('appointment_requests', row.appointment.id, 'patient_phone_enc'),
    deps.keyRing
  );

  const specialtyLabel = row.specialty
    ? resolveLocalized(row.specialty.title, 'az')
    : 'Ümumi dermatoloji qəbul';

  const rawToken = generateSecureToken(32);
  const tokenHash = hashTokenSha256(rawToken);
  const expiresAt = new Date(now.getTime() + REVIEW_INVITE_TTL_DAYS * 24 * 60 * 60 * 1000);

  const [inserted] = await db
    .insert(reviewInvites)
    .values({
      appointmentId: row.appointment.id,
      tokenHash,
      specialtyLabel,
      expiresAt,
      createdAt: now,
    })
    .returning({ id: reviewInvites.id });

  if (!inserted) {
    throw new ReviewInviteError('NOT_FOUND', 500, 'Rəy dəvəti yaradıla bilmədi');
  }

  const origin = (deps.origin ?? 'https://drparviz.az').replace(/\/$/, '');
  const publicPath = `/az/review?code=${encodeURIComponent(rawToken)}`;
  const publicUrl = `${origin}${publicPath}`;
  const digits = patientPhone.replace(/\D/g, '');
  const whatsappMessage = `Salam ${patientName}, Dr. Pərviz Dadaşovun klinikasında qəbulda olduğunuz üçün təşəkkür edirik. Qısa rəyiniz digər pasiyentlərə kömək edəcək: ${publicUrl}`;
  const whatsappUrl = `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(whatsappMessage)}`;

  return {
    id: inserted.id,
    publicPath,
    publicUrl,
    whatsappUrl,
    whatsappMessage,
    expiresAt: expiresAt.toISOString(),
  };
}

export async function validateReviewInviteCode(
  rawCode: string | null | undefined,
  clientIp: string,
  locale: Locale = 'az',
  deps: ReviewServiceDeps = {}
): Promise<PublicReviewInviteDTO> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  await enforceReviewRateLimit(REVIEW_LOOKUP_RATE_LIMIT, clientIp, deps, db, now);

  const code = (rawCode ?? '').trim();
  if (code.length < 16 || code.length > 128) {
    throw new ReviewInviteError(
      'INVALID_OR_EXPIRED',
      404,
      'Rəy dəvəti etibarsızdır və ya vaxtı bitib'
    );
  }

  const candidateHash = hashTokenSha256(code);
  const [invite] = await db
    .select({
      id: reviewInvites.id,
      tokenHash: reviewInvites.tokenHash,
      specialtyLabel: reviewInvites.specialtyLabel,
      expiresAt: reviewInvites.expiresAt,
      usedAt: reviewInvites.usedAt,
    })
    .from(reviewInvites)
    .where(eq(reviewInvites.tokenHash, candidateHash))
    .limit(1);

  if (!invite || !safeEqualHex(invite.tokenHash, candidateHash)) {
    // Dummy constant-time check so missing hashes behave uniformly
    safeEqualHex(candidateHash, candidateHash);
    throw new ReviewInviteError(
      'INVALID_OR_EXPIRED',
      404,
      'Rəy dəvəti etibarsızdır və ya vaxtı bitib'
    );
  }

  if (invite.usedAt !== null) {
    throw new ReviewInviteError('ALREADY_USED', 410, 'Bu rəy dəvəti artıq istifadə olunub');
  }

  if (invite.expiresAt.getTime() <= now.getTime()) {
    throw new ReviewInviteError('INVALID_OR_EXPIRED', 410, 'Bu rəy dəvətinin müddəti bitib');
  }

  const config = await getResolvedClinicConfig({ db });
  return {
    clinicName: resolveLocalized(config.primaryClinic.name, locale),
    specialtyLabel: invite.specialtyLabel ?? 'Ümumi dermatoloji qəbul',
  };
}

export async function submitVerifiedPatientReview(
  rawInput: unknown,
  clientIp: string,
  deps: ReviewServiceDeps = {}
): Promise<{ id: string; isPublished: false; isVerifiedVisit: true }> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  await enforceReviewRateLimit(REVIEW_SUBMIT_RATE_LIMIT, clientIp, deps, db, now);

  const parsed = SubmitPatientReviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ReviewInviteError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Rəy məlumatları düzgün doldurulmayıb'
    );
  }

  const input = parsed.data;
  const candidateHash = hashTokenSha256(input.code);

  // Atomically claim the single-use invite only if unused and unexpired
  const [claimed] = await db
    .update(reviewInvites)
    .set({ usedAt: now })
    .where(
      and(
        eq(reviewInvites.tokenHash, candidateHash),
        isNull(reviewInvites.usedAt),
        gt(reviewInvites.expiresAt, now)
      )
    )
    .returning({
      id: reviewInvites.id,
      appointmentId: reviewInvites.appointmentId,
    });

  if (!claimed) {
    const [existing] = await db
      .select({ usedAt: reviewInvites.usedAt, expiresAt: reviewInvites.expiresAt })
      .from(reviewInvites)
      .where(eq(reviewInvites.tokenHash, candidateHash))
      .limit(1);

    if (existing?.usedAt) {
      throw new ReviewInviteError('ALREADY_USED', 409, 'Bu rəy dəvəti artıq istifadə olunub');
    }
    throw new ReviewInviteError(
      'INVALID_OR_EXPIRED',
      404,
      'Rəy dəvəti etibarsızdır və ya vaxtı bitib'
    );
  }

  const [appt] = await db
    .select({ specialtyId: appointmentRequests.specialtyId })
    .from(appointmentRequests)
    .where(eq(appointmentRequests.id, claimed.appointmentId))
    .limit(1);

  const slug = `review-invite-${now.getTime().toString(36)}-${randomBytes(3).toString('hex')}`;
  const cleanQuote = input.quote.trim();

  const [inserted] = await db
    .insert(patientReviews)
    .values({
      slug,
      authorDisplayName: input.authorDisplayName.trim(),
      specialtyId: appt?.specialtyId ?? null,
      rating: input.rating,
      quote: { az: cleanQuote, ru: cleanQuote, en: cleanQuote },
      source: 'patient_invite',
      reviewedAt: getBakuIsoDate(now),
      isVerified: true,
      isVerifiedVisit: true,
      isPublished: false,
      sortOrder: 0,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: patientReviews.id });

  if (!inserted) {
    throw new ReviewInviteError('VALIDATION_FAILED', 500, 'Rəy qeydə alına bilmədi');
  }

  return {
    id: inserted.id,
    isPublished: false,
    isVerifiedVisit: true,
  };
}
