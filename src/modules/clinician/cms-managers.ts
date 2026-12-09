import { and, asc, desc, eq, or } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import {
  beforeAfterCases,
  caseMediaAssets,
  generalFaqs,
  patientReviews,
  specialties,
} from '@/lib/db/schema';
import type { LocalizedText } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import {
  AttachmentValidationError,
  decodeAndValidateBase64Attachment,
} from '@/lib/media/image-validation';
import {
  getOrSeedClinicSettingsRow,
  serializeClinicSettingsRow,
  updateClinicSettingsRecord,
  UpdateClinicSettingsSchema,
  type ClinicSettingsDTO,
} from '@/modules/site-config';
import { ClinicianOperationError } from './errors';
import { slugifyAz } from './slugify';

// ---------------------------------------------------------------------------
// Shared Helpers
// ---------------------------------------------------------------------------

function buildLocalizedField(
  az: string,
  ru?: string | null,
  en?: string | null,
  existing?: LocalizedText
): LocalizedText {
  const cleanAz = az.trim();
  const cleanRu = ru?.trim();
  const cleanEn = en?.trim();

  const resolvedRu =
    cleanRu && cleanRu.length > 0
      ? cleanRu
      : existing?.ru && existing.ru !== existing.az && existing.ru.trim().length > 0
        ? existing.ru
        : cleanAz;
  const resolvedEn =
    cleanEn && cleanEn.length > 0
      ? cleanEn
      : existing?.en && existing.en !== existing.az && existing.en.trim().length > 0
        ? existing.en
        : cleanAz;

  return { az: cleanAz, ru: resolvedRu, en: resolvedEn };
}

function isPgUniqueViolation(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const record = error as { code?: string; cause?: { code?: string } };
  return record.code === '23505' || record.cause?.code === '23505';
}

const CASE_IMAGE_URL_REGEX =
  /^(\/api\/media\/cases\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\/media\/pilot\/[a-z0-9._-]+\.(?:jpg|jpeg|png|webp))$/i;

export function isValidCaseImageUrl(value: string): boolean {
  return CASE_IMAGE_URL_REGEX.test(value.trim());
}

// ---------------------------------------------------------------------------
// 1. Clinic Settings Manager
// ---------------------------------------------------------------------------

export async function getClinicianSettings(db: DrizzleDb = getDb()): Promise<ClinicSettingsDTO> {
  const row = await getOrSeedClinicSettingsRow(db);
  return serializeClinicSettingsRow(row);
}

export async function updateClinicianSettings(
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicSettingsDTO> {
  const parsed = UpdateClinicSettingsSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Klinika ayarları düzgün doldurulmayıb'
    );
  }

  return updateClinicSettingsRecord(parsed.data, db);
}

// ---------------------------------------------------------------------------
// 2. Patient Reviews Manager
// ---------------------------------------------------------------------------

export interface ClinicianReviewDTO {
  id: string;
  authorDisplayName: string;
  specialtyId: string | null;
  specialtyTitle: string | null;
  rating: number;
  quoteAz: string;
  quoteRu: string;
  quoteEn: string;
  source: string;
  reviewedAt: string;
  isVerified: boolean;
  isVerifiedVisit: boolean;
  isPublished: boolean;
  sortOrder: number;
}

