import { getServerEnv } from '@/lib/env';

function extractOriginFromHeader(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Verifies that mutating POST requests originate from the configured APP_URL
 * or match the request Host header on same-origin deployments.
 */
export function verifyRequestOrigin(request: Request, appUrl?: string): boolean {
  const configuredAppUrl = appUrl ?? getServerEnv().APP_URL;
  const allowedOrigins = new Set<string>();

  const configuredOrigin = extractOriginFromHeader(configuredAppUrl);
  if (configuredOrigin) {
    allowedOrigins.add(configuredOrigin);
  }

  const hostHeader = request.headers.get('host');
  if (hostHeader) {
    const proto =
      request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim() ||
      (configuredOrigin?.startsWith('https://') ? 'https' : 'http');
    const hostOrigin = extractOriginFromHeader(`${proto}://${hostHeader}`);
    if (hostOrigin) {
      allowedOrigins.add(hostOrigin);
    }
  }

  const originHeader = extractOriginFromHeader(request.headers.get('origin'));
  if (originHeader) {
    return allowedOrigins.has(originHeader);
  }

  const refererOrigin = extractOriginFromHeader(request.headers.get('referer'));
  if (refererOrigin) {
    return allowedOrigins.has(refererOrigin);
  }

  return false;
}

export function extractClientIp(request: Request): string {
  const cfConnectingIp = request.headers.get('cf-connecting-ip')?.trim();
  if (cfConnectingIp) return cfConnectingIp;

  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) return forwarded;

  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;

  return '127.0.0.1';
}
