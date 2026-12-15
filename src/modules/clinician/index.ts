import { and, asc, desc, eq, gte } from 'drizzle-orm';
import { z } from 'zod';
import {
  buildFieldAad,
  decryptField,
  encryptField,
  type EncryptionKeyRing,
} from '@/lib/crypto/aes-gcm';
import type { ClinicianRole } from '@/lib/auth/clinician-session';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import {
  aiAssessments,
  appointmentRequests,
  articles,
  intakeAttachments,
  intakeSubmissions,
  practiceLocations,
  regionalVisitDates,
  specialties,
} from '@/lib/db/schema';
import type { LocalizedText } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { decryptAttachmentPayload } from '@/lib/media/image-validation';
import {
  FOLLOW_UP_STATUSES,
  type BlockedDateItem,
  type FollowUpStatus,
} from '@/lib/scheduling/clinic-dates';
import type { ClinicalBrief } from '@/modules/ai-assist';
import { syncAppointmentToGoogleCalendar } from '@/modules/calendar/google-calendar';
import { listUpcomingBlockedDates } from '@/modules/scheduling/blocked-dates';
import { getResolvedClinicConfig, type ClinicSettingsDTO } from '@/modules/site-config';
import { listClinicianWaitlist, type ClinicianWaitlistEntryDTO } from '@/modules/waitlist';
import {
  inspectClinicRecords,
  retryAiAssessmentForIntake,
  type InspectedAiAssessment,
  type InspectedAppointment,
  type InspectedIntake,
} from '../../../scripts/lib/clinic-ops';
import {
  getClinicianSettings,
  listClinicianCases,
  listClinicianFaqs,
  listClinicianReviews,
  type ClinicianCaseDTO,
  type ClinicianFaqDTO,
  type ClinicianReviewDTO,
} from './cms-managers';
import { ClinicianOperationError } from './errors';
import { listClinicianMediaItems, type ClinicianMediaItemDTO } from './media-manager';

export { ClinicianOperationError };
export * from './cms-managers';
export * from './media-manager';
export type { ClinicianWaitlistEntryDTO };

export const ALLOWED_GUIDE_COVER_IMAGES = [
  '/media/pilot/guide-dermoscopy.jpg',
  '/media/pilot/guide-psoriasis.jpg',
  '/media/pilot/guide-acne.jpg',
] as const;

export const ALLOWED_APPOINTMENT_STATUSES = [
  'pending',
  'confirmed',
  'completed',
  'cancelled',
] as const;

export type ClinicianManagedStatus = (typeof ALLOWED_APPOINTMENT_STATUSES)[number];

