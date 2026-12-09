import { timingSafeEqual } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  buildFieldAad,
  decryptField,
  encryptField,
  type EncryptionKeyRing,
} from '@/lib/crypto/aes-gcm';
import { computeIpHmac } from '@/lib/crypto/blind-index';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { appointmentRequests, practiceLocations, specialties } from '@/lib/db/schema';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getBlockedDateMessage } from '@/lib/scheduling/clinic-dates';
import { checkRateLimit, type RateLimitResult } from '@/lib/security/rate-limit';
import { findBlockedDateConflict } from './blocked-dates';
import { formatUtcIsoDate } from './schedule-rules';
import type { ConsultationType, TimeWindow } from './validation';

export type AppointmentStatusErrorCode =
  'VALIDATION_FAILED' | 'RATE_LIMITED' | 'NOT_FOUND' | 'INVALID_DATE' | 'DATE_BLOCKED';

export class AppointmentStatusError extends Error {
  constructor(
    public readonly code: AppointmentStatusErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'AppointmentStatusError';
  }
}

export const StatusLookupInputSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .transform((v) => v.toUpperCase()),
  phoneLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'last4_invalid'),
  locale: z.enum(['az', 'ru', 'en']).default('az'),
});

export const RequestChangeInputSchema = z
  .object({
    referenceCode: z
      .string()
      .trim()
      .min(4)
      .max(32)
      .transform((v) => v.toUpperCase()),
    phoneLast4: z
      .string()
      .trim()
      .regex(/^\d{4}$/, 'last4_invalid'),
    requestType: z.enum(['reschedule', 'cancel']),
    requestedDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'date_invalid')
      .nullable()
      .optional(),
    note: z.string().trim().max(400).nullable().optional(),
  })
  .refine(
    (data) =>
      data.requestType === 'cancel' || (data.requestedDate && data.requestedDate.length === 10),
    {
      message: 'date_required',
      path: ['requestedDate'],
    }
  );

export const ConfirmAttendanceInputSchema = z.object({
  referenceCode: z
    .string()
    .trim()
    .min(4)
    .max(32)
    .transform((v) => v.toUpperCase()),
  phoneLast4: z
    .string()
    .trim()
    .regex(/^\d{4}$/, 'last4_invalid'),
});

export interface AppointmentStatusDTO {
  referenceCode: string;
  status: string;
  consultationType: ConsultationType;
  locationName: string;
  city: string;
  addressLine: string;
  mapDirectionsUrl: string | null;
  clinicPhone: string;
  preferredDate: string;
  preferredTimeWindow: TimeWindow;
  specialtyTitle: string | null;
  preparationNotes: string | null;
  patientRequestType: 'reschedule' | 'cancel' | null;
  patientRequestedDate: string | null;
  patientConfirmedAt: string | null;
}

export interface AppointmentCalendarInput {
  referenceCode: string;
  consultationType: ConsultationType;
  locationName: string;
  city: string;
  addressLine: string;
  clinicPhone: string;
  preferredDate: string;
  preferredTimeWindow: TimeWindow;
  specialtyTitle?: string | null;
  locale?: Locale;
  now?: Date;
}

export interface StatusServiceDeps {
  db?: DrizzleDb;
  now?: Date;
  keyRing?: EncryptionKeyRing;
  rateLimiter?: (ipHmac: string) => Promise<RateLimitResult>;
}

const STATUS_RATE_LIMIT = {
  endpoint: 'appointment_status',
  limit: 12,
  windowSeconds: 15 * 60,
} as const;

const CALENDAR_RATE_LIMIT = {
  endpoint: 'appointment_calendar',
  limit: 15,
  windowSeconds: 15 * 60,
} as const;

const CHANGE_RATE_LIMIT = {
  endpoint: 'appointment_change',
  limit: 5,
  windowSeconds: 15 * 60,
} as const;

const CONFIRM_ATTENDANCE_RATE_LIMIT = {
  endpoint: 'appointment_confirm_attendance',
  limit: 8,
  windowSeconds: 15 * 60,
} as const;

const GENERIC_LOOKUP_ERROR = 'Müraciət tapılmadı və ya məlumatlar uyğun gəlmir';

export function extractLast4Digits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '';
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Perform a dummy constant-time compare to avoid short-circuit timing leaks
    timingSafeEqual(bufA, bufA);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

export function verifyPhoneLast4(decryptedPhone: string, providedLast4: string): boolean {
  const actual = extractLast4Digits(decryptedPhone);
  const candidate = providedLast4.replace(/\D/g, '');
  if (actual.length !== 4 || candidate.length !== 4) {
    return false;
  }
  return safeEqualStrings(actual, candidate);
}

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

const BAKU_WINDOW_UTC_TIMES: Record<
  TimeWindow,
  { startUtc: string; endUtc: string; bakuLabel: string }
> = {
  morning: { startUtc: '050000', endUtc: '073000', bakuLabel: '09:00-11:30' },
  midday: { startUtc: '073000', endUtc: '100000', bakuLabel: '11:30-14:00' },
  afternoon: { startUtc: '100000', endUtc: '120000', bakuLabel: '14:00-16:00' },
  any: { startUtc: '050000', endUtc: '120000', bakuLabel: '09:00-16:00' },
};

function formatUtcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');
}

export function buildAppointmentIcs(input: AppointmentCalendarInput): string {
  const dateCompact = input.preferredDate.replace(/-/g, '');
  const windowInfo = BAKU_WINDOW_UTC_TIMES[input.preferredTimeWindow] ?? BAKU_WINDOW_UTC_TIMES.any;
  const dtStamp = formatUtcStamp(input.now ?? new Date());
  const dtStart = `${dateCompact}T${windowInfo.startUtc}Z`;
  const dtEnd = `${dateCompact}T${windowInfo.endUtc}Z`;

  const isOnline = input.consultationType === 'online';
  const summary = isOnline
    ? 'Dr. Pərviz Dadaşov — Onlayn konsultasiya'
    : input.specialtyTitle
      ? `Dr. Pərviz Dadaşov — ${input.specialtyTitle}`
      : 'Dr. Pərviz Dadaşov — Dermatoloji qəbul';

  const location = isOnline
    ? 'Onlayn konsultasiya'
    : [input.locationName, input.addressLine, input.city].filter(Boolean).join(', ');

  const descriptionLines = [
    `Müraciət kodu: ${input.referenceCode}`,
    `Saat aralığı: ${windowInfo.bakuLabel}`,
    isOnline ? 'Format: Onlayn konsultasiya' : `Ünvan: ${location}`,
    `Əlaqə: ${input.clinicPhone}`,
  ];

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dr. Parviz Dadashov Clinic//Appointment//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(input.referenceCode)}@drparviz.az`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `LOCATION:${escapeIcsText(location)}`,
    `DESCRIPTION:${escapeIcsText(descriptionLines.join('\n'))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

async function enforceRateLimit(
  cfg: { endpoint: string; limit: number; windowSeconds: number },
  clientIp: string,
  deps: StatusServiceDeps,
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
    throw new AppointmentStatusError(
      'RATE_LIMITED',
      429,
      'Too many requests',
      rateResult.retryAfterSeconds
    );
  }
}

async function verifyAppointmentOwnership(
  referenceCode: string,
  phoneLast4: string,
  db: DrizzleDb,
  keyRing?: EncryptionKeyRing
) {
  const [row] = await db
    .select({
      appointment: appointmentRequests,
      location: practiceLocations,
      specialty: specialties,
    })
    .from(appointmentRequests)
    .innerJoin(practiceLocations, eq(appointmentRequests.locationId, practiceLocations.id))
    .leftJoin(specialties, eq(appointmentRequests.specialtyId, specialties.id))
    .where(eq(appointmentRequests.referenceCode, referenceCode))
    .limit(1);

  if (!row) {
    // Dummy constant-time work so missing code behaves identically to wrong last 4 digits
    safeEqualStrings('0000', phoneLast4);
    throw new AppointmentStatusError('NOT_FOUND', 404, GENERIC_LOOKUP_ERROR);
  }

  const refMatches = safeEqualStrings(row.appointment.referenceCode, referenceCode);
  let phoneMatches = false;
  try {
    const decryptedPhone = decryptField(
      row.appointment.patientPhoneEnc,
      buildFieldAad('appointment_requests', row.appointment.id, 'patient_phone_enc'),
      keyRing
    );
    phoneMatches = verifyPhoneLast4(decryptedPhone, phoneLast4);
  } catch {
    phoneMatches = false;
  }

  if (!refMatches || !phoneMatches) {
    throw new AppointmentStatusError('NOT_FOUND', 404, GENERIC_LOOKUP_ERROR);
  }

  return row;
}

export async function lookupAppointmentStatus(
  rawInput: unknown,
  clientIp: string,
  deps: StatusServiceDeps = {}
): Promise<AppointmentStatusDTO> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  await enforceRateLimit(STATUS_RATE_LIMIT, clientIp, deps, db, now);

  const parsed = StatusLookupInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppointmentStatusError('VALIDATION_FAILED', 400, 'Invalid lookup parameters');
  }

  const { referenceCode, phoneLast4, locale } = parsed.data;
  const row = await verifyAppointmentOwnership(referenceCode, phoneLast4, db, deps.keyRing);

  return {
    referenceCode: row.appointment.referenceCode,
    status: row.appointment.status,
    consultationType: row.appointment.consultationType,
    locationName: resolveLocalized(row.location.name, locale),
    city: resolveLocalized(row.location.city, locale),
    addressLine: resolveLocalized(row.location.addressLine, locale),
    mapDirectionsUrl: row.location.mapDirectionsUrl,
    clinicPhone: row.location.phone,
    preferredDate: row.appointment.preferredDate,
    preferredTimeWindow: row.appointment.preferredTimeWindow,
    specialtyTitle: row.specialty ? resolveLocalized(row.specialty.title, locale) : null,
    preparationNotes: row.specialty?.preparationNotes
      ? resolveLocalized(row.specialty.preparationNotes, locale)
      : null,
    patientRequestType: row.appointment.patientRequestType ?? null,
    patientRequestedDate: row.appointment.patientRequestedDate ?? null,
    patientConfirmedAt: row.appointment.patientConfirmedAt
      ? row.appointment.patientConfirmedAt.toISOString()
      : null,
  };
}

export async function generateAppointmentCalendar(
  rawInput: unknown,
  clientIp: string,
  deps: StatusServiceDeps = {}
): Promise<{ referenceCode: string; ics: string }> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  await enforceRateLimit(CALENDAR_RATE_LIMIT, clientIp, deps, db, now);

  const parsed = StatusLookupInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppointmentStatusError('VALIDATION_FAILED', 400, 'Invalid calendar parameters');
  }

  const { referenceCode, phoneLast4, locale } = parsed.data;
  const row = await verifyAppointmentOwnership(referenceCode, phoneLast4, db, deps.keyRing);

  const ics = buildAppointmentIcs({
    referenceCode: row.appointment.referenceCode,
    consultationType: row.appointment.consultationType,
    locationName: resolveLocalized(row.location.name, locale),
    city: resolveLocalized(row.location.city, locale),
    addressLine: resolveLocalized(row.location.addressLine, locale),
    clinicPhone: row.location.phone,
    preferredDate: row.appointment.preferredDate,
    preferredTimeWindow: row.appointment.preferredTimeWindow,
    specialtyTitle: row.specialty ? resolveLocalized(row.specialty.title, locale) : null,
    locale,
    now,
  });

  return { referenceCode: row.appointment.referenceCode, ics };
}

export async function submitAppointmentChangeRequest(
  rawInput: unknown,
  clientIp: string,
  deps: StatusServiceDeps = {}
): Promise<{
  referenceCode: string;
  patientRequestType: 'reschedule' | 'cancel';
  patientRequestedDate: string | null;
}> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  await enforceRateLimit(CHANGE_RATE_LIMIT, clientIp, deps, db, now);

  const parsed = RequestChangeInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppointmentStatusError('VALIDATION_FAILED', 400, 'Invalid change request');
  }

  const { referenceCode, phoneLast4, requestType, requestedDate, note } = parsed.data;

  if (requestType === 'reschedule' && requestedDate) {
    const todayIso = formatUtcIsoDate(now);
    if (requestedDate < todayIso) {
      throw new AppointmentStatusError('INVALID_DATE', 400, 'Requested date cannot be in the past');
    }
  }

  const row = await verifyAppointmentOwnership(referenceCode, phoneLast4, db, deps.keyRing);

  if (requestType === 'reschedule' && requestedDate) {
    const blockedConflict = await findBlockedDateConflict(
      requestedDate,
      row.appointment.consultationType,
      db
    );
    if (blockedConflict) {
      const patientLocale: Locale =
        row.appointment.patientLocale === 'ru' || row.appointment.patientLocale === 'en'
          ? row.appointment.patientLocale
          : 'az';
      throw new AppointmentStatusError('DATE_BLOCKED', 409, getBlockedDateMessage(patientLocale));
    }
  }

  const noteCiphertext =
    note && note.trim().length > 0
      ? encryptField(
          note.trim(),
          buildFieldAad(
            'appointment_requests',
            row.appointment.id,
            'patient_request_note_ciphertext'
          ),
          deps.keyRing
        )
      : null;

  const nextRequestedDate = requestType === 'reschedule' ? (requestedDate ?? null) : null;

  await db
    .update(appointmentRequests)
    .set({
      patientRequestType: requestType,
      patientRequestedDate: nextRequestedDate,
      patientRequestNoteCiphertext: noteCiphertext,
      updatedAt: now,
    })
    .where(eq(appointmentRequests.id, row.appointment.id));

  return {
    referenceCode: row.appointment.referenceCode,
    patientRequestType: requestType,
    patientRequestedDate: nextRequestedDate,
  };
}

export async function confirmAppointmentAttendance(
  rawInput: unknown,
  clientIp: string,
  deps: StatusServiceDeps = {}
): Promise<{
  referenceCode: string;
  patientConfirmedAt: string;
}> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  await enforceRateLimit(CONFIRM_ATTENDANCE_RATE_LIMIT, clientIp, deps, db, now);

  const parsed = ConfirmAttendanceInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AppointmentStatusError('VALIDATION_FAILED', 400, 'Invalid attendance confirmation');
  }

  const { referenceCode, phoneLast4 } = parsed.data;
  const row = await verifyAppointmentOwnership(referenceCode, phoneLast4, db, deps.keyRing);

  if (row.appointment.status !== 'pending' && row.appointment.status !== 'confirmed') {
    throw new AppointmentStatusError('VALIDATION_FAILED', 400, 'Appointment is not active');
  }

  const confirmedAt = row.appointment.patientConfirmedAt ?? now;
  if (!row.appointment.patientConfirmedAt) {
    await db
      .update(appointmentRequests)
      .set({
        patientConfirmedAt: confirmedAt,
        updatedAt: now,
      })
      .where(eq(appointmentRequests.id, row.appointment.id));
  }

  return {
    referenceCode: row.appointment.referenceCode,
    patientConfirmedAt: confirmedAt.toISOString(),
  };
}
