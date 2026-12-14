import { randomInt, randomUUID } from 'node:crypto';
import { and, asc, eq, gte } from 'drizzle-orm';
import { buildFieldAad, encryptField, type EncryptionKeyRing } from '@/lib/crypto/aes-gcm';
import {
  computeIpHmac,
  computePhoneHmac,
  generateSecureToken,
  hashTokenSha256,
  normalizeAzPhone,
} from '@/lib/crypto/blind-index';
import { SCHEDULING_CACHE_TAG, cachePublicRead, hasOverrides } from '@/lib/cache/public-read-cache';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import {
  appointmentRequests,
  practiceLocations,
  regionalVisitDates,
  specialties,
} from '@/lib/db/schema';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getBlockedDateMessage, type BlockedDateItem } from '@/lib/scheduling/clinic-dates';
import { checkRateLimit, type RateLimitResult } from '@/lib/security/rate-limit';
import { verifyTurnstileToken, type TurnstileVerifyResult } from '@/lib/security/turnstile';
import { syncAppointmentToGoogleCalendar } from '@/modules/calendar/google-calendar';
import { getNotificationAdapter, type NotificationAdapter } from '@/modules/notifications';
import {
  getResolvedClinicConfig,
  getRetentionDeadline,
  type SiteConfig,
} from '@/modules/site-config';
import { findBlockedDateConflict, listUpcomingBlockedDates } from './blocked-dates';
import { formatUtcIsoDate, validateLocationScheduleMatch } from './schedule-rules';
import { CreateAppointmentInputSchema, type ConsultationType, type TimeWindow } from './validation';

export * from './validation';

export type SchedulingErrorCode =
  | 'VALIDATION_FAILED'
  | 'TURNSTILE_FAILED'
  | 'RATE_LIMITED'
  | 'CONSULTATION_TYPE_DISABLED'
  | 'LOCATION_NOT_FOUND'
  | 'INVALID_SCHEDULE_DATE'
  | 'DATE_BLOCKED';

export class SchedulingError extends Error {
  constructor(
    public readonly code: SchedulingErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly fieldErrors?: Record<string, string>,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'SchedulingError';
  }
}

export interface PracticeLocationOptionDTO {
  id: string;
  slug: string;
  kind: 'primary_clinic' | 'regional_clinic' | 'online';
  name: string;
  city: string;
  addressLine: string;
  district: string | null;
  postalCode: string | null;
  phone: string;
  whatsappPhone: string | null;
  mapEmbedUrl: string | null;
  mapDirectionsUrl: string | null;
  recurringWeekdays: number[];
  hoursLabel: string;
}

export interface RegionalVisitOptionDTO {
  id: string;
  locationId: string;
  locationSlug: string;
  city: string;
  locationName: string;
  visitDate: string;
  startTime: string;
  endTime: string;
  notes: string | null;
}

export interface SchedulingOptionsDTO {
  enabledConsultationTypes: ConsultationType[];
  primaryLocation: PracticeLocationOptionDTO | null;
  regionalLocations: PracticeLocationOptionDTO[];
  onlineLocation: PracticeLocationOptionDTO | null;
  upcomingRegionalVisits: RegionalVisitOptionDTO[];
  blockedDates?: BlockedDateItem[];
}

export interface AppointmentCreatedDTO {
  referenceCode: string;
  intakeLinkToken: string;
  intakeLinkExpiresAt: string;
  summary: {
    consultationType: ConsultationType;
    locationName: string;
    city: string;
    preferredDate: string;
    preferredTimeWindow: TimeWindow;
    specialtySlug: string | null;
  };
}

export interface RequestSecurityContext {
  clientIp: string;
}

export interface SchedulingDeps {
  db?: DrizzleDb;
  config?: SiteConfig;
  now?: Date;
  notifier?: NotificationAdapter;
  keyRing?: EncryptionKeyRing;
  verifyTurnstile?: (token: string, remoteIp?: string) => Promise<TurnstileVerifyResult>;
  rateLimiter?: (ipHmac: string) => Promise<RateLimitResult>;
}

const APPOINTMENT_RATE_LIMIT = {
  endpoint: 'appointments',
  limit: 5,
  windowSeconds: 15 * 60,
} as const;

type SchedulingOptionsQuery = { db?: DrizzleDb; config?: SiteConfig; now?: Date };