export interface ClinicianArticleDTO {
  id: string;
  slug: string;
  specialtyId: string | null;
  specialtyTitle: string | null;
  titleAz: string;
  titleRu: string;
  titleEn: string;
  excerptAz: string;
  excerptRu: string;
  excerptEn: string;
  bodyMarkdownAz: string;
  bodyMarkdownRu: string;
  bodyMarkdownEn: string;
  coverImageUrl: string | null;
  readingTimeMinutes: number;
  publishedAt: string | null;
  isFeatured: boolean;
  isPublished: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ClinicianSpecialtyOptionDTO {
  id: string;
  slug: string;
  title: string;
}

export interface ClinicianRegionalScheduleDTO {
  id: string;
  locationId: string;
  locationSlug: string;
  city: string;
  locationName: string;
  visitDate: string;
  startTime: string;
  endTime: string;
  notesAz: string | null;
  isOpenForRequests: boolean;
}

export interface ClinicianRegionalLocationDTO {
  id: string;
  slug: string;
  city: string;
  name: string;
}

export interface ClinicianDashboardDTO {
  role: ClinicianRole;
  clinicianDisclaimer: string;
  appointments: InspectedAppointment[];
  standaloneIntakes: InspectedIntake[];
  articles: ClinicianArticleDTO[];
  reviews: ClinicianReviewDTO[];
  faqs: ClinicianFaqDTO[];
  cases: ClinicianCaseDTO[];
  mediaItems: ClinicianMediaItemDTO[];
  settings: ClinicSettingsDTO | null;
  specialties: ClinicianSpecialtyOptionDTO[];
  regionalSchedules: ClinicianRegionalScheduleDTO[];
  regionalLocations: ClinicianRegionalLocationDTO[];
  blockedDates: BlockedDateItem[];
  waitlist: ClinicianWaitlistEntryDTO[];
}

export const UpdateAppointmentStatusSchema = z
  .object({
    status: z.enum(ALLOWED_APPOINTMENT_STATUSES).optional(),
    clinicianNote: z.string().max(4000).nullable().optional(),
    followUpDate: z
      .string()
      .trim()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarix YYYY-MM-DD formatında olmalıdır')
      .nullable()
      .optional(),
    followUpReason: z.string().trim().max(120).nullable().optional(),
    followUpStatus: z.enum(FOLLOW_UP_STATUSES).nullable().optional(),
  })
  .refine(
    (val) =>
      val.status !== undefined ||
      val.clinicianNote !== undefined ||
      val.followUpDate !== undefined ||
      val.followUpReason !== undefined ||
      val.followUpStatus !== undefined,
    {
      message: 'Ən azı bir sahə göndərilməlidir',
    }
  );

export const ArticlePayloadSchema = z.object({
  titleAz: z.string().trim().min(3, 'Başlıq ən azı 3 simvol olmalıdır').max(200),
  titleRu: z.string().trim().max(240).optional(),
  titleEn: z.string().trim().max(240).optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(160)
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      'Səhifə ünvanı yalnız kiçik latın hərfləri, rəqəm və tire simvolundan ibarət ola bilər'
    ),
  specialtyId: z.string().uuid().nullable().optional(),
  excerptAz: z.string().trim().min(10, 'Qısa xülasə ən azı 10 simvol olmalıdır').max(600),
  excerptRu: z.string().trim().max(900).optional(),
  excerptEn: z.string().trim().max(900).optional(),
  bodyMarkdownAz: z.string().trim().min(20, 'Məqalə mətni ən azı 20 simvol olmalıdır').max(40000),
  bodyMarkdownRu: z.string().trim().max(48000).optional(),
  bodyMarkdownEn: z.string().trim().max(48000).optional(),
  coverImageUrl: z.enum(ALLOWED_GUIDE_COVER_IMAGES).nullable().optional(),
  readingTimeMinutes: z.number().int().min(1).max(60).optional(),
  isFeatured: z.boolean().optional(),
  isPublished: z.boolean().optional(),
});

export const UpdateArticlePayloadSchema = ArticlePayloadSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'Ən azı bir sahə göndərilməlidir' }
);

export const CreateRegionalScheduleSchema = z
  .object({
    locationId: z.string().uuid(),
    visitDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarix YYYY-MM-DD formatında olmalıdır'),
    startTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .default('09:00'),
    endTime: z
      .string()
      .regex(/^\d{2}:\d{2}$/)
      .default('16:00'),
    notesAz: z.string().trim().max(300).nullable().optional(),
  })
  .refine((val) => val.startTime < val.endTime, {
    message: 'Bitmə saatı başlama saatından böyük olmalıdır',
  });

function computeReadingMinutes(markdown: string): number {
  const words = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(30, Math.ceil(words / 180)));
}

