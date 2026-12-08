import { revalidateTag, unstable_cache } from 'next/cache';

export const PUBLIC_READ_REVALIDATE_SECONDS = 300;
export const CMS_CACHE_TAG = 'clinical-cms';
export const SCHEDULING_CACHE_TAG = 'scheduling-options';
export const CLINIC_SETTINGS_CACHE_TAG = 'clinic-settings';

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