export const CreateReviewSchema = z.object({
  authorDisplayName: z.string().trim().min(2, 'Pasiyent adı ən azı 2 simvol olmalıdır').max(80),
  specialtyId: z.string().uuid().nullable().optional(),
  rating: z.coerce.number().int().min(1).max(5).default(5),
  quoteAz: z.string().trim().min(10, 'Rəy mətni ən azı 10 simvol olmalıdır').max(1000),
  quoteRu: z.string().trim().max(1000).optional(),
  quoteEn: z.string().trim().max(1000).optional(),
  source: z
    .enum(['google', 'clinic_verified', 'clinician', 'patient_invite', 'instagram', 'direct'])
    .default('clinician'),
  reviewedAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarix düzgün formatda olmalıdır')
    .optional(),
  isPublished: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

export const UpdateReviewSchema = z
  .object({
    authorDisplayName: z
      .string()
      .trim()
      .min(2, 'Pasiyent adı ən azı 2 simvol olmalıdır')
      .max(80)
      .optional(),
    specialtyId: z.string().uuid().nullable().optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
    quoteAz: z.string().trim().min(10, 'Rəy mətni ən azı 10 simvol olmalıdır').max(1000).optional(),
    quoteRu: z.string().trim().max(1000).optional(),
    quoteEn: z.string().trim().max(1000).optional(),
    source: z
      .enum(['google', 'clinic_verified', 'clinician', 'patient_invite', 'instagram', 'direct'])
      .optional(),
    reviewedAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tarix düzgün formatda olmalıdır')
      .optional(),
    isPublished: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Ən azı bir sahə yenilənməlidir',
  });

export async function listClinicianReviews(db: DrizzleDb = getDb()): Promise<ClinicianReviewDTO[]> {
  const [reviewRows, specialtyRows] = await Promise.all([
    db
      .select()
      .from(patientReviews)
      .orderBy(asc(patientReviews.sortOrder), desc(patientReviews.reviewedAt)),
    db.select().from(specialties).orderBy(asc(specialties.sortOrder)),
  ]);

  const specialtyTitleById = new Map(
    specialtyRows.map((s) => [s.id, resolveLocalized(s.title, 'az')])
  );

  return reviewRows.map((row) => ({
    id: row.id,
    authorDisplayName: row.authorDisplayName,
    specialtyId: row.specialtyId,
    specialtyTitle: row.specialtyId ? (specialtyTitleById.get(row.specialtyId) ?? null) : null,
    rating: row.rating,
    quoteAz: resolveLocalized(row.quote, 'az'),
    quoteRu: row.quote.ru ?? '',
    quoteEn: row.quote.en ?? '',
    source: row.source ?? 'clinician',
    reviewedAt: row.reviewedAt,
    isVerified: row.isVerified,
    isVerifiedVisit: row.isVerifiedVisit,
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
  }));
}

export async function createClinicianReview(
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianReviewDTO> {
  const parsed = CreateReviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Rəy məlumatları düzgün deyil'
    );
  }

  const input = parsed.data;
  const now = new Date();
  const reviewedAt = input.reviewedAt ?? now.toISOString().slice(0, 10);
  const slug = `review-${slugifyAz(input.authorDisplayName) || 'pasiyent'}-${now.getTime().toString(36)}`;

  const [inserted] = await db
    .insert(patientReviews)
    .values({
      slug,
      authorDisplayName: input.authorDisplayName,
      specialtyId: input.specialtyId ?? null,
      rating: input.rating,
      quote: buildLocalizedField(input.quoteAz, input.quoteRu, input.quoteEn),
      source: input.source,
      reviewedAt,
      isVerified: true,
      isPublished: input.isPublished,
      sortOrder: input.sortOrder ?? 0,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: patientReviews.id });

  if (!inserted) {
    throw new ClinicianOperationError('INSERT_FAILED', 500, 'Rəy əlavə edilə bilmədi');
  }

  const all = await listClinicianReviews(db);
  return all.find((r) => r.id === inserted.id)!;
}

export async function updateClinicianReview(
  id: string,
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianReviewDTO> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış rəy identifikatoru');
  }

  const parsed = UpdateReviewSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Rəy yeniləmə məlumatları düzgün deyil'
    );
  }

  const [existing] = await db
    .select()
    .from(patientReviews)
    .where(eq(patientReviews.id, id))
    .limit(1);
  if (!existing) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Rəy tapılmadı');
  }

  const input = parsed.data;
  const nextQuote =
    input.quoteAz !== undefined || input.quoteRu !== undefined || input.quoteEn !== undefined
      ? buildLocalizedField(
          input.quoteAz ?? resolveLocalized(existing.quote, 'az'),
          input.quoteRu !== undefined ? input.quoteRu : existing.quote.ru,
          input.quoteEn !== undefined ? input.quoteEn : existing.quote.en,
          existing.quote
        )
      : undefined;

  await db
    .update(patientReviews)
    .set({
      ...(input.authorDisplayName !== undefined
        ? { authorDisplayName: input.authorDisplayName }
        : {}),
      ...(input.specialtyId !== undefined ? { specialtyId: input.specialtyId } : {}),
      ...(input.rating !== undefined ? { rating: input.rating } : {}),
      ...(nextQuote !== undefined ? { quote: nextQuote } : {}),
      ...(input.source !== undefined ? { source: input.source } : {}),
      ...(input.reviewedAt !== undefined ? { reviewedAt: input.reviewedAt } : {}),
      ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      updatedAt: new Date(),
    })
    .where(eq(patientReviews.id, id));

  const all = await listClinicianReviews(db);
  return all.find((r) => r.id === id)!;
}