function buildLocalizedWithFallback(
  azValue: string,
  existing?: LocalizedText,
  overrides?: { ru?: string; en?: string }
): LocalizedText {
  const overrideRu = overrides?.ru?.trim();
  const overrideEn = overrides?.en?.trim();
  const ru =
    overrideRu !== undefined
      ? overrideRu.length > 0
        ? overrideRu
        : azValue
      : existing?.ru && existing.ru !== existing.az && existing.ru.trim().length > 0
        ? existing.ru
        : azValue;
  const en =
    overrideEn !== undefined
      ? overrideEn.length > 0
        ? overrideEn
        : azValue
      : existing?.en && existing.en !== existing.az && existing.en.trim().length > 0
        ? existing.en
        : azValue;
  return { az: azValue, ru, en };
}

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: string; cause?: { code?: string } };
  return record.code === '23505' || record.cause?.code === '23505';
}

export async function listClinicianArticles(
  db: DrizzleDb = getDb()
): Promise<ClinicianArticleDTO[]> {
  const [articleRows, specialtyRows] = await Promise.all([
    db.select().from(articles).orderBy(desc(articles.createdAt)),
    db.select().from(specialties).orderBy(asc(specialties.sortOrder)),
  ]);

  const specialtyTitleById = new Map(
    specialtyRows.map((s) => [s.id, resolveLocalized(s.title, 'az')])
  );

  return articleRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    specialtyId: row.specialtyId,
    specialtyTitle: row.specialtyId ? (specialtyTitleById.get(row.specialtyId) ?? null) : null,
    titleAz: resolveLocalized(row.title, 'az'),
    titleRu: row.title.ru && row.title.ru !== row.title.az ? row.title.ru : '',
    titleEn: row.title.en && row.title.en !== row.title.az ? row.title.en : '',
    excerptAz: resolveLocalized(row.excerpt, 'az'),
    excerptRu: row.excerpt.ru && row.excerpt.ru !== row.excerpt.az ? row.excerpt.ru : '',
    excerptEn: row.excerpt.en && row.excerpt.en !== row.excerpt.az ? row.excerpt.en : '',
    bodyMarkdownAz: resolveLocalized(row.bodyMarkdown, 'az'),
    bodyMarkdownRu:
      row.bodyMarkdown.ru && row.bodyMarkdown.ru !== row.bodyMarkdown.az ? row.bodyMarkdown.ru : '',
    bodyMarkdownEn:
      row.bodyMarkdown.en && row.bodyMarkdown.en !== row.bodyMarkdown.az ? row.bodyMarkdown.en : '',
    coverImageUrl: row.coverImageUrl,
    readingTimeMinutes: row.readingTimeMinutes,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    isFeatured: row.isFeatured,
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));
}

export async function createClinicianArticle(
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianArticleDTO> {
  const parsed = ArticlePayloadSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Məqalə məlumatları düzgün deyil'
    );
  }

  const input = parsed.data;
  const now = new Date();
  const isPublished = input.isPublished ?? true;
  const isFeatured = input.isFeatured ?? true;
  const readingTimeMinutes =
    input.readingTimeMinutes ?? computeReadingMinutes(input.bodyMarkdownAz);

  try {
    const [inserted] = await db
      .insert(articles)
      .values({
        slug: input.slug,
        specialtyId: input.specialtyId ?? null,
        title: buildLocalizedWithFallback(input.titleAz, undefined, {
          ru: input.titleRu,
          en: input.titleEn,
        }),
        excerpt: buildLocalizedWithFallback(input.excerptAz, undefined, {
          ru: input.excerptRu,
          en: input.excerptEn,
        }),
        bodyMarkdown: buildLocalizedWithFallback(input.bodyMarkdownAz, undefined, {
          ru: input.bodyMarkdownRu,
          en: input.bodyMarkdownEn,
        }),
        coverImageUrl: input.coverImageUrl ?? null,
        readingTimeMinutes,
        publishedAt: isPublished ? now : null,
        isFeatured,
        isPublished,
        createdAt: now,
        updatedAt: now,
      })
      .returning();

    if (!inserted) {
      throw new ClinicianOperationError('INSERT_FAILED', 500, 'Məqalə yaradıla bilmədi');
    }

    const all = await listClinicianArticles(db);
    return all.find((a) => a.id === inserted.id)!;
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      throw new ClinicianOperationError(
        'SLUG_CONFLICT',
        409,
        'Bu səhifə ünvanı ilə məqalə artıq mövcuddur. Fərqli ünvan daxil edin.'
      );
    }
    throw error;
  }
}

