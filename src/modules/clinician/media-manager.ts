import { and, asc, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { caseMediaAssets, clinicMediaItems } from '@/lib/db/schema';
import {
  AttachmentValidationError,
  decodeAndValidateBase64Attachment,
  isPdfMime,
} from '@/lib/media/image-validation';
import {
  extractYouTubeVideoId,
  isInstagramVideoUrl,
  isLocalMp4VideoUrl,
  isValidClinicVideoUrl,
} from '@/lib/media/video-url';
import { ClinicianOperationError } from './errors';

export { extractYouTubeVideoId, isInstagramVideoUrl, isLocalMp4VideoUrl, isValidClinicVideoUrl };

export const CLINIC_MEDIA_TYPES = ['photo', 'video_reel'] as const;
export type ClinicMediaType = (typeof CLINIC_MEDIA_TYPES)[number];

export const CLINIC_MEDIA_CATEGORIES = ['doctor', 'hospital', 'procedure', 'education'] as const;
export type ClinicMediaCategory = (typeof CLINIC_MEDIA_CATEGORIES)[number];

export interface ClinicianMediaItemDTO {
  id: string;
  mediaType: ClinicMediaType;
  category: ClinicMediaCategory;
  titleAz: string;
  titleRu: string;
  titleEn: string;
  captionAz: string;
  captionRu: string;
  captionEn: string;
  mediaAssetId: string | null;
  localImagePath: string | null;
  imageUrl: string | null;
  videoUrl: string | null;
  durationLabel: string | null;
  displayOrder: number;
  isPublished: boolean;
  createdAt: string;
}

const LOCAL_GALLERY_PATH_REGEX =
  /^(\/images\/(?:showcase|dr-parviz)\/[a-z0-9._-]+\.(?:jpg|jpeg|png|webp)|\/media\/(?:pilot|dr-parviz)\/[a-z0-9._-]+\.(?:jpg|jpeg|png|webp))$/i;

export function isValidLocalGalleryImagePath(value: string): boolean {
  const trimmed = value.trim();
  if (trimmed.includes('..')) return false;
  return LOCAL_GALLERY_PATH_REGEX.test(trimmed);
}

const ImageUploadSchema = z.object({
  dataBase64: z.string().min(1),
  mimeType: z.string().max(64).optional(),
});

export const CreateClinicMediaSchema = z
  .object({
    mediaType: z.enum(CLINIC_MEDIA_TYPES),
    category: z.enum(CLINIC_MEDIA_CATEGORIES),
    titleAz: z.string().trim().min(2, 'Başlıq ən azı 2 simvol olmalıdır').max(160),
    titleRu: z.string().trim().max(160).optional().default(''),
    titleEn: z.string().trim().max(160).optional().default(''),
    captionAz: z.string().trim().max(500).optional().default(''),
    captionRu: z.string().trim().max(500).optional().default(''),
    captionEn: z.string().trim().max(500).optional().default(''),
    imageUpload: ImageUploadSchema.optional(),
    localImagePath: z.string().trim().nullable().optional(),
    videoUrl: z.string().trim().max(500).nullable().optional(),
    durationLabel: z
      .string()
      .trim()
      .max(16)
      .regex(/^\d{1,2}:\d{2}$/, 'Müddət 0:45 formatında olmalıdır')
      .nullable()
      .optional(),
    displayOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
    isPublished: z.boolean().optional().default(true),
  })
  .superRefine((val, ctx) => {
    if (!val.imageUpload) {
      if (!val.localImagePath || !isValidLocalGalleryImagePath(val.localImagePath)) {
        ctx.addIssue({
          code: 'custom',
          path: ['imageUpload'],
          message: 'Şəkil yüklənməli və ya etibarlı klinika şəkli seçilməlidir',
        });
      }
    }

    if (val.mediaType === 'video_reel') {
      if (!val.videoUrl || !isValidClinicVideoUrl(val.videoUrl)) {
        ctx.addIssue({
          code: 'custom',
          path: ['videoUrl'],
          message: 'Etibarlı Instagram, YouTube və ya klinika video keçidi daxil edilməlidir',
        });
      }
    } else if (val.videoUrl && val.videoUrl.length > 0 && !isValidClinicVideoUrl(val.videoUrl)) {
      ctx.addIssue({
        code: 'custom',
        path: ['videoUrl'],
        message: 'Video keçidi etibarlı deyil',
      });
    }
  });

export const UpdateClinicMediaSchema = z
  .object({
    mediaType: z.enum(CLINIC_MEDIA_TYPES).optional(),
    category: z.enum(CLINIC_MEDIA_CATEGORIES).optional(),
    titleAz: z.string().trim().min(2, 'Başlıq ən azı 2 simvol olmalıdır').max(160).optional(),
    titleRu: z.string().trim().max(160).optional(),
    titleEn: z.string().trim().max(160).optional(),
    captionAz: z.string().trim().max(500).optional(),
    captionRu: z.string().trim().max(500).optional(),
    captionEn: z.string().trim().max(500).optional(),
    imageUpload: ImageUploadSchema.optional(),
    localImagePath: z.string().trim().nullable().optional(),
    videoUrl: z.string().trim().max(500).nullable().optional(),
    durationLabel: z
      .string()
      .trim()
      .max(16)
      .regex(/^\d{1,2}:\d{2}$/, 'Müddət 0:45 formatında olmalıdır')
      .nullable()
      .optional(),
    displayOrder: z.coerce.number().int().min(0).max(999).optional(),
    isPublished: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'Ən azı bir sahə yenilənməlidir',
  });

async function persistValidatedGalleryImage(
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

  if (isPdfMime(validated.mimeType)) {
    throw new ClinicianOperationError(
      'UNSUPPORTED_IMAGE_TYPE',
      400,
      'Qalereya üçün yalnız JPEG, PNG və ya WebP şəkli yükləmək olar'
    );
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

  return asset.id;
}

function serializeRow(row: typeof clinicMediaItems.$inferSelect): ClinicianMediaItemDTO {
  return {
    id: row.id,
    mediaType: row.mediaType,
    category: row.category,
    titleAz: row.titleAz,
    titleRu: row.titleRu,
    titleEn: row.titleEn,
    captionAz: row.captionAz,
    captionRu: row.captionRu,
    captionEn: row.captionEn,
    mediaAssetId: row.mediaAssetId,
    localImagePath: row.localImagePath,
    imageUrl: row.mediaAssetId
      ? `/api/media/gallery/${row.mediaAssetId}`
      : (row.localImagePath ?? null),
    videoUrl: row.videoUrl,
    durationLabel: row.durationLabel,
    displayOrder: row.displayOrder,
    isPublished: row.isPublished,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listClinicianMediaItems(
  db: DrizzleDb = getDb()
): Promise<ClinicianMediaItemDTO[]> {
  const rows = await db
    .select()
    .from(clinicMediaItems)
    .orderBy(asc(clinicMediaItems.displayOrder), desc(clinicMediaItems.createdAt));

  return rows.map(serializeRow);
}

export async function createClinicianMediaItem(
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianMediaItemDTO> {
  const parsed = CreateClinicMediaSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Media məlumatları düzgün deyil'
    );
  }

  const input = parsed.data;
  const mediaAssetId = input.imageUpload
    ? await persistValidatedGalleryImage(input.imageUpload, db)
    : null;
  const localImagePath = mediaAssetId ? null : (input.localImagePath?.trim() ?? null);

  const [inserted] = await db
    .insert(clinicMediaItems)
    .values({
      mediaType: input.mediaType,
      category: input.category,
      titleAz: input.titleAz,
      titleRu: input.titleRu || input.titleAz,
      titleEn: input.titleEn || input.titleAz,
      captionAz: input.captionAz,
      captionRu: input.captionRu || input.captionAz,
      captionEn: input.captionEn || input.captionAz,
      mediaAssetId,
      localImagePath,
      videoUrl: input.videoUrl?.trim() || null,
      durationLabel: input.durationLabel?.trim() || null,
      displayOrder: input.displayOrder,
      isPublished: input.isPublished,
      createdAt: new Date(),
    })
    .returning();

  if (!inserted) {
    throw new ClinicianOperationError('INSERT_FAILED', 500, 'Media qeydi əlavə edilə bilmədi');
  }

  return serializeRow(inserted);
}

export async function updateClinicianMediaItem(
  id: string,
  rawInput: unknown,
  db: DrizzleDb = getDb()
): Promise<ClinicianMediaItemDTO> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış media identifikatoru');
  }

  const parsed = UpdateClinicMediaSchema.safeParse(rawInput);
  if (!parsed.success) {
    throw new ClinicianOperationError(
      'VALIDATION_FAILED',
      400,
      parsed.error.issues[0]?.message ?? 'Media yeniləmə məlumatları düzgün deyil'
    );
  }

  const [existing] = await db
    .select()
    .from(clinicMediaItems)
    .where(eq(clinicMediaItems.id, id))
    .limit(1);

  if (!existing) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Media qeydi tapılmadı');
  }

  const input = parsed.data;
  const nextMediaType = input.mediaType ?? existing.mediaType;
  const nextVideoUrl =
    input.videoUrl !== undefined ? input.videoUrl?.trim() || null : existing.videoUrl;

  if (nextMediaType === 'video_reel' && (!nextVideoUrl || !isValidClinicVideoUrl(nextVideoUrl))) {
    throw new ClinicianOperationError(
      'INVALID_VIDEO_URL',
      400,
      'Etibarlı Instagram, YouTube və ya klinika video keçidi daxil edilməlidir'
    );
  }

  if (
    input.localImagePath !== undefined &&
    input.localImagePath !== null &&
    !isValidLocalGalleryImagePath(input.localImagePath)
  ) {
    throw new ClinicianOperationError(
      'INVALID_IMAGE_PATH',
      400,
      'Seçilmiş klinika şəkli etibarlı deyil'
    );
  }

  let nextAssetId = existing.mediaAssetId;
  let nextLocalImagePath = existing.localImagePath;
  if (input.imageUpload) {
    nextAssetId = await persistValidatedGalleryImage(input.imageUpload, db);
    nextLocalImagePath = null;
  } else if (input.localImagePath !== undefined) {
    nextLocalImagePath = input.localImagePath;
    if (input.localImagePath) {
      nextAssetId = null;
    }
  }

  const [updated] = await db
    .update(clinicMediaItems)
    .set({
      ...(input.mediaType !== undefined ? { mediaType: input.mediaType } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.titleAz !== undefined ? { titleAz: input.titleAz } : {}),
      ...(input.titleRu !== undefined ? { titleRu: input.titleRu } : {}),
      ...(input.titleEn !== undefined ? { titleEn: input.titleEn } : {}),
      ...(input.captionAz !== undefined ? { captionAz: input.captionAz } : {}),
      ...(input.captionRu !== undefined ? { captionRu: input.captionRu } : {}),
      ...(input.captionEn !== undefined ? { captionEn: input.captionEn } : {}),
      mediaAssetId: nextAssetId,
      localImagePath: nextLocalImagePath,
      videoUrl: nextVideoUrl,
      ...(input.durationLabel !== undefined
        ? { durationLabel: input.durationLabel?.trim() || null }
        : {}),
      ...(input.displayOrder !== undefined ? { displayOrder: input.displayOrder } : {}),
      ...(input.isPublished !== undefined ? { isPublished: input.isPublished } : {}),
    })
    .where(eq(clinicMediaItems.id, id))
    .returning();

  if (!updated) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Media qeydi tapılmadı');
  }

  return serializeRow(updated);
}

