import { existsSync } from 'node:fs';
import path from 'node:path';

const assetCache = new Map<string, boolean>();

const CASE_MEDIA_API_REGEX =
  /^\/api\/media\/cases\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function resolveCaseAssetUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (CASE_MEDIA_API_REGEX.test(trimmed)) {
    return trimmed;
  }
  return resolveVerifiedPublicAsset(trimmed);
}

/**
 * Checks whether a local /media/... asset file exists under public/ so
 * drop-in clinic photography works with zero code changes while preventing
 * 404 image errors for unpopulated optional media slots.
 */
export function resolveVerifiedPublicAsset(publicPath: string | null | undefined): string | null {
  if (!publicPath) return null;
  const trimmed = publicPath.trim();
  if (!trimmed.startsWith('/')) return null;

  const cached = assetCache.get(trimmed);
  if (cached !== undefined) {
    return cached ? trimmed : null;
  }

  const normalizedRel = trimmed.replace(/^\/+/, '');
  const fullPath = path.join(process.cwd(), 'public', normalizedRel);
  const exists = existsSync(fullPath);
  assetCache.set(trimmed, exists);
  return exists ? trimmed : null;
}