export async function updateClinicianArticle(
  id: string,
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianArticleDTO> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış məqalə identifikatoru');
  }

  const parsed = UpdateArticlePayloadSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Yeniləmə məlumatları düzgün deyil'
    );
  }

  const [existing] = await db.select().from(articles).where(eq(articles.id, id)).limit(1);
  if (!existing) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Məqalə tapılmadı');
  }

  const input = parsed.data;
  const now = new Date();
  const nextPublished = input.isPublished ?? existing.isPublished;
  const nextBodyAz = input.bodyMarkdownAz ?? resolveLocalized(existing.bodyMarkdown, 'az');

  try {
    await db
      .update(articles)
      .set({
        ...(input.slug !== undefined ? { slug: input.slug } : {}),
        ...(input.specialtyId !== undefined ? { specialtyId: input.specialtyId } : {}),
        ...(input.titleAz !== undefined ||
        input.titleRu !== undefined ||
        input.titleEn !== undefined
          ? {
              title: buildLocalizedWithFallback(
                input.titleAz ?? resolveLocalized(existing.title, 'az'),
                existing.title,
                { ru: input.titleRu, en: input.titleEn }
              ),
            }
          : {}),
        ...(input.excerptAz !== undefined ||
        input.excerptRu !== undefined ||
        input.excerptEn !== undefined
          ? {
              excerpt: buildLocalizedWithFallback(
                input.excerptAz ?? resolveLocalized(existing.excerpt, 'az'),
                existing.excerpt,
                { ru: input.excerptRu, en: input.excerptEn }
              ),
            }
          : {}),
        ...(input.bodyMarkdownAz !== undefined ||
        input.bodyMarkdownRu !== undefined ||
        input.bodyMarkdownEn !== undefined
          ? {
              bodyMarkdown: buildLocalizedWithFallback(
                input.bodyMarkdownAz ?? resolveLocalized(existing.bodyMarkdown, 'az'),
                existing.bodyMarkdown,
                { ru: input.bodyMarkdownRu, en: input.bodyMarkdownEn }
              ),
            }
          : {}),
        ...(input.coverImageUrl !== undefined ? { coverImageUrl: input.coverImageUrl } : {}),
        ...(input.readingTimeMinutes !== undefined
          ? { readingTimeMinutes: input.readingTimeMinutes }
          : input.bodyMarkdownAz !== undefined
            ? { readingTimeMinutes: computeReadingMinutes(nextBodyAz) }
            : {}),
        ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
        ...(input.isPublished !== undefined
          ? {
              isPublished: nextPublished,
              publishedAt: nextPublished ? (existing.publishedAt ?? now) : existing.publishedAt,
            }
          : {}),
        updatedAt: now,
      })
      .where(eq(articles.id, id));
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      throw new ClinicianOperationError(
        'SLUG_CONFLICT',
        409,
        'Bu səhifə ünvanı ilə başqa məqalə artıq mövcuddur.'
      );
    }
    throw error;
  }

  const all = await listClinicianArticles(db);
  return all.find((a) => a.id === id)!;
}

export async function deleteClinicianArticle(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış məqalə identifikatoru');
  }

  const deleted = await db
    .delete(articles)
    .where(eq(articles.id, id))
    .returning({ id: articles.id });

  if (!deleted[0]) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Məqalə tapılmadı');
  }

  return deleted[0];
}

