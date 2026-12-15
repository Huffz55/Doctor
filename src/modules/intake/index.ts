import { randomUUID } from 'node:crypto';
import { and, eq, gt } from 'drizzle-orm';
import { z } from 'zod';
import {
  buildFieldAad,
  decryptField,
  encryptField,
  type EncryptionKeyRing,
} from '@/lib/crypto/aes-gcm';
import {
  computeIpHmac,
  computePhoneHmac,
  hashTokenSha256,
  normalizeAzPhone,
} from '@/lib/crypto/blind-index';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import {
  aiAssessments,
  appointmentRequests,
  intakeAttachments,
  intakeSubmissions,
  practiceLocations,
  specialties,
} from '@/lib/db/schema';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import {
  ATTACHMENT_ANGLE_LABELS,
  AttachmentValidationError,
  decodeAndValidateBase64Attachment,
  encryptAttachmentPayload,
  MAX_ATTACHMENTS_PER_INTAKE,
  type ValidatedAttachment,
} from '@/lib/media/image-validation';
import { checkRateLimit, type RateLimitResult } from '@/lib/security/rate-limit';
import { verifyTurnstileToken, type TurnstileVerifyResult } from '@/lib/security/turnstile';
import {
  CLINICAL_PROMPT_VERSION,
  resolveAiProviderAdapter,
  stripPiiForClinicalAnalysis,
  type AnonymizedClinicalSnapshot,
  type KnownPatientPii,
} from '@/modules/ai-assist';
import { getNotificationAdapter, type NotificationAdapter } from '@/modules/notifications';
import { getRetentionDeadline, getSiteConfig, type SiteConfig } from '@/modules/site-config';
import {
  ClinicalAnswersSchema,
  getIntakeSchema,
  type ClinicalAnswers,
  type IntakeSchemaDefinition,
} from './schema-loader';

export { ClinicalAnswersSchema, getIntakeSchema };
export type { ClinicalAnswers, IntakeSchemaDefinition };

export type IntakeErrorCode =
  | 'VALIDATION_FAILED'
  | 'CONSENT_REQUIRED'
  | 'TURNSTILE_FAILED'
  | 'RATE_LIMITED'
  | 'INVALID_OR_EXPIRED_LINK'
  | 'INVALID_ATTACHMENT'
  | 'ATTACHMENT_TOO_LARGE'
  | 'TOO_MANY_ATTACHMENTS';

export class IntakeError extends Error {
  constructor(
    public readonly code: IntakeErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'IntakeError';
  }
}

const JsonAttachmentInputSchema = z
  .object({
    dataBase64: z.string().min(1),
    mimeType: z.string().max(64).optional(),
    angleLabel: z.enum(ATTACHMENT_ANGLE_LABELS).optional(),
  })
  .strict();

const BaseIntakeSubmissionSchema = z.object({
  specialtySlug: z.string().trim().min(1).max(64).default('dermatologiya'),
  locale: z.enum(SUPPORTED_LOCALES).default('az'),
  consentAccepted: z.boolean(),
  consentVersion: z.string().trim().min(1).max(32),
  answers: ClinicalAnswersSchema,
  attachments: z.array(JsonAttachmentInputSchema).max(MAX_ATTACHMENTS_PER_INTAKE).optional(),
  turnstileToken: z.string().default(''),
});

const PostBookingIntakeSchema = BaseIntakeSubmissionSchema.extend({
  source: z.literal('post_booking'),
  intakeLinkToken: z.string().trim().min(16).max(256),
}).strict();

const StandaloneIntakeSchema = BaseIntakeSubmissionSchema.extend({
  source: z.literal('standalone'),
  patientName: z.string().trim().min(2, 'name_too_short').max(120, 'name_too_long'),
  patientPhone: z
    .string()
    .trim()
    .min(7, 'phone_invalid')
    .max(32, 'phone_invalid')
    .refine(
      (raw) => {
        try {
          normalizeAzPhone(raw);
          return true;
        } catch {
          return false;
        }
      },
      { message: 'phone_invalid' }
    ),
  referenceCodeProvided: z.string().trim().max(24).optional().nullable(),
}).strict();

export const SubmitIntakeInputSchema = z.discriminatedUnion('source', [
  PostBookingIntakeSchema,
  StandaloneIntakeSchema,
]);

export interface LinkedAppointmentSummary {
  referenceCode: string;
  locationName: string;
  preferredDate: string;
  specialtySlug: string | null;
}

