import { describe, expect, it } from 'vitest';
import {
  buildClinicianSessionCookieOptions,
  CLINICIAN_SESSION_COOKIE,
  CLINICIAN_SESSION_TTL_SECONDS,
  createClinicianSessionToken,
  verifyClinicianPassword,
  verifyClinicianSessionToken,
} from '@/lib/auth/clinician-session';
import { formatHumanDate, getRegionalWeekdayLabel } from '@/lib/i18n/format-date';
import { slugifyAz } from '@/modules/clinician/slugify';

const TEST_SECRET = 'test-hmac-secret-at-least-32-chars-long-999';

describe('clinician-session auth', () => {
  it('verifies passwords in constant time and rejects empty or mismatched inputs', () => {
    expect(verifyClinicianPassword('ClinicDemo2026!', 'ClinicDemo2026!')).toBe(true);
    expect(verifyClinicianPassword('ClinicDemo2026', 'ClinicDemo2026!')).toBe(false);
    expect(verifyClinicianPassword('wrong-password', 'ClinicDemo2026!')).toBe(false);
    expect(verifyClinicianPassword('', 'ClinicDemo2026!')).toBe(false);
    expect(verifyClinicianPassword('ClinicDemo2026!', '')).toBe(false);
  });

  it('creates and verifies valid stateless HMAC-SHA256 session tokens', () => {
    const issuedNow = new Date('2026-12-06T10:00:00Z');
    const { token, session } = createClinicianSessionToken({
      hmacSecret: TEST_SECRET,
      now: issuedNow,
      sessionId: 'sess-123',
    });

    expect(token.startsWith('v1.')).toBe(true);
    expect(session.expiresAt - session.issuedAt).toBe(CLINICIAN_SESSION_TTL_SECONDS);

    const verified = verifyClinicianSessionToken(token, {
      hmacSecret: TEST_SECRET,
      now: new Date('2026-12-06T21:59:59Z'),
    });
    expect(verified).toEqual({
      role: 'clinician',
      issuedAt: session.issuedAt,
      expiresAt: session.expiresAt,
      sessionId: 'sess-123',
    });
  });

  it('rejects tampered payloads, tampered signatures, wrong secrets, and malformed tokens', () => {
    const now = new Date('2026-12-06T10:00:00Z');
    const { token } = createClinicianSessionToken({ hmacSecret: TEST_SECRET, now });
    const [ver, payload, sig] = token.split('.');

    // Tampered payload
    const fakePayload = Buffer.from(
      JSON.stringify({ role: 'clinician', iat: 1, exp: 9999999999, jti: 'hacked' })
    ).toString('base64url');
    expect(
      verifyClinicianSessionToken(`${ver}.${fakePayload}.${sig}`, { hmacSecret: TEST_SECRET, now })
    ).toBeNull();

    // Tampered signature
    const flippedSig = sig!.slice(0, -1) + (sig!.endsWith('A') ? 'B' : 'A');
    expect(
      verifyClinicianSessionToken(`${ver}.${payload}.${flippedSig}`, {
        hmacSecret: TEST_SECRET,
        now,
      })
    ).toBeNull();

    // Wrong secret
    expect(
      verifyClinicianSessionToken(token, {
        hmacSecret: 'other-secret-at-least-32-chars-long!!',
        now,
      })
    ).toBeNull();

    // Malformed / missing
    expect(verifyClinicianSessionToken(null, { hmacSecret: TEST_SECRET, now })).toBeNull();
    expect(verifyClinicianSessionToken('v1.onlytwo', { hmacSecret: TEST_SECRET, now })).toBeNull();
    expect(verifyClinicianSessionToken('v2.abc.def', { hmacSecret: TEST_SECRET, now })).toBeNull();
  });

  it('rejects expired session tokens after 12h TTL', () => {
    const issuedAt = new Date('2026-12-06T08:00:00Z');
    const { token } = createClinicianSessionToken({
      hmacSecret: TEST_SECRET,
      now: issuedAt,
    });

    const exactlyAtExpiry = new Date(issuedAt.getTime() + CLINICIAN_SESSION_TTL_SECONDS * 1000);
    expect(
      verifyClinicianSessionToken(token, { hmacSecret: TEST_SECRET, now: exactlyAtExpiry })
    ).toBeNull();
  });

  it('builds HttpOnly, SameSite=Lax cookie options with Secure on HTTPS production', () => {
    const prodHttps = buildClinicianSessionCookieOptions({
      nodeEnv: 'production',
      appUrl: 'https://dermatoloqparviz.az',
    });
    expect(prodHttps).toEqual({
      name: CLINICIAN_SESSION_COOKIE,
      httpOnly: true,
      sameSite: 'lax',
      path: '/',
      secure: true,
      maxAge: CLINICIAN_SESSION_TTL_SECONDS,
    });

    const cleared = buildClinicianSessionCookieOptions({
      nodeEnv: 'production',
      appUrl: 'https://dermatoloqparviz.az',
      clear: true,
    });
    expect(cleared.maxAge).toBe(0);
  });
});

describe('formatHumanDate & slugifyAz', () => {
  it('formats ISO dates into localized human-readable AZ/RU/EN strings without raw ISO output', () => {
    expect(formatHumanDate('2026-12-12', 'az')).toBe('12 Dekabr');
    expect(formatHumanDate('2026-12-12', 'az', { includeYear: true })).toBe('12 Dekabr 2026');
    expect(formatHumanDate('2026-12-12', 'ru')).toBe('12 декабря');
    expect(formatHumanDate('2026-12-12', 'en')).toBe('12 December');
    expect(getRegionalWeekdayLabel('saturday', 'az')).toBe('Şənbə');
    expect(getRegionalWeekdayLabel('sunday', 'az')).toBe('Bazar');
  });

  it('transliterates Azerbaijani characters cleanly into URL slugs', () => {
    expect(slugifyAz('Dermatoloqa ən çox müraciət olunan xəstəliklər')).toBe(
      'dermatoloqa-en-cox-muraciet-olunan-xestelikler'
    );
    expect(slugifyAz('Şəki və Gəncədə qış baxışı!')).toBe('seki-ve-gencede-qis-baxisi');
  });
});
