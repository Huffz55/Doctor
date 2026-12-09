import { randomUUID, timingSafeEqual } from 'node:crypto';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  buildFieldAad,
  decryptField,
  encryptField,
  type EncryptionKeyRing,
} from '@/lib/crypto/aes-gcm';
import { computeIpHmac, generateSecureToken, hashTokenSha256 } from '@/lib/crypto/blind-index';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { aftercareSheets, appointmentRequests, specialties } from '@/lib/db/schema';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getBakuIsoDate } from '@/lib/scheduling/clinic-dates';
import { checkRateLimit, type RateLimitResult } from '@/lib/security/rate-limit';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const AFTERCARE_TTL_DAYS = 30;

const AFTERCARE_PUBLIC_RATE_LIMIT = {
  endpoint: 'aftercare_public_read',
  limit: 30,
  windowSeconds: 15 * 60,
} as const;

export type AftercareErrorCode =
  'INVALID_ID' | 'NOT_FOUND' | 'EXPIRED' | 'VALIDATION_FAILED' | 'RATE_LIMITED';

export class AftercareError extends Error {
  constructor(
    public readonly code: AftercareErrorCode,
    public readonly statusCode: number,
    message: string,
    public readonly retryAfterSeconds?: number
  ) {
    super(message);
    this.name = 'AftercareError';
  }
}

export interface EncryptedAftercarePayload {
  instructions: string;
  warningSigns: string;
  nextStepNote: string;
}

export interface ClinicianAftercareSheetDTO {
  id: string;
  appointmentId: string;
  templateKey: string;
  title: string;
  instructions: string;
  warningSigns: string;
  nextStepNote: string;
  printPath: string;
  expiresAt: string;
  createdAt: string;
}

export interface CreatedAftercareSheetDTO extends ClinicianAftercareSheetDTO {
  publicPath: string;
  publicUrl: string;
  whatsappUrl: string;
}

export interface LetterheadAftercareDTO {
  title: string;
  instructions: string[];
  warningSigns: string;
  nextStepNote: string;
  issuedDate: string;
  clinicName: string;
  doctorName: string;
  doctorTitle: string;
  addressLine: string;
  city: string;
  phoneDisplay: string;
  specialtyTitle: string | null;
  patientName?: string;
}

export interface AftercareServiceDeps {
  db?: DrizzleDb;
  now?: Date;
  origin?: string;
  keyRing?: EncryptionKeyRing;
  rateLimiter?: (ipHmac: string) => Promise<RateLimitResult>;
}