export async function listClinicianRegionalSchedules(db: DrizzleDb = getDb()): Promise<{
  schedules: ClinicianRegionalScheduleDTO[];
  locations: ClinicianRegionalLocationDTO[];
}> {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [locationRows, visitRows] = await Promise.all([
    db
      .select()
      .from(practiceLocations)
      .where(
        and(eq(practiceLocations.kind, 'regional_clinic'), eq(practiceLocations.isActive, true))
      )
      .orderBy(asc(practiceLocations.sortOrder)),
    db
      .select({
        id: regionalVisitDates.id,
        locationId: regionalVisitDates.locationId,
        visitDate: regionalVisitDates.visitDate,
        startTime: regionalVisitDates.startTime,
        endTime: regionalVisitDates.endTime,
        notes: regionalVisitDates.notes,
        isOpenForRequests: regionalVisitDates.isOpenForRequests,
        locationSlug: practiceLocations.slug,
        city: practiceLocations.city,
        locationName: practiceLocations.name,
      })
      .from(regionalVisitDates)
      .innerJoin(practiceLocations, eq(regionalVisitDates.locationId, practiceLocations.id))
      .where(gte(regionalVisitDates.visitDate, todayIso))
      .orderBy(asc(regionalVisitDates.visitDate)),
  ]);

  return {
    locations: locationRows.map((loc) => ({
      id: loc.id,
      slug: loc.slug,
      city: resolveLocalized(loc.city, 'az'),
      name: resolveLocalized(loc.name, 'az'),
    })),
    schedules: visitRows.map((row) => ({
      id: row.id,
      locationId: row.locationId,
      locationSlug: row.locationSlug,
      city: resolveLocalized(row.city, 'az'),
      locationName: resolveLocalized(row.locationName, 'az'),
      visitDate: row.visitDate,
      startTime: row.startTime,
      endTime: row.endTime,
      notesAz: row.notes ? resolveLocalized(row.notes, 'az') : null,
      isOpenForRequests: row.isOpenForRequests,
    })),
  };
}

export async function createClinicianRegionalSchedule(
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianRegionalScheduleDTO> {
  const parsed = CreateRegionalScheduleSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Regional tarix məlumatları düzgün deyil'
    );
  }

  const input = parsed.data;
  const todayIso = new Date().toISOString().slice(0, 10);
  if (input.visitDate < todayIso) {
    throw new ClinicianOperationError('PAST_DATE', 400, 'Keçmiş tarix əlavə etmək mümkün deyil');
  }

  const [loc] = await db
    .select()
    .from(practiceLocations)
    .where(
      and(
        eq(practiceLocations.id, input.locationId),
        eq(practiceLocations.kind, 'regional_clinic'),
        eq(practiceLocations.isActive, true)
      )
    )
    .limit(1);

  if (!loc) {
    throw new ClinicianOperationError('LOCATION_NOT_FOUND', 404, 'Regional məkan tapılmadı');
  }

  const now = new Date();
  let insertedId: string;
  try {
    const [inserted] = await db
      .insert(regionalVisitDates)
      .values({
        locationId: loc.id,
        visitDate: input.visitDate,
        startTime: input.startTime,
        endTime: input.endTime,
        notes: input.notesAz ? buildLocalizedWithFallback(input.notesAz) : null,
        isOpenForRequests: true,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: regionalVisitDates.id });

    if (!inserted) {
      throw new ClinicianOperationError('INSERT_FAILED', 500, 'Regional tarix əlavə edilə bilmədi');
    }
    insertedId = inserted.id;
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      throw new ClinicianOperationError(
        'DUPLICATE_DATE',
        409,
        'Bu şəhər üçün həmin tarix artıq əlavə edilib'
      );
    }
    throw error;
  }

  return {
    id: insertedId,
    locationId: loc.id,
    locationSlug: loc.slug,
    city: resolveLocalized(loc.city, 'az'),
    locationName: resolveLocalized(loc.name, 'az'),
    visitDate: input.visitDate,
    startTime: input.startTime,
    endTime: input.endTime,
    notesAz: input.notesAz ?? null,
    isOpenForRequests: true,
  };
}