async function loadSchedulingOptions(
  locale: Locale,
  opts: SchedulingOptionsQuery = {}
): Promise<SchedulingOptionsDTO> {
  const db = opts.db ?? getDb();
  const config = opts.config ?? (await getResolvedClinicConfig({ db: opts.db }));
  const now = opts.now ?? new Date();
  const todayIso = formatUtcIsoDate(now);

  const [locationRows, regionalRows, upcomingBlocked] = await Promise.all([
    db
      .select()
      .from(practiceLocations)
      .where(eq(practiceLocations.isActive, true))
      .orderBy(asc(practiceLocations.sortOrder)),
    db
      .select()
      .from(regionalVisitDates)
      .where(
        and(
          eq(regionalVisitDates.isOpenForRequests, true),
          gte(regionalVisitDates.visitDate, todayIso)
        )
      )
      .orderBy(asc(regionalVisitDates.visitDate)),
    listUpcomingBlockedDates({ db, now }),
  ]);

  const toDto = (row: (typeof locationRows)[number]): PracticeLocationOptionDTO => ({
    id: row.id,
    slug: row.slug,
    kind: row.kind,
    name: resolveLocalized(row.name, locale),
    city: resolveLocalized(row.city, locale),
    addressLine: resolveLocalized(row.addressLine, locale),
    district: row.district ? resolveLocalized(row.district, locale) : null,
    postalCode: row.postalCode,
    phone: row.phone,
    whatsappPhone: row.whatsappPhone,
    mapEmbedUrl: row.mapEmbedUrl,
    mapDirectionsUrl: row.mapDirectionsUrl,
    recurringWeekdays: row.recurringWeekdays,
    hoursLabel: row.hoursLabel,
  });

  const mappedLocations = locationRows.map(toDto);
  const locationById = new Map(mappedLocations.map((l) => [l.id, l]));

  const primaryLocation = mappedLocations.find((l) => l.kind === 'primary_clinic') ?? null;
  const regionalLocations = mappedLocations.filter((l) => l.kind === 'regional_clinic');
  const onlineLocation = config.features.enableOnlineConsultation
    ? (mappedLocations.find((l) => l.kind === 'online') ?? null)
    : null;

  const enabledConsultationTypes: ConsultationType[] = ['in_clinic'];
  if (config.features.enableRegionalSchedule && regionalLocations.length > 0) {
    enabledConsultationTypes.push('regional');
  }
  if (config.features.enableOnlineConsultation && onlineLocation) {
    enabledConsultationTypes.push('online');
  }

  const upcomingRegionalVisits: RegionalVisitOptionDTO[] = regionalRows
    .map((visit) => {
      const loc = locationById.get(visit.locationId);
      if (!loc || loc.kind !== 'regional_clinic') return null;
      return {
        id: visit.id,
        locationId: visit.locationId,
        locationSlug: loc.slug,
        city: loc.city,
        locationName: loc.name,
        visitDate: visit.visitDate,
        startTime: visit.startTime,
        endTime: visit.endTime,
        notes: visit.notes ? resolveLocalized(visit.notes, locale) : null,
      };
    })
    .filter((v): v is RegionalVisitOptionDTO => v !== null);

  return {
    enabledConsultationTypes,
    primaryLocation,
    regionalLocations,
    onlineLocation,
    upcomingRegionalVisits,
    blockedDates: upcomingBlocked,
  };
}

const cachedSchedulingOptions = cachePublicRead(
  'scheduling:options',
  SCHEDULING_CACHE_TAG,
  (locale: Locale) => loadSchedulingOptions(locale)
);

/** Read-only public options; cached for 5 minutes unless dependencies are injected (tests). */
export function getSchedulingOptions(
  locale: Locale,
  opts: SchedulingOptionsQuery = {}
): Promise<SchedulingOptionsDTO> {
  return hasOverrides(opts) ? loadSchedulingOptions(locale, opts) : cachedSchedulingOptions(locale);
}

function generateReferenceCode(prefix: string): string {
  const digits = randomInt(100_000, 1_000_000);
  return `${prefix}-${digits}`;
}