export async function deleteClinicianReview(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış rəy identifikatoru');
  }

  const deleted = await db
    .delete(patientReviews)
    .where(eq(patientReviews.id, id))
    .returning({ id: patientReviews.id });

  if (!deleted[0]) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Rəy tapılmadı');
  }

  return deleted[0];
}

// ---------------------------------------------------------------------------
// 3. General FAQs Manager
// ---------------------------------------------------------------------------

export interface ClinicianFaqDTO {
  id: string;
  slug: string;
  groupKey: string;
  questionAz: string;
  questionRu: string;
  questionEn: string;
  answerAz: string;
  answerRu: string;
  answerEn: string;
  isPublished: boolean;
  sortOrder: number;
}

export const CreateFaqSchema = z.object({
  groupKey: z.enum(['preparation', 'booking', 'general']).default('preparation'),
  questionAz: z.string().trim().min(5, 'Sual ən azı 5 simvol olmalıdır').max(300),
  questionRu: z.string().trim().max(300).optional(),
  questionEn: z.string().trim().max(300).optional(),
  answerAz: z.string().trim().min(10, 'Cavab ən azı 10 simvol olmalıdır').max(2000),
  answerRu: z.string().trim().max(2000).optional(),
  answerEn: z.string().trim().max(2000).optional(),
  isPublished: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(0).max(999).optional(),
});

export const UpdateFaqSchema = CreateFaqSchema.partial().refine(
  (obj) => Object.keys(obj).length > 0,
  { message: 'Ən azı bir sahə yenilənməlidir' }
);

export async function listClinicianFaqs(db: DrizzleDb = getDb()): Promise<ClinicianFaqDTO[]> {
  const rows = await db
    .select()
    .from(generalFaqs)
    .orderBy(asc(generalFaqs.sortOrder), asc(generalFaqs.createdAt));

  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    groupKey: row.groupKey,
    questionAz: resolveLocalized(row.question, 'az'),
    questionRu: row.question.ru ?? '',
    questionEn: row.question.en ?? '',
    answerAz: resolveLocalized(row.answer, 'az'),
    answerRu: row.answer.ru ?? '',
    answerEn: row.answer.en ?? '',
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
  }));
}

export async function createClinicianFaq(
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianFaqDTO> {
  const parsed = CreateFaqSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Sual məlumatları düzgün deyil'
    );
  }

  const input = parsed.data;
  const now = new Date();
  const existingRows = await db.select({ sortOrder: generalFaqs.sortOrder }).from(generalFaqs);
  const nextOrder =
    input.sortOrder ?? existingRows.reduce((max, row) => Math.max(max, row.sortOrder), 0) + 1;

  const baseSlug = slugifyAz(input.questionAz).slice(0, 60) || 'sual';
  const slug = `${baseSlug}-${now.getTime().toString(36)}`;

  const [inserted] = await db
    .insert(generalFaqs)
    .values({
      slug,
      groupKey: input.groupKey,
      question: buildLocalizedField(input.questionAz, input.questionRu, input.questionEn),
      answer: buildLocalizedField(input.answerAz, input.answerRu, input.answerEn),
      isPublished: input.isPublished,
      sortOrder: nextOrder,
      createdAt: now,
      updatedAt: now,
    })
    .returning({ id: generalFaqs.id });

  if (!inserted) {
    throw new ClinicianOperationError('INSERT_FAILED', 500, 'Sual əlavə edilə bilmədi');
  }

  const all = await listClinicianFaqs(db);
  return all.find((f) => f.id === inserted.id)!;
}