export async function deleteClinicianRegionalSchedule(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış tarix identifikatoru');
  }

  const deleted = await db
    .delete(regionalVisitDates)
    .where(eq(regionalVisitDates.id, id))
    .returning({ id: regionalVisitDates.id });

  if (!deleted[0]) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Regional tarix tapılmadı');
  }

  return deleted[0];
}

export async function updateClinicianAppointmentStatus(
  id: string,
  rawInput: unknown,
  db: DrizzleDb = getDb(),
  opts?: { role?: ClinicianRole; keyRing?: EncryptionKeyRing }
): Promise<{
  id: string;
  status: ClinicianManagedStatus;
  clinicianNote?: string | null;
  followUpDate: string | null;
  followUpReason: string | null;
  followUpStatus: FollowUpStatus | null;
}> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış müraciət identifikatoru');
  }

  const parsed = UpdateAppointmentStatusSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Yeniləmə məlumatı düzgün deyil'
    );
  }

  const role = opts?.role ?? 'doctor';
  if (parsed.data.clinicianNote !== undefined && role !== 'doctor') {
    throw new ClinicianOperationError(
      'FORBIDDEN',
      403,
      'Həkim qeydləri yalnız həkim girişi üçün əlçatandır'
    );
  }

  const updateValues: Partial<typeof appointmentRequests.$inferInsert> = {
    updatedAt: new Date(),
  };

  if (parsed.data.status !== undefined) {
    updateValues.status = parsed.data.status;
  }

  if (parsed.data.followUpDate !== undefined) {
    updateValues.followUpDate = parsed.data.followUpDate;
    if (parsed.data.followUpDate === null && parsed.data.followUpStatus === undefined) {
      updateValues.followUpStatus = null;
    } else if (parsed.data.followUpDate !== null && parsed.data.followUpStatus === undefined) {
      updateValues.followUpStatus = 'pending';
    }
  }

  if (parsed.data.followUpReason !== undefined) {
    const trimmedReason = parsed.data.followUpReason?.trim() ?? '';
    updateValues.followUpReason = trimmedReason.length > 0 ? trimmedReason : null;
  }

  if (parsed.data.followUpStatus !== undefined) {
    updateValues.followUpStatus = parsed.data.followUpStatus;
  }

  let normalizedNote: string | null | undefined = undefined;
  if (parsed.data.clinicianNote !== undefined) {
    const trimmed = parsed.data.clinicianNote?.trim() ?? '';
    normalizedNote = trimmed.length > 0 ? trimmed : null;
    updateValues.clinicianNoteCiphertext = normalizedNote
      ? encryptField(
          normalizedNote,
          buildFieldAad('appointment_requests', id, 'clinician_note_ciphertext'),
          opts?.keyRing
        )
      : null;
  }

  const [updated] = await db
    .update(appointmentRequests)
    .set(updateValues)
    .where(eq(appointmentRequests.id, id))
    .returning({
      id: appointmentRequests.id,
      referenceCode: appointmentRequests.referenceCode,
      consultationType: appointmentRequests.consultationType,
      locationId: appointmentRequests.locationId,
      specialtyId: appointmentRequests.specialtyId,
      preferredDate: appointmentRequests.preferredDate,
      preferredTimeWindow: appointmentRequests.preferredTimeWindow,
      status: appointmentRequests.status,
      followUpDate: appointmentRequests.followUpDate,
      followUpReason: appointmentRequests.followUpReason,
      followUpStatus: appointmentRequests.followUpStatus,
    });

  if (!updated) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Qəbul müraciəti tapılmadı');
  }

  // Fail-safe, non-blocking server-side Google Calendar sync when status changes
  if (parsed.data.status !== undefined) {
    void (async () => {
      try {
        const [loc] = await db
          .select({ name: practiceLocations.name, city: practiceLocations.city })
          .from(practiceLocations)
          .where(eq(practiceLocations.id, updated.locationId))
          .limit(1);
        const [spec] = updated.specialtyId
          ? await db
              .select({ title: specialties.title })
              .from(specialties)
              .where(eq(specialties.id, updated.specialtyId))
              .limit(1)
          : [];

        await syncAppointmentToGoogleCalendar(
          updated.status === 'cancelled' ? 'cancel' : 'update',
          {
            referenceCode: updated.referenceCode,
            preferredDate: updated.preferredDate,
            preferredTimeWindow: updated.preferredTimeWindow,
            consultationType: updated.consultationType,
            locationName: loc ? resolveLocalized(loc.name, 'az') : 'Klinika',
            city: loc ? resolveLocalized(loc.city, 'az') : 'Bakı',
            specialtyTitle: spec ? resolveLocalized(spec.title, 'az') : null,
            status: updated.status,
          }
        );
      } catch (err) {
        console.error('Google Calendar status sync warning (non-blocking):', err);
      }
    })();
  }

  return {
    id: updated.id,
    status: updated.status as ClinicianManagedStatus,
    ...(normalizedNote !== undefined ? { clinicianNote: normalizedNote } : {}),
    followUpDate: updated.followUpDate ?? null,
    followUpReason: updated.followUpReason ?? null,
    followUpStatus: updated.followUpStatus ?? null,
  };
}