export const CreateAftercareSheetSchema = z.object({
  templateKey: z.string().trim().min(1).max(80),
  title: z.string().trim().min(3, 'Başlıq ən azı 3 simvol olmalıdır').max(160),
  instructions: z.string().trim().min(10, 'Təlimat mətni ən azı 10 simvol olmalıdır').max(6000),
  warningSigns: z.string().trim().max(2000).default(''),
  nextStepNote: z.string().trim().max(1000).default(''),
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

function decryptAftercarePayload(
  ciphertext: string,
  sheetId: string,
  keyRing?: EncryptionKeyRing
): EncryptedAftercarePayload {
  const raw = decryptField(
    ciphertext,
    buildFieldAad('aftercare_sheets', sheetId, 'instructions_ciphertext'),
    keyRing
  );
  const parsed = JSON.parse(raw) as Partial<EncryptedAftercarePayload>;
  return {
    instructions: typeof parsed.instructions === 'string' ? parsed.instructions : '',
    warningSigns: typeof parsed.warningSigns === 'string' ? parsed.warningSigns : '',
    nextStepNote: typeof parsed.nextStepNote === 'string' ? parsed.nextStepNote : '',
  };
}

function splitInstructionLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter((line) => line.length > 0);
}

export async function listAppointmentAftercareSheets(
  appointmentId: string,
  deps: AftercareServiceDeps = {}
): Promise<ClinicianAftercareSheetDTO[]> {
  if (!z.string().uuid().safeParse(appointmentId).success) {
    throw new AftercareError('INVALID_ID', 400, 'Yanlış müraciət identifikatoru');
  }

  const db = deps.db ?? getDb();
  const rows = await db
    .select()
    .from(aftercareSheets)
    .where(eq(aftercareSheets.appointmentId, appointmentId))
    .orderBy(desc(aftercareSheets.createdAt));

  return rows.map((row) => {
    const payload = decryptAftercarePayload(row.instructionsCiphertext, row.id, deps.keyRing);
    return {
      id: row.id,
      appointmentId: row.appointmentId,
      templateKey: row.templateKey,
      title: row.title,
      instructions: payload.instructions,
      warningSigns: payload.warningSigns,
      nextStepNote: payload.nextStepNote,
      printPath: `/clinician/aftercare/${row.id}`,
      expiresAt: row.expiresAt.toISOString(),
      createdAt: row.createdAt.toISOString(),
    };
  });
}

export async function createAppointmentAftercareSheet(
  appointmentId: string,
  rawInput: unknown,
  deps: AftercareServiceDeps = {}
): Promise<CreatedAftercareSheetDTO> {
  if (!z.string().uuid().safeParse(appointmentId).success) {
    throw new AftercareError('INVALID_ID', 400, 'Yanlış müraciət identifikatoru');
  }

  const parsed = CreateAftercareSheetSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new AftercareError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Baxım təlimatı məlumatları düzgün deyil'
    );
  }

  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  const [appt] = await db
    .select()
    .from(appointmentRequests)
    .where(eq(appointmentRequests.id, appointmentId))
    .limit(1);

  if (!appt) {
    throw new AftercareError('NOT_FOUND', 404, 'Qəbul müraciəti tapılmadı');
  }

  const patientName = decryptField(
    appt.patientNameEnc,
    buildFieldAad('appointment_requests', appt.id, 'patient_name_enc'),
    deps.keyRing
  );
  const patientPhone = decryptField(
    appt.patientPhoneEnc,
    buildFieldAad('appointment_requests', appt.id, 'patient_phone_enc'),
    deps.keyRing
  );

  const sheetId = randomUUID();
  const rawToken = generateSecureToken(32);
  const shareTokenHash = hashTokenSha256(rawToken);
  const expiresAt = new Date(now.getTime() + AFTERCARE_TTL_DAYS * 24 * 60 * 60 * 1000);

  const payload: EncryptedAftercarePayload = {
    instructions: parsed.data.instructions,
    warningSigns: parsed.data.warningSigns,
    nextStepNote: parsed.data.nextStepNote,
  };

  const instructionsCiphertext = encryptField(
    JSON.stringify(payload),
    buildFieldAad('aftercare_sheets', sheetId, 'instructions_ciphertext'),
    deps.keyRing
  );

  await db.insert(aftercareSheets).values({
    id: sheetId,
    appointmentId: appt.id,
    templateKey: parsed.data.templateKey,
    title: parsed.data.title,
    instructionsCiphertext,
    shareTokenHash,
    expiresAt,
    createdAt: now,
  });

  const origin = (deps.origin ?? 'https://drparviz.az').replace(/\/$/, '');
  const publicPath = `/az/care?code=${encodeURIComponent(rawToken)}`;
  const publicUrl = `${origin}${publicPath}`;
  const digits = patientPhone.replace(/\D/g, '');
  const message = `Salam ${patientName}, Dr. Pərviz Dadaşovun qəbulundan sonra sizin üçün hazırlanan baxım təlimatı buradadır: ${publicUrl}`;
  const whatsappUrl = `https://api.whatsapp.com/send?phone=${digits}&text=${encodeURIComponent(message)}`;

  return {
    id: sheetId,
    appointmentId: appt.id,
    templateKey: parsed.data.templateKey,
    title: parsed.data.title,
    instructions: payload.instructions,
    warningSigns: payload.warningSigns,
    nextStepNote: payload.nextStepNote,
    printPath: `/clinician/aftercare/${sheetId}`,
    publicPath,
    publicUrl,
    whatsappUrl,
    expiresAt: expiresAt.toISOString(),
    createdAt: now.toISOString(),
  };
}

