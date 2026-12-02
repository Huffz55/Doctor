import { createHash, createHmac, randomBytes } from 'node:crypto';
import { getServerEnv } from '@/lib/env';

function resolveHmacSecret(secret?: string): string {
  const value = secret ?? getServerEnv().CLINIC_HMAC_SECRET;
  if (value.length < 32) {
    throw new Error('HMAC secret must be at least 32 characters');
  }
  return value;
}

/**
 * Normalizes Azerbaijan local numbers (e.g. "(077) 712 22 71", "0777122271", "994777122271")
 * and standard international numbers into canonical E.164 format (+<digits>).
 */
export function normalizeAzPhone(raw: string): string {
  const cleaned = raw.trim().replace(/[\s\-().]/g, '');
  if (!cleaned) {
    throw new Error('Invalid phone number: empty input');
  }

  let normalized = cleaned;
  if (normalized.startsWith('00')) {
    normalized = `+${normalized.slice(2)}`;
  }

  if (normalized.startsWith('+')) {
    const digits = normalized.slice(1);
    if (!/^\d{8,15}$/.test(digits)) {
      throw new Error('Invalid phone number format');
    }
    return `+${digits}`;
  }

  if (!/^\d+$/.test(normalized)) {
    throw new Error('Invalid phone number characters');
  }

  // Azerbaijan local 10-digit format: 0XX XXX XX XX -> +994 XX XXX XX XX
  if (normalized.length === 10 && normalized.startsWith('0')) {
    return `+994${normalized.slice(1)}`;
  }

  // Azerbaijan 12-digit format without leading plus: 994 XX XXX XX XX
  if (normalized.length === 12 && normalized.startsWith('994')) {
    return `+${normalized}`;
  }

  // Azerbaijan 9-digit local mobile/landline without leading 0
  if (normalized.length === 9 && /^[1-9]/.test(normalized)) {
    return `+994${normalized}`;
  }

  if (normalized.length >= 8 && normalized.length <= 15) {
    return `+${normalized}`;
  }

  throw new Error('Invalid phone number length');
}

export function computePhoneHmac(rawPhone: string, secret?: string): string {
  const normalized = normalizeAzPhone(rawPhone);
  return createHmac('sha256', resolveHmacSecret(secret))
    .update(`phone:${normalized}`, 'utf8')
    .digest('hex');
}

export function computeIpHmac(ip: string, secret?: string): string {
  const normalized = ip.trim().toLowerCase() || 'unknown';
  return createHmac('sha256', resolveHmacSecret(secret))
    .update(`ip:${normalized}`, 'utf8')
    .digest('hex');
}

export function hashTokenSha256(token: string): string {
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

export function generateSecureToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}