export async function updateClinicianFaq(
  id: string,
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianFaqDTO> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış sual identifikatoru');
  }

  const parsed = UpdateFaqSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Sual yeniləmə məlumatları düzgün deyil'
    );
  }

  const [existing] = await db.select().from(generalFaqs).where(eq(generalFaqs.id, id)).limit(1);
  if (!existing) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Sual tapılmadı');
  }

  const input = parsed.data;
  const nextQuestion =
    input.questionAz !== undefined ||
    input.questionRu !== undefined ||
    input.questionEn !== undefined
      ? buildLocalizedField(
          input.questionAz ?? resolveLocalized(existing.question, 'az'),
          input.questionRu !== undefined ? input.questionRu : existing.question.ru,
          input.questionEn !== undefined ? input.questionEn : existing.question.en,
          existing.question
        )
      : undefined;

  const nextAnswer =
    input.answerAz !== undefined || input.answerRu !== undefined || input.answerEn !== undefined
      ? buildLocalizedField(
          input.answerAz ?? resolveLocalized(existing.answer, 'az'),
          input.answerRu !== undefined ? input.answerRu : existing.answer.ru,
          input.answerEn !== undefined ? input.answerEn : existing.answer.en,
          existing.answer
        )
      : undefined;

  await db
    .update(generalFaqs)
    .set({
      ...(input.groupKey !== undefined ? { groupKey: input.groupKey } : {}),
      ...(nextQuestion !== undefined ? { question: nextQuestion } : {}),
      ...(nextAnswer !== undefined ? { answer: nextAnswer } : {}),
      ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      updatedAt: new Date(),
    })
    .where(eq(generalFaqs.id, id));

  const all = await listClinicianFaqs(db);
  return all.find((f) => f.id === id)!;
}

export async function deleteClinicianFaq(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış sual identifikatoru');
  }

  const deleted = await db
    .delete(generalFaqs)
    .where(eq(generalFaqs.id, id))
    .returning({ id: generalFaqs.id });

  if (!deleted[0]) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Sual tapılmadı');
  }

  return deleted[0];
}

// ---------------------------------------------------------------------------
// 4. Before / After Cases Manager & Validated Case Media Storage
// ---------------------------------------------------------------------------

export interface ClinicianCaseDTO {
  id: string;
  slug: string;
  specialtyId: string;
  specialtyTitle: string;
  titleAz: string;
  titleRu: string;
  titleEn: string;
  clinicalContextAz: string;
  clinicalContextRu: string;
  clinicalContextEn: string;
  sessionsCount: number | null;
  beforeImageUrl: string;
  afterImageUrl: string;
  consentConfirmed: boolean;
  isPublished: boolean;
  sortOrder: number;
}

const UploadedImageInputSchema = z.object({
  dataBase64: z.string().min(1),
  mimeType: z.string().max(64).optional(),
});

export const CreateCaseSchema = z
  .object({
    specialtyId: z.string().uuid('İxtisas seçilməlidir'),
    titleAz: z.string().trim().min(5, 'Başlıq ən azı 5 simvol olmalıdır').max(200),
    titleRu: z.string().trim().max(200).optional(),
    titleEn: z.string().trim().max(200).optional(),
    clinicalContextAz: z
      .string()
      .trim()
      .min(10, 'Klinik təsvir ən azı 10 simvol olmalıdır')
      .max(1000),
    clinicalContextRu: z.string().trim().max(1000).optional(),
    clinicalContextEn: z.string().trim().max(1000).optional(),
    sessionsCount: z.coerce.number().int().min(1).max(30).nullable().optional(),
    beforeImageUrl: z.string().trim().optional(),
    afterImageUrl: z.string().trim().optional(),
    beforeImageUpload: UploadedImageInputSchema.optional(),
    afterImageUpload: UploadedImageInputSchema.optional(),
    consentConfirmed: z.boolean().default(false),
    isPublished: z.boolean().default(false),
    sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  })
  .superRefine((val, ctx) => {
    if (val.isPublished && !val.consentConfirmed) {
      ctx.addIssue({
        code: 'custom',
        path: ['consentConfirmed'],
        message: 'Nəticəni dərc etmək üçün pasiyentin yazılı razılığı təsdiqlənməlidir',
      });
    }
    if (
      !val.beforeImageUpload &&
      (!val.beforeImageUrl || !isValidCaseImageUrl(val.beforeImageUrl))
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['beforeImageUrl'],
        message: 'Əvvəl şəkli yüklənməli və ya etibarlı şəkil seçilməlidir',
      });
    }
    if (!val.afterImageUpload && (!val.afterImageUrl || !isValidCaseImageUrl(val.afterImageUrl))) {
      ctx.addIssue({
        code: 'custom',
        path: ['afterImageUrl'],
        message: 'Sonra şəkli yüklənməli və ya etibarlı şəkil seçilməlidir',
      });
    }
  });