export async function getClinicianAftercareSheetById(
  sheetId: string,
  deps: AftercareServiceDeps = {}
): Promise<LetterheadAftercareDTO | null> {
  if (!z.string().uuid().safeParse(sheetId).success) {
    return null;
  }

  const db = deps.db ?? getDb();
  const [row] = await db
    .select({
      sheet: aftercareSheets,
      appointment: appointmentRequests,
      specialty: specialties,
    })
    .from(aftercareSheets)
    .innerJoin(appointmentRequests, eq(aftercareSheets.appointmentId, appointmentRequests.id))
    .leftJoin(specialties, eq(appointmentRequests.specialtyId, specialties.id))
    .where(eq(aftercareSheets.id, sheetId))
    .limit(1);

  if (!row) {
    return null;
  }

  const payload = decryptAftercarePayload(
    row.sheet.instructionsCiphertext,
    row.sheet.id,
    deps.keyRing
  );
  const patientName = decryptField(
    row.appointment.patientNameEnc,
    buildFieldAad('appointment_requests', row.appointment.id, 'patient_name_enc'),
    deps.keyRing
  );
  const config = await getResolvedClinicConfig({ db });

  return {
    title: row.sheet.title,
    instructions: splitInstructionLines(payload.instructions),
    warningSigns: payload.warningSigns,
    nextStepNote: payload.nextStepNote,
    issuedDate: getBakuIsoDate(row.sheet.createdAt),
    clinicName: resolveLocalized(config.primaryClinic.name, 'az'),
    doctorName: config.doctor.fullName.az,
    doctorTitle: resolveLocalized(config.doctor.title, 'az'),
    addressLine: resolveLocalized(config.primaryClinic.addressLine, 'az'),
    city: resolveLocalized(config.primaryClinic.city, 'az'),
    phoneDisplay: config.primaryClinic.phoneDisplay,
    specialtyTitle: row.specialty ? resolveLocalized(row.specialty.title, 'az') : null,
    patientName,
  };
}

export async function getPublicAftercareSheetByCode(
  rawCode: string | null | undefined,
  clientIp: string,
  locale: Locale = 'az',
  deps: AftercareServiceDeps = {}
): Promise<LetterheadAftercareDTO> {
  const db = deps.db ?? getDb();
  const now = deps.now ?? new Date();

  const ipHmac = computeIpHmac(clientIp);
  const rateResult = deps.rateLimiter
    ? await deps.rateLimiter(ipHmac)
    : await checkRateLimit(
        {
          endpoint: AFTERCARE_PUBLIC_RATE_LIMIT.endpoint,
          ipHmac,
          limit: AFTERCARE_PUBLIC_RATE_LIMIT.limit,
          windowSeconds: AFTERCARE_PUBLIC_RATE_LIMIT.windowSeconds,
          now,
        },
        db
      );

  if (!rateResult.allowed) {
    throw new AftercareError(
      'RATE_LIMITED',
      429,
      'Çox sayda sorğu göndərildi',
      rateResult.retryAfterSeconds
    );
  }

  const code = (rawCode ?? '').trim();
  if (code.length < 16 || code.length > 128) {
    throw new AftercareError('NOT_FOUND', 404, 'Baxım təlimatı tapılmadı və ya müddəti bitib');
  }

  const candidateHash = hashTokenSha256(code);
  const [row] = await db
    .select({
      sheet: aftercareSheets,
      specialty: specialties,
    })
    .from(aftercareSheets)
    .innerJoin(appointmentRequests, eq(aftercareSheets.appointmentId, appointmentRequests.id))
    .leftJoin(specialties, eq(appointmentRequests.specialtyId, specialties.id))
    .where(eq(aftercareSheets.shareTokenHash, candidateHash))
    .limit(1);

  if (!row || !safeEqualHex(row.sheet.shareTokenHash, candidateHash)) {
    safeEqualHex(candidateHash, candidateHash);
    throw new AftercareError('NOT_FOUND', 404, 'Baxım təlimatı tapılmadı və ya müddəti bitib');
  }

  if (row.sheet.expiresAt.getTime() <= now.getTime()) {
    throw new AftercareError('EXPIRED', 410, 'Bu baxım təlimatının müddəti bitib');
  }

  const payload = decryptAftercarePayload(
    row.sheet.instructionsCiphertext,
    row.sheet.id,
    deps.keyRing
  );
  const config = await getResolvedClinicConfig({ db });

  // Zero patient PII on public route: no patientName, no phone, no reference code
  return {
    title: row.sheet.title,
    instructions: splitInstructionLines(payload.instructions),
    warningSigns: payload.warningSigns,
    nextStepNote: payload.nextStepNote,
    issuedDate: getBakuIsoDate(row.sheet.createdAt),
    clinicName: resolveLocalized(config.primaryClinic.name, locale),
    doctorName: resolveLocalized(config.doctor.fullName, locale),
    doctorTitle: resolveLocalized(config.doctor.title, locale),
    addressLine: resolveLocalized(config.primaryClinic.addressLine, locale),
    city: resolveLocalized(config.primaryClinic.city, locale),
    phoneDisplay: config.primaryClinic.phoneDisplay,
    specialtyTitle: row.specialty ? resolveLocalized(row.specialty.title, locale) : null,
  };
}