export interface IntakeSubmittedResult {
  publicResponse: {
    intakeId: string;
    status: 'received';
  };
  asyncJob: {
    intakeSubmissionId: string;
    snapshot: AnonymizedClinicalSnapshot;
    knownPii: KnownPatientPii;
  };
}

export interface IntakeDeps {
  db?: DrizzleDb;
  config?: SiteConfig;
  now?: Date;
  keyRing?: EncryptionKeyRing;
  notifier?: NotificationAdapter;
  verifyTurnstile?: (token: string, remoteIp?: string) => Promise<TurnstileVerifyResult>;
  rateLimiter?: (ipHmac: string) => Promise<RateLimitResult>;
  attachments?: ValidatedAttachment[];
}

const INTAKE_RATE_LIMIT = {
  endpoint: 'intake',
  limit: 5,
  windowSeconds: 15 * 60,
} as const;

function sanitizeReferenceCodeMetadata(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 24);
  return cleaned || null;
}

/**
 * Validates a post-booking intake link token without revealing any patient PII.
 */
export async function validateIntakeLinkToken(
  token: string,
  opts: { db?: DrizzleDb; locale?: Locale; now?: Date } = {}
): Promise<LinkedAppointmentSummary | null> {
  const trimmed = token.trim();
  if (trimmed.length < 16) return null;

  const db = opts.db ?? getDb();
  const locale = opts.locale ?? 'az';
  const now = opts.now ?? new Date();
  const tokenHash = hashTokenSha256(trimmed);

  const [row] = await db
    .select({
      referenceCode: appointmentRequests.referenceCode,
      preferredDate: appointmentRequests.preferredDate,
      locationName: practiceLocations.name,
      specialtySlug: specialties.slug,
    })
    .from(appointmentRequests)
    .innerJoin(practiceLocations, eq(appointmentRequests.locationId, practiceLocations.id))
    .leftJoin(specialties, eq(appointmentRequests.specialtyId, specialties.id))
    .where(
      and(
        eq(appointmentRequests.intakeLinkTokenHash, tokenHash),
        gt(appointmentRequests.intakeLinkExpiresAt, now)
      )
    )
    .limit(1);

  if (!row) return null;

  return {
    referenceCode: row.referenceCode,
    locationName: resolveLocalized(row.locationName, locale),
    preferredDate: row.preferredDate,
    specialtySlug: row.specialtySlug ?? null,
  };
}