export const UpdateCaseSchema = z
  .object({
    specialtyId: z.string().uuid().optional(),
    titleAz: z.string().trim().min(5).max(200).optional(),
    titleRu: z.string().trim().max(200).optional(),
    titleEn: z.string().trim().max(200).optional(),
    clinicalContextAz: z.string().trim().min(10).max(1000).optional(),
    clinicalContextRu: z.string().trim().max(1000).optional(),
    clinicalContextEn: z.string().trim().max(1000).optional(),
    sessionsCount: z.coerce.number().int().min(1).max(30).nullable().optional(),
    beforeImageUrl: z.string().trim().optional(),
    afterImageUrl: z.string().trim().optional(),
    beforeImageUpload: UploadedImageInputSchema.optional(),
    afterImageUpload: UploadedImageInputSchema.optional(),
    consentConfirmed: z.boolean().optional(),
    isPublished: z.boolean().optional(),
    sortOrder: z.coerce.number().int().min(0).max(999).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Ən azı bir sahə yenilənməlidir',
  });

async function persistValidatedCaseImage(
  upload: { dataBase64: string; mimeType?: string },
  db: DrizzleDb
): Promise<string> {
  let validated;
  try {
    validated = decodeAndValidateBase64Attachment({
      dataBase64: upload.dataBase64,
      mimeType: upload.mimeType ?? null,
    });
  } catch (err) {
    if (err instanceof AttachmentValidationError) {
      throw new ClinicianOperationError(
        err.code,
        400,
        'Şəkil yalnız JPEG, PNG və ya WebP formatında və 3 MB həddində ola bilər'
      );
    }
    throw err;
  }

  const [asset] = await db
    .insert(caseMediaAssets)
    .values({
      mimeType: validated.mimeType,
      byteSize: validated.byteSize,
      dataBase64: validated.buffer.toString('base64'),
    })
    .returning({ id: caseMediaAssets.id });

  if (!asset) {
    throw new ClinicianOperationError('MEDIA_STORE_FAILED', 500, 'Şəkil yadda saxlanıla bilmədi');
  }

  return `/api/media/cases/${asset.id}`;
}

export async function listClinicianCases(db: DrizzleDb = getDb()): Promise<ClinicianCaseDTO[]> {
  const [caseRows, specialtyRows] = await Promise.all([
    db
      .select()
      .from(beforeAfterCases)
      .orderBy(asc(beforeAfterCases.sortOrder), desc(beforeAfterCases.createdAt)),
    db.select().from(specialties).orderBy(asc(specialties.sortOrder)),
  ]);

  const specialtyTitleById = new Map(
    specialtyRows.map((s) => [s.id, resolveLocalized(s.title, 'az')])
  );

  return caseRows.map((row) => ({
    id: row.id,
    slug: row.slug,
    specialtyId: row.specialtyId,
    specialtyTitle: specialtyTitleById.get(row.specialtyId) ?? '',
    titleAz: resolveLocalized(row.title, 'az'),
    titleRu: row.title.ru ?? '',
    titleEn: row.title.en ?? '',
    clinicalContextAz: resolveLocalized(row.clinicalContext, 'az'),
    clinicalContextRu: row.clinicalContext.ru ?? '',
    clinicalContextEn: row.clinicalContext.en ?? '',
    sessionsCount: row.sessionsCount,
    beforeImageUrl: row.beforeImageUrl,
    afterImageUrl: row.afterImageUrl,
    consentConfirmed: row.patientConsentDocumented,
    isPublished: row.isPublished,
    sortOrder: row.sortOrder,
  }));
}