export async function retryClinicianIntakeAi(
  intakeId: string,
  db: DrizzleDb = getDb()
): Promise<InspectedAiAssessment> {
  if (!z.string().uuid().safeParse(intakeId).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış anamnez identifikatoru');
  }

  const [intake] = await db
    .select({ id: intakeSubmissions.id })
    .from(intakeSubmissions)
    .where(eq(intakeSubmissions.id, intakeId))
    .limit(1);

  if (!intake) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Ön anamnez qeydi tapılmadı');
  }

  await retryAiAssessmentForIntake({ intakeSubmissionId: intakeId, db });

  const [assessment] = await db
    .select()
    .from(aiAssessments)
    .where(eq(aiAssessments.intakeSubmissionId, intakeId))
    .limit(1);

  if (!assessment) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'AI qiymətləndirmə qeydi tapılmadı');
  }

  const brief = assessment.briefEnc
    ? (JSON.parse(
        decryptField(
          assessment.briefEnc,
          buildFieldAad('ai_assessments', assessment.id, 'brief_enc')
        )
      ) as ClinicalBrief)
    : null;

  return {
    id: assessment.id,
    status: assessment.status,
    provider: assessment.provider,
    modelName: assessment.modelName,
    outputLocale: assessment.outputLocale,
    redFlagCount: assessment.redFlagCount,
    errorCode: assessment.errorCode,
    attemptCount: assessment.attemptCount,
    latencyMs: assessment.latencyMs,
    completedAt: assessment.completedAt ? assessment.completedAt.toISOString() : null,
    brief,
  };
}

export async function getDecryptedClinicianAttachment(
  attachmentId: string,
  db: DrizzleDb = getDb(),
  keyRing?: EncryptionKeyRing
): Promise<{
  id: string;
  mimeType: string;
  byteSize: number;
  angleLabel: 'overview' | 'closeup' | 'document';
  bytes: Buffer;
}> {
  if (!z.string().uuid().safeParse(attachmentId).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış şəkil identifikatoru');
  }

  const [row] = await db
    .select({
      id: intakeAttachments.id,
      payloadEnc: intakeAttachments.payloadEnc,
      mimeType: intakeAttachments.mimeType,
      byteSize: intakeAttachments.byteSize,
      angleLabel: intakeAttachments.angleLabel,
    })
    .from(intakeAttachments)
    .where(eq(intakeAttachments.id, attachmentId))
    .limit(1);

  if (!row) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Şəkil tapılmadı');
  }

  const bytes = decryptAttachmentPayload(row.payloadEnc, row.id, keyRing);
  return {
    id: row.id,
    mimeType: row.mimeType,
    byteSize: row.byteSize,
    angleLabel: row.angleLabel,
    bytes,
  };
}

