import { existsSync } from 'node:fs';
import path from 'node:path';

const assetCache = new Map<string, boolean>();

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