export async function deleteClinicianMediaItem(
  id: string,
  db: DrizzleDb = getDb()
): Promise<{ id: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    throw new ClinicianOperationError('INVALID_ID', 400, 'Yanlış media identifikatoru');
  }

  const [existing] = await db
    .select()
    .from(clinicMediaItems)
    .where(eq(clinicMediaItems.id, id))
    .limit(1);

  if (!existing) {
    throw new ClinicianOperationError('NOT_FOUND', 404, 'Media qeydi tapılmadı');
  }

  await db.delete(clinicMediaItems).where(eq(clinicMediaItems.id, id));

  if (existing.mediaAssetId) {
    const stillUsed = await db
      .select({ id: clinicMediaItems.id })
      .from(clinicMediaItems)
      .where(eq(clinicMediaItems.mediaAssetId, existing.mediaAssetId))
      .limit(1);

    if (stillUsed.length === 0) {
      await db.delete(caseMediaAssets).where(eq(caseMediaAssets.id, existing.mediaAssetId));
    }
  }

  return { id: existing.id };
}

export async function getGalleryMediaAssetForDelivery(
  id: string,
  opts: { isClinician: boolean; db?: DrizzleDb }
): Promise<{ mimeType: string; bytes: Buffer; isPublic: boolean } | null> {
  if (!z.string().uuid().safeParse(id).success) {
    return null;
  }

  const db = opts.db ?? getDb();
  const [assetRows, publishedRows] = await Promise.all([
    db.select().from(caseMediaAssets).where(eq(caseMediaAssets.id, id)).limit(1),
    db
      .select({ id: clinicMediaItems.id })
      .from(clinicMediaItems)
      .where(and(eq(clinicMediaItems.mediaAssetId, id), eq(clinicMediaItems.isPublished, true)))
      .limit(1),
  ]);

  const asset = assetRows[0];
  if (!asset) {
    return null;
  }

  const isPublic = Boolean(publishedRows[0]);
  if (!isPublic && !opts.isClinician) {
    return null;
  }

  return {
    mimeType: asset.mimeType,
    bytes: Buffer.from(asset.dataBase64, 'base64'),
    isPublic,
  };
}