export async function getClinicianDashboardData(
  db: DrizzleDb = getDb(),
  role: ClinicianRole = 'doctor'
): Promise<ClinicianDashboardDTO> {
  const config = await getResolvedClinicConfig({ db });

  if (role === 'coordinator') {
    const [report, regional, upcomingBlocked, waitlist] = await Promise.all([
      inspectClinicRecords({ db, config, limit: 100, includeClinicalDetails: false }),
      listClinicianRegionalSchedules(db),
      listUpcomingBlockedDates({ db }),
      listClinicianWaitlist(db),
    ]);

    return {
      role: 'coordinator',
      clinicianDisclaimer: '',
      appointments: report.appointments,
      standaloneIntakes: [],
      articles: [],
      reviews: [],
      faqs: [],
      cases: [],
      mediaItems: [],
      settings: null,
      specialties: [],
      regionalSchedules: regional.schedules,
      regionalLocations: regional.locations,
      blockedDates: upcomingBlocked,
      waitlist,
    };
  }

  const [
    report,
    allArticles,
    allReviews,
    allFaqs,
    allCases,
    allMediaItems,
    settings,
    specialtyRows,
    regional,
    upcomingBlocked,
    waitlist,
  ] = await Promise.all([
    inspectClinicRecords({ db, config, limit: 100, includeClinicalDetails: true }),
    listClinicianArticles(db),
    listClinicianReviews(db),
    listClinicianFaqs(db),
    listClinicianCases(db),
    listClinicianMediaItems(db),
    getClinicianSettings(db),
    db
      .select()
      .from(specialties)
      .where(eq(specialties.isPublished, true))
      .orderBy(asc(specialties.sortOrder)),
    listClinicianRegionalSchedules(db),
    listUpcomingBlockedDates({ db }),
    listClinicianWaitlist(db),
  ]);

  return {
    role: 'doctor',
    clinicianDisclaimer: report.clinicianDisclaimer,
    appointments: report.appointments,
    standaloneIntakes: report.standaloneIntakes,
    articles: allArticles,
    reviews: allReviews,
    faqs: allFaqs,
    cases: allCases,
    mediaItems: allMediaItems,
    settings,
    specialties: specialtyRows.map((s) => ({
      id: s.id,
      slug: s.slug,
      title: resolveLocalized(s.title, 'az'),
    })),
    regionalSchedules: regional.schedules,
    regionalLocations: regional.locations,
    blockedDates: upcomingBlocked,
    waitlist,
  };
}

export interface ClinicianAppointmentDetailDTO {
  role: ClinicianRole;
  clinicianDisclaimer: string;
  appointment: InspectedAppointment;
  relatedVisits: InspectedAppointment[];
}

export async function getClinicianAppointmentDetail(
  idOrRef: string,
  role: ClinicianRole = 'doctor',
  db: DrizzleDb = getDb()
): Promise<ClinicianAppointmentDetailDTO | null> {
  const trimmed = idOrRef.trim();
  if (!trimmed) return null;

  const config = await getResolvedClinicConfig({ db });
  const report = await inspectClinicRecords({
    db,
    config,
    limit: 200,
    includeClinicalDetails: role === 'doctor',
  });

  const appointment = report.appointments.find(
    (item) => item.id === trimmed || item.referenceCode.toLowerCase() === trimmed.toLowerCase()
  );
  if (!appointment) return null;

  const relatedVisits = appointment.phoneHash
    ? report.appointments
        .filter((item) => item.phoneHash === appointment.phoneHash)
        .sort((a, b) => {
          const dateCmp = b.preferredDate.localeCompare(a.preferredDate);
          return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
        })
    : [appointment];

  return {
    role,
    clinicianDisclaimer: report.clinicianDisclaimer,
    appointment,
    relatedVisits,
  };
}
