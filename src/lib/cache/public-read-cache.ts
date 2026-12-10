import { asc, desc, eq } from 'drizzle-orm';
import { revalidateTag, unstable_cache } from 'next/cache';
import { getDb, type DrizzleDb } from '@/lib/db/client';
import { clinicMediaItems } from '@/lib/db/schema';

export const PUBLIC_READ_REVALIDATE_SECONDS = 300;
export const CMS_CACHE_TAG = 'clinical-cms';
export const SCHEDULING_CACHE_TAG = 'scheduling-options';
export const CLINIC_SETTINGS_CACHE_TAG = 'clinic-settings';
export const CLINIC_MEDIA_CACHE_TAG = 'clinic-media';

export function invalidatePublicCmsCache(): void {
  revalidateTag(CMS_CACHE_TAG, { expire: 0 });
}

export function invalidateSchedulingCache(): void {
  revalidateTag(CMS_CACHE_TAG, { expire: 0 });
  revalidateTag(SCHEDULING_CACHE_TAG, { expire: 0 });
}

export function invalidateClinicSettingsCache(): void {
  revalidateTag(CLINIC_SETTINGS_CACHE_TAG, { expire: 0 });
  revalidateTag(CMS_CACHE_TAG, { expire: 0 });
  revalidateTag(SCHEDULING_CACHE_TAG, { expire: 0 });
}

export function invalidateClinicMediaCache(): void {
  revalidateTag(CLINIC_MEDIA_CACHE_TAG, { expire: 0 });
  revalidateTag(CMS_CACHE_TAG, { expire: 0 });
}

/**
 * Wraps a read-only public query with the Next.js data cache.
 * The cached path is only used when the caller passes no explicit overrides
 * (db / config / now); tests and scripts that inject dependencies run uncached.
 * Call arguments are part of the cache key, so locale/slug are keyed automatically.
 */
export function cachePublicRead<A extends unknown[], R>(
  keyPrefix: string,
  tag: string,
  load: (...args: A) => Promise<R>
): (...args: A) => Promise<R> {
  return unstable_cache(load, [keyPrefix], {
    revalidate: PUBLIC_READ_REVALIDATE_SECONDS,
    tags: [tag],
  });
}

export function hasOverrides(opts: object | undefined): boolean {
  return opts !== undefined && Object.values(opts).some((value) => value !== undefined);
}

export interface PublishedClinicMediaItem {
  id: string;
  mediaType: 'photo' | 'video_reel';
  category: 'doctor' | 'hospital' | 'procedure' | 'education';
  titleAz: string;
  titleRu: string;
  titleEn: string;
  captionAz: string;
  captionRu: string;
  captionEn: string;
  imageUrl: string | null;
  videoUrl: string | null;
  durationLabel: string | null;
  displayOrder: number;
  createdAt: string;
}

async function loadPublishedClinicMedia(
  db: DrizzleDb = getDb()
): Promise<PublishedClinicMediaItem[]> {
  const rows = await db
    .select()
    .from(clinicMediaItems)
    .where(eq(clinicMediaItems.isPublished, true))
    .orderBy(asc(clinicMediaItems.displayOrder), desc(clinicMediaItems.createdAt));

  return rows.map((row) => ({
    id: row.id,
    mediaType: row.mediaType,
    category: row.category,
    titleAz: row.titleAz,
    titleRu: row.titleRu || row.titleAz,
    titleEn: row.titleEn || row.titleAz,
    captionAz: row.captionAz,
    captionRu: row.captionRu || row.captionAz,
    captionEn: row.captionEn || row.captionAz,
    imageUrl: row.mediaAssetId
      ? `/api/media/gallery/${row.mediaAssetId}`
      : (row.localImagePath ?? null),
    videoUrl: row.videoUrl ?? null,
    durationLabel: row.durationLabel ?? null,
    displayOrder: row.displayOrder,
    createdAt: row.createdAt.toISOString(),
  }));
}

const cachedPublishedClinicMedia = cachePublicRead('clinic:media', CLINIC_MEDIA_CACHE_TAG, () =>
  loadPublishedClinicMedia()
);

export function getPublishedClinicMedia(opts?: {
  db?: DrizzleDb;
}): Promise<PublishedClinicMediaItem[]> {
  return hasOverrides(opts) ? loadPublishedClinicMedia(opts?.db) : cachedPublishedClinicMedia();
}