export async function createAppointmentRequest(
  rawInput: unknown,
  context: RequestSecurityContext,
  deps: SchedulingDeps = {}
): Promise<AppointmentCreatedDTO> {
  const db = deps.db ?? getDb();
  const config = deps.config ?? (await getResolvedClinicConfig({ db: deps.db }));
  const now = deps.now ?? new Date();
  const notifier = deps.notifier ?? getNotificationAdapter();

  // 1. Atomic PostgreSQL rate limiting
  const ipHmac = computeIpHmac(context.clientIp);
  const rateResult = deps.rateLimiter
    ? await deps.rateLimiter(ipHmac)
    : await checkRateLimit(
        {
          endpoint: APPOINTMENT_RATE_LIMIT.endpoint,
          ipHmac,
          limit: APPOINTMENT_RATE_LIMIT.limit,
          windowSeconds: APPOINTMENT_RATE_LIMIT.windowSeconds,
          now,
        },
        db
      );

  if (!rateResult.allowed) {
    throw new SchedulingError(
      'RATE_LIMITED',
      429,
      'Too many appointment requests',
      undefined,
      rateResult.retryAfterSeconds
    );
  }

  // 2. Strict Zod validation
  const parsed = CreateAppointmentInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0] ? String(issue.path[0]) : 'form';
      fieldErrors[key] = issue.message;
    }
    throw new SchedulingError('VALIDATION_FAILED', 400, 'Invalid appointment input', fieldErrors);
  }

  const input = parsed.data;

  // 3. Turnstile bot verification
  const turnstileResult = deps.verifyTurnstile
    ? await deps.verifyTurnstile(input.turnstileToken, context.clientIp)
    : await verifyTurnstileToken(input.turnstileToken, { remoteIp: context.clientIp });

  if (!turnstileResult.ok) {
    throw new SchedulingError('TURNSTILE_FAILED', 400, 'Security verification failed');
  }

  // 4. Feature-flag enforcement for consultation types
  if (input.consultationType === 'online' && !config.features.enableOnlineConsultation) {
    throw new SchedulingError(
      'CONSULTATION_TYPE_DISABLED',
      400,
      'Online consultation is not currently enabled'
    );
  }
  if (input.consultationType === 'regional' && !config.features.enableRegionalSchedule) {
    throw new SchedulingError(
      'CONSULTATION_TYPE_DISABLED',
      400,
      'Regional consultation scheduling is not currently enabled'
    );
  }

  // 5. Location lookup & dated regional visit verification
  const [location] = await db
    .select()
    .from(practiceLocations)
    .where(and(eq(practiceLocations.id, input.locationId), eq(practiceLocations.isActive, true)))
    .limit(1);

  if (!location) {
    throw new SchedulingError('LOCATION_NOT_FOUND', 400, 'Selected location is unavailable');
  }

  let matchedRegionalVisitDateId: string | null = null;
  if (input.consultationType === 'regional') {
    if (input.regionalVisitDateId) {
      const [visit] = await db
        .select()
        .from(regionalVisitDates)
        .where(
          and(
            eq(regionalVisitDates.id, input.regionalVisitDateId),
            eq(regionalVisitDates.locationId, location.id),
            eq(regionalVisitDates.isOpenForRequests, true)
          )
        )
        .limit(1);

      if (!visit || visit.visitDate !== input.preferredDate) {
        throw new SchedulingError(
          'INVALID_SCHEDULE_DATE',
          400,
          'Selected regional visit date is closed or does not match the chosen date',
          { preferredDate: 'date_invalid' }
        );
      }
      matchedRegionalVisitDateId = visit.id;
    } else {
      const [visitByDate] = await db
        .select()
        .from(regionalVisitDates)
        .where(
          and(
            eq(regionalVisitDates.locationId, location.id),
            eq(regionalVisitDates.visitDate, input.preferredDate),
            eq(regionalVisitDates.isOpenForRequests, true)
          )
        )
        .limit(1);
      matchedRegionalVisitDateId = visitByDate?.id ?? null;
    }
  }

  const scheduleCheck = validateLocationScheduleMatch({
    consultationType: input.consultationType,
    locationKind: location.kind,
    recurringWeekdays: location.recurringWeekdays,
    preferredDate: input.preferredDate,
    matchedRegionalVisitDateId,
    now,
  });

  if (!scheduleCheck.ok) {
    throw new SchedulingError(
      'INVALID_SCHEDULE_DATE',
      400,
      scheduleCheck.reason ?? 'Invalid preferred date',
      { preferredDate: 'date_invalid' }
    );
  }

  // 5b. Enforce blocked / vacation / congress dates
  const blockedConflict = await findBlockedDateConflict(
    input.preferredDate,
    input.consultationType,
    db
  );
  if (blockedConflict) {
    const msg = getBlockedDateMessage(input.locale);
    throw new SchedulingError('DATE_BLOCKED', 409, msg, { preferredDate: msg });
  }

  // Optional specialty lookup (non-fatal if omitted)
  let specialtyId: string | null = null;
  let specialtySlug: string | null = null;
  if (input.specialtyId) {
    const [spec] = await db
      .select({ id: specialties.id, slug: specialties.slug })
      .from(specialties)
      .where(and(eq(specialties.id, input.specialtyId), eq(specialties.isPublished, true)))
      .limit(1);
    if (spec) {
      specialtyId = spec.id;
      specialtySlug = spec.slug;
    }
  }

  // 6. Encrypt patient PII with row-bound AAD and generate single-use intake link token
  const recordId = randomUUID();
  const normalizedPhone = normalizeAzPhone(input.patientPhone);
  const patientNameEnc = encryptField(
    input.patientName,
    buildFieldAad('appointment_requests', recordId, 'patient_name_enc'),
    deps.keyRing
  );
  const patientPhoneEnc = encryptField(
    normalizedPhone,
    buildFieldAad('appointment_requests', recordId, 'patient_phone_enc'),
    deps.keyRing
  );
  const patientPhoneHmac = computePhoneHmac(normalizedPhone);

  const intakeLinkToken = generateSecureToken(32);
  const intakeLinkTokenHash = hashTokenSha256(intakeLinkToken);
  const intakeLinkExpiresAt = new Date(
    now.getTime() + config.booking.intakeLinkTtlMinutes * 60 * 1000
  );
  const retentionExpiresAt = getRetentionDeadline(now, config);

  let referenceCode = generateReferenceCode(config.booking.referenceCodePrefix);
  for (let attempt = 0; attempt < 5; attempt++) {
    try {
      await db.insert(appointmentRequests).values({
        id: recordId,
        referenceCode,
        consultationType: input.consultationType,
        locationId: location.id,
        specialtyId,
        regionalVisitDateId: matchedRegionalVisitDateId,
        preferredDate: input.preferredDate,
        preferredTimeWindow: input.preferredTimeWindow,
        patientNameEnc,
        patientPhoneEnc,
        patientPhoneHmac,
        phoneHash: patientPhoneHmac,
        patientLocale: input.locale,
        intakeLinkTokenHash,
        intakeLinkExpiresAt,
        status: 'pending',
        retentionExpiresAt,
      });
      break;
    } catch (error) {
      if (attempt === 4) throw error;
      referenceCode = generateReferenceCode(config.booking.referenceCodePrefix);
    }
  }

  // 7. PII-minimal audit notification (never fails booking if logger errors)
  try {
    await notifier.notifyNewAppointmentRequest({
      referenceCode,
      consultationType: input.consultationType,
      locationSlug: location.slug,
      preferredDate: input.preferredDate,
      preferredTimeWindow: input.preferredTimeWindow,
      locale: input.locale,
    });
  } catch (error) {
    console.error('Notification adapter failed for appointment request:', error);
  }

  // 7b. Fail-safe, non-blocking Google Calendar sync (clean no-op when env vars are unset)
  void syncAppointmentToGoogleCalendar('create', {
    referenceCode,
    preferredDate: input.preferredDate,
    preferredTimeWindow: input.preferredTimeWindow,
    consultationType: input.consultationType,
    locationName: resolveLocalized(location.name, 'az'),
    city: resolveLocalized(location.city, 'az'),
    specialtyTitle: specialtySlug,
    status: 'pending',
  });

  return {
    referenceCode,
    intakeLinkToken,
    intakeLinkExpiresAt: intakeLinkExpiresAt.toISOString(),
    summary: {
      consultationType: input.consultationType,
      locationName: resolveLocalized(location.name, input.locale),
      city: resolveLocalized(location.city, input.locale),
      preferredDate: input.preferredDate,
      preferredTimeWindow: input.preferredTimeWindow,
      specialtySlug,
    },
  };
}
