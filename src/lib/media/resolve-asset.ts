import { statSync } from 'node:fs';
import path from 'node:path';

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
 * Checks whether a local /media/... or /images/... asset file exists under public/
 * and appends a lightweight `?v=<mtime>` cache-buster so replacing a local photo
 * immediately busts browser caches without a full rebuild.
 */
export function resolveVerifiedPublicAsset(publicPath: string | null | undefined): string | null {
  if (!publicPath) return null;
  const trimmed = publicPath.trim();
  if (!trimmed.startsWith('/')) return null;

  const cleanPath = trimmed.split('?')[0] ?? trimmed;
  const normalizedRel = cleanPath.replace(/^\/+/, '');
  const fullPath = path.join(process.cwd(), 'public', normalizedRel);

  try {
    const stat = statSync(fullPath);
    if (!stat.isFile()) return null;
    const version = Math.floor(stat.mtimeMs);
    return `${cleanPath}?v=${version}`;
  } catch {
    return null;
  }
}