export async function submitPreVisitIntake(
  rawInput: unknown,
  context: { clientIp: string },
  deps: IntakeDeps = {}
): Promise<IntakeSubmittedResult> {
  const db = deps.db ?? getDb();
  const config = deps.config ?? getSiteConfig();
  const now = deps.now ?? new Date();
  const notifier = deps.notifier ?? getNotificationAdapter();

  // 1. Atomic PostgreSQL rate limiting
  const ipHmac = computeIpHmac(context.clientIp);
  const rateResult = deps.rateLimiter
    ? await deps.rateLimiter(ipHmac)
    : await checkRateLimit(
        {
          endpoint: INTAKE_RATE_LIMIT.endpoint,
          ipHmac,
          limit: INTAKE_RATE_LIMIT.limit,
          windowSeconds: INTAKE_RATE_LIMIT.windowSeconds,
          now,
        },
        db
      );

  if (!rateResult.allowed) {
    throw new IntakeError(
      'RATE_LIMITED',
      429,
      'Too many intake submissions',
      undefined,
      rateResult.retryAfterSeconds
    );
  }

  // 2. Strict Zod validation
  const parsed = SubmitIntakeInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join('.') || 'form';
      fieldErrors[key] = issue.message;
    }
    throw new IntakeError('VALIDATION_FAILED', 400, 'Invalid intake submission', fieldErrors);
  }

  const input = parsed.data;

  // 2b. Validate photo attachments (from multipart or JSON base64)
  let validatedAttachments: ValidatedAttachment[] = [];
  try {
    if (deps.attachments !== undefined) {
      if (deps.attachments.length > MAX_ATTACHMENTS_PER_INTAKE) {
        throw new AttachmentValidationError(
          'TOO_MANY_ATTACHMENTS',
          `At most ${MAX_ATTACHMENTS_PER_INTAKE} attachments allowed`
        );
      }
      validatedAttachments = deps.attachments;
    } else if (input.attachments && input.attachments.length > 0) {
      if (input.attachments.length > MAX_ATTACHMENTS_PER_INTAKE) {
        throw new AttachmentValidationError(
          'TOO_MANY_ATTACHMENTS',
          `At most ${MAX_ATTACHMENTS_PER_INTAKE} attachments allowed`
        );
      }
      validatedAttachments = input.attachments.map((att) => decodeAndValidateBase64Attachment(att));
    }
  } catch (err) {
    if (err instanceof AttachmentValidationError) {
      const mappedCode: IntakeErrorCode =
        err.code === 'ATTACHMENT_TOO_LARGE'
          ? 'ATTACHMENT_TOO_LARGE'
          : err.code === 'TOO_MANY_ATTACHMENTS'
            ? 'TOO_MANY_ATTACHMENTS'
            : 'INVALID_ATTACHMENT';
      throw new IntakeError(mappedCode, 400, err.message, { photos: err.code.toLowerCase() });
    }
    throw err;
  }

  // Mode-specific requirements: quick_photo needs >=1 photo; quick_note needs note or photo; full intake needs >=1 affected area
  if (input.answers.intakeMode === 'quick_photo') {
    if (validatedAttachments.length === 0) {
      throw new IntakeError('VALIDATION_FAILED', 400, 'At least one photo is required', {
        photos: 'photo_required',
      });
    }
  } else if (input.answers.intakeMode === 'quick_note') {
    if (validatedAttachments.length === 0 && input.answers.clinicalNotes.trim().length === 0) {
      throw new IntakeError(
        'VALIDATION_FAILED',
        400,
        'At least a brief clinical note or photo is required',
        { 'answers.clinicalNotes': 'note_required' }
      );
    }
  } else if (input.answers.affectedAreas.length === 0) {
    throw new IntakeError('VALIDATION_FAILED', 400, 'At least one affected area is required', {
      'answers.affectedAreas': 'areas_required',
    });
  }

  // 3. Versioned explicit consent gate
  if (!input.consentAccepted || input.consentVersion !== config.consent.currentVersion) {
    throw new IntakeError(
      'CONSENT_REQUIRED',
      400,
      'Explicit consent with the current policy version is required',
      { consentAccepted: 'consent_required' }
    );
  }

  // 4. Turnstile bot verification
  // When submitted seamlessly inline from /book right after Turnstile-verified appointment creation,
  // the single-use 256-bit intakeLinkToken (burned atomically below) + IP rate limit guard the request.
  const skipRedundantPostBookingTurnstile =
    input.source === 'post_booking' &&
    input.turnstileToken.trim().length === 0 &&
    !deps.verifyTurnstile;

  if (!skipRedundantPostBookingTurnstile) {
    const turnstileResult = deps.verifyTurnstile
      ? await deps.verifyTurnstile(input.turnstileToken, context.clientIp)
      : await verifyTurnstileToken(input.turnstileToken, { remoteIp: context.clientIp });

    if (!turnstileResult.ok) {
      throw new IntakeError('TURNSTILE_FAILED', 400, 'Security verification failed');
    }
  }

  const intakeSchema = getIntakeSchema(input.specialtySlug);
  const intakeId = randomUUID();
  const assessmentId = randomUUID();
  const retentionExpiresAt = getRetentionDeadline(now, config);

  const answersEnc = encryptField(
    JSON.stringify(input.answers),
    buildFieldAad('intake_submissions', intakeId, 'answers_enc'),
    deps.keyRing
  );

  const resolvedAdapter = resolveAiProviderAdapter(process.env, config);
  const initialAiStatus = resolvedAdapter.provider === 'disabled' ? 'skipped' : 'queued';

  let linkedAppointmentId: string | null = null;
  let linkedReferenceCode: string | null = null;
  let knownPii: KnownPatientPii = {};

  let standaloneNameEnc: string | null = null;
  let standalonePhoneEnc: string | null = null;
  let standalonePhoneHmac: string | null = null;
  let referenceCodeProvided: string | null = null;

  if (input.source === 'standalone') {
    const normalizedPhone = normalizeAzPhone(input.patientPhone);
    standaloneNameEnc = encryptField(
      input.patientName,
      buildFieldAad('intake_submissions', intakeId, 'patient_name_enc'),
      deps.keyRing
    );
    standalonePhoneEnc = encryptField(
      normalizedPhone,
      buildFieldAad('intake_submissions', intakeId, 'patient_phone_enc'),
      deps.keyRing
    );
    standalonePhoneHmac = computePhoneHmac(normalizedPhone);
    // Guardrail: never validate referenceCodeProvided against appointment_requests (zero enumeration!)
    referenceCodeProvided = sanitizeReferenceCodeMetadata(input.referenceCodeProvided);
    knownPii = { patientName: input.patientName, patientPhone: normalizedPhone };
  }

  // 5. Atomic DB transaction: consume single-use token (if post_booking) + insert intake + insert ai_assessment
  await db.transaction(async (tx) => {
    if (input.source === 'post_booking') {
      const tokenHash = hashTokenSha256(input.intakeLinkToken);
      const [consumed] = await tx
        .update(appointmentRequests)
        .set({
          intakeLinkTokenHash: null,
          intakeLinkExpiresAt: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(appointmentRequests.intakeLinkTokenHash, tokenHash),
            gt(appointmentRequests.intakeLinkExpiresAt, now)
          )
        )
        .returning({
          id: appointmentRequests.id,
          referenceCode: appointmentRequests.referenceCode,
          patientNameEnc: appointmentRequests.patientNameEnc,
          patientPhoneEnc: appointmentRequests.patientPhoneEnc,
        });

      if (!consumed) {
        throw new IntakeError(
          'INVALID_OR_EXPIRED_LINK',
          400,
          'Intake link is invalid or has already been used'
        );
      }

      linkedAppointmentId = consumed.id;
      linkedReferenceCode = consumed.referenceCode;

      // Decrypt linked patient identity strictly in-memory so the PII stripper can scrub
      // any accidental repetition of the patient's own name/phone inside free-text notes
      try {
        knownPii = {
          patientName: decryptField(
            consumed.patientNameEnc,
            buildFieldAad('appointment_requests', consumed.id, 'patient_name_enc'),
            deps.keyRing
          ),
          patientPhone: decryptField(
            consumed.patientPhoneEnc,
            buildFieldAad('appointment_requests', consumed.id, 'patient_phone_enc'),
            deps.keyRing
          ),
        };
      } catch {
        knownPii = {};
      }
    }

    await tx.insert(intakeSubmissions).values({
      id: intakeId,
      appointmentRequestId: linkedAppointmentId,
      source: input.source,
      specialtySlug: input.specialtySlug,
      schemaVersion: intakeSchema.version,
      submissionLocale: input.locale,
      referenceCodeProvided,
      patientNameEnc: standaloneNameEnc,
      patientPhoneEnc: standalonePhoneEnc,
      patientPhoneHmac: standalonePhoneHmac,
      answersEnc,
      consentVersion: input.consentVersion,
      consentAcceptedAt: now,
      consentLocale: input.locale,
      consentIpHmac: ipHmac,
      retentionExpiresAt,
    });

    await tx.insert(aiAssessments).values({
      id: assessmentId,
      intakeSubmissionId: intakeId,
      status: initialAiStatus,
      provider: resolvedAdapter.provider,
      modelName: resolvedAdapter.modelName,
      outputLocale: config.locales.doctorWorkingLocale,
      promptVersion: CLINICAL_PROMPT_VERSION,
      redFlagCount: 0,
      completedAt: initialAiStatus === 'skipped' ? now : null,
      retentionExpiresAt,
    });

    if (validatedAttachments.length > 0) {
      const attachmentRows = validatedAttachments.map((att) => {
        const attachmentId = randomUUID();
        return {
          id: attachmentId,
          intakeSubmissionId: intakeId,
          payloadEnc: encryptAttachmentPayload(att.buffer, attachmentId, deps.keyRing),
          mimeType: att.mimeType,
          byteSize: att.byteSize,
          angleLabel: att.angleLabel,
          retentionExpiresAt,
          createdAt: now,
        };
      });
      await tx.insert(intakeAttachments).values(attachmentRows);
    }
  });

  // 6. Build strictly allowlisted PII-stripped snapshot for async clinician AI review
  const snapshot = stripPiiForClinicalAnalysis(
    {
      ...input.answers,
      specialtySlug: input.specialtySlug,
      photoCount: validatedAttachments.length,
    },
    knownPii
  );

  // 7. PII-minimal audit notification
  try {
    await notifier.notifyNewIntakeSubmission({
      intakeId,
      linkedReferenceCode,
      specialtySlug: input.specialtySlug,
      source: input.source,
      locale: input.locale,
    });
  } catch (error) {
    console.error('Notification adapter failed for intake submission:', error);
  }

  // Strictly returns confirmation receipt only — NEVER AI output or decrypted PII
  return {
    publicResponse: {
      intakeId,
      status: 'received',
    },
    asyncJob: {
      intakeSubmissionId: intakeId,
      snapshot,
      knownPii,
    },
  };
}