export async function createClinicianCase(
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianCaseDTO> {
  const parsed = CreateCaseSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Nəticə məlumatları düzgün deyil'
    );
  }

  const input = parsed.data;
  const [spec] = await db
    .select({ id: specialties.id })
    .from(specialties)
    .where(eq(specialties.id, input.specialtyId))
    .limit(1);
  if (!spec) {
    throw new ClinicianOperationError('SPECIALTY_NOT_FOUND', 404, 'Seçilmiş ixtisas tapılmadı');
  }

  const beforeUrl = input.beforeImageUpload
    ? await persistValidatedCaseImage(input.beforeImageUpload, db)
    : input.beforeImageUrl!.trim();
  const afterUrl = input.afterImageUpload
    ? await persistValidatedCaseImage(input.afterImageUpload, db)
    : input.afterImageUrl!.trim();

  const now = new Date();
  const baseSlug = slugifyAz(input.titleAz).slice(0, 60) || 'netice';
  const slug = `${baseSlug}-${now.getTime().toString(36)}`;

  try {
    const [inserted] = await db
      .insert(beforeAfterCases)
      .values({
        slug,
        specialtyId: input.specialtyId,
        title: buildLocalizedField(input.titleAz, input.titleRu, input.titleEn),
        clinicalContext: buildLocalizedField(
          input.clinicalContextAz,
          input.clinicalContextRu,
          input.clinicalContextEn
        ),
        sessionsCount: input.sessionsCount ?? null,
        beforeImageUrl: beforeUrl,
        afterImageUrl: afterUrl,
        patientConsentDocumented: input.consentConfirmed,
        isPublished: input.isPublished,
        sortOrder: input.sortOrder ?? 0,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: beforeAfterCases.id });

    if (!inserted) {
      throw new ClinicianOperationError('INSERT_FAILED', 500, 'Nəticə yaradıla bilmədi');
    }

    const all = await listClinicianCases(db);
    return all.find((c) => c.id === inserted.id)!;
  } catch (error) {
    if (isPgUniqueViolation(error)) {
      throw new ClinicianOperationError('CONFLICT', 409, 'Bu adda nəticə artıq mövcuddur');
    }
    throw error;
  }
}

export async function updateClinicianCase(
  id: string,
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianCaseDTO> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış nəticə identifikatoru');
  }

  const parsed = UpdateCaseSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Yeniləmə məlumatları düzgün deyil'
    );
  }

  const [existing] = await db
    .select()
    .from(beforeAfterCases)
    .where(eq(beforeAfterCases.id, id))
    .limit(1);
  if (!existing) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Nəticə tapılmadı');
  }

  const input = parsed.data;
  const nextConsent = input.consentConfirmed ?? existing.patientConsentDocumented;
  const nextPublished = input.isPublished ?? existing.isPublished;

  if (nextPublished && !nextConsent) {
    throw new ClinicianOperationError(
      'CONSENT_REQUIRED',
      400,
      'Nəticəni dərc etmək üçün pasiyentin yazılı razılığı təsdiqlənməlidir'
    );
  }

  if (input.beforeImageUrl !== undefined && !isValidCaseImageUrl(input.beforeImageUrl)) {
    throw new ClinicianOperationError(
      'INVALID_IMAGE_URL',
      400,
      'Əvvəl şəklinin ünvanı etibarsızdır'
    );
  }
  if (input.afterImageUrl !== undefined && !isValidCaseImageUrl(input.afterImageUrl)) {
    throw new ClinicianOperationError(
      'INVALID_IMAGE_URL',
      400,
      'Sonra şəklinin ünvanı etibarsızdır'
    );
  }

  const nextBeforeUrl = input.beforeImageUpload
    ? await persistValidatedCaseImage(input.beforeImageUpload, db)
    : input.beforeImageUrl;
  const nextAfterUrl = input.afterImageUpload
    ? await persistValidatedCaseImage(input.afterImageUpload, db)
    : input.afterImageUrl;

  const nextTitle =
    input.titleAz !== undefined || input.titleRu !== undefined || input.titleEn !== undefined
      ? buildLocalizedField(
          input.titleAz ?? resolveLocalized(existing.title, 'az'),
          input.titleRu !== undefined ? input.titleRu : existing.title.ru,
          input.titleEn !== undefined ? input.titleEn : existing.title.en,
          existing.title
        )
      : undefined;

  const nextContext =
    input.clinicalContextAz !== undefined ||
    input.clinicalContextRu !== undefined ||
    input.clinicalContextEn !== undefined
      ? buildLocalizedField(
          input.clinicalContextAz ?? resolveLocalized(existing.clinicalContext, 'az'),
          input.clinicalContextRu !== undefined
            ? input.clinicalContextRu
            : existing.clinicalContext.ru,
          input.clinicalContextEn !== undefined
            ? input.clinicalContextEn
            : existing.clinicalContext.en,
          existing.clinicalContext
        )
      : undefined;

  await db
    .update(beforeAfterCases)
    .set({
      ...(input.specialtyId !== undefined ? { specialtyId: input.specialtyId } : {}),
      ...(nextTitle !== undefined ? { title: nextTitle } : {}),
      ...(nextContext !== undefined ? { clinicalContext: nextContext } : {}),
      ...(input.sessionsCount !== undefined ? { sessionsCount: input.sessionsCount } : {}),
      ...(nextBeforeUrl !== undefined ? { beforeImageUrl: nextBeforeUrl } : {}),
      ...(nextAfterUrl !== undefined ? { afterImageUrl: nextAfterUrl } : {}),
      patientConsentDocumented: nextConsent,
      isPublished: nextPublished,
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      updatedAt: new Date(),
    })
    .where(eq(beforeAfterCases.id, id));

  const all = await listClinicianCases(db);
  return all.find((c) => c.id === id)!;
}

export async function deleteClinicianCase(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış nəticə identifikatoru');
  }

  const [existing] = await db
    .select()
    .from(beforeAfterCases)
    .where(eq(beforeAfterCases.id, id))
    .limit(1);

  if (!existing) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Nəticə tapılmadı');
  }

  await db.delete(beforeAfterCases).where(eq(beforeAfterCases.id, id));

  // Best-effort cleanup of stored case_media_assets no longer referenced
  const candidateUrls = [existing.beforeImageUrl, existing.afterImageUrl];
  for (const url of candidateUrls) {
    const match = /^\/api\/media\/cases\/([0-9a-f-]{36})$/i.exec(url);
    const assetId = match?.[1];
    if (!assetId) continue;
    const stillUsed = await db
      .select({ id: beforeAfterCases.id })
      .from(beforeAfterCases)
      .where(or(eq(beforeAfterCases.beforeImageUrl, url), eq(beforeAfterCases.afterImageUrl, url)))
      .limit(1);
    if (stillUsed.length === 0) {
      await db.delete(caseMediaAssets).where(eq(caseMediaAssets.id, assetId));
    }
  }

  return { id: existing.id };
}

export async function getCaseMediaAssetForDelivery(
  id: string,
  opts: { isClinician: boolean; db?: DrizzleDb }
): Promise<{ mimeType: string; bytes: Buffer; isPublic: boolean } | null> {
  if (!z.string().uuid().safeParse(id).success) {
    return null;
  }

  const db = opts.db ?? getDb();
  const [asset] = await db
    .select()
    .from(caseMediaAssets)
    .where(eq(caseMediaAssets.id, id))
    .limit(1);

  if (!asset) {
    return null;
  }

  const assetUrl = `/api/media/cases/${asset.id}`;
  const [publishedCase] = await db
    .select({ id: beforeAfterCases.id })
    .from(beforeAfterCases)
    .where(
      and(
        eq(beforeAfterCases.isPublished, true),
        eq(beforeAfterCases.patientConsentDocumented, true),
        or(
          eq(beforeAfterCases.beforeImageUrl, assetUrl),
          eq(beforeAfterCases.afterImageUrl, assetUrl)
        )
      )
    )
    .limit(1);

  const isPublic = Boolean(publishedCase);
  if (!isPublic && !opts.isClinician) {
    return null;
  }

  return {
    mimeType: asset.mimeType,
    bytes: Buffer.from(asset.dataBase64, 'base64'),
    isPublic,
  };
}
