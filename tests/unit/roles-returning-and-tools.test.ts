import { randomBytes, randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';
import {
  authenticateClinicianPassword,
  CLINICIAN_SESSION_COOKIE,
  createClinicianSessionToken,
  requireDoctorApiAuth,
  verifyClinicianSessionToken,
} from '@/lib/auth/clinician-session';
import { getProcedureOverview } from '@/lib/clinical/procedure-overview';
import { calculateFitzpatrickResult, evaluateAbcdeChecklist } from '@/lib/clinical/self-check';
import { buildFieldAad, createKeyRing, decryptField, encryptField } from '@/lib/crypto/aes-gcm';
import { computePhoneHmac } from '@/lib/crypto/blind-index';
import { resetServerEnvCache } from '@/lib/env';

const TEST_HMAC_SECRET = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const TEST_AES_KEY = randomBytes(32).toString('base64');

describe('Doctor vs. Coordinator role authentication and API isolation', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    resetServerEnvCache();
  });

  it('authenticates doctor and coordinator passwords distinctly in constant time', () => {
    expect(
      authenticateClinicianPassword('DoctorSecret2026!', {
        doctorPassword: 'DoctorSecret2026!',
        coordinatorPassword: 'CoordSecret2026!',
      })
    ).toBe('doctor');

    expect(
      authenticateClinicianPassword('CoordSecret2026!', {
        doctorPassword: 'DoctorSecret2026!',
        coordinatorPassword: 'CoordSecret2026!',
      })
    ).toBe('coordinator');

    expect(
      authenticateClinicianPassword('WrongPassword', {
        doctorPassword: 'DoctorSecret2026!',
        coordinatorPassword: 'CoordSecret2026!',
      })
    ).toBeNull();
  });

  it('embeds role inside HMAC-signed session cookie and remains backward-compatible', () => {
    const doctorToken = createClinicianSessionToken({
      role: 'doctor',
      hmacSecret: TEST_HMAC_SECRET,
    });
    const coordToken = createClinicianSessionToken({
      role: 'coordinator',
      hmacSecret: TEST_HMAC_SECRET,
    });

    const verifiedDoctor = verifyClinicianSessionToken(doctorToken.token, {
      hmacSecret: TEST_HMAC_SECRET,
    });
    const verifiedCoord = verifyClinicianSessionToken(coordToken.token, {
      hmacSecret: TEST_HMAC_SECRET,
    });

    expect(verifiedDoctor?.role).toBe('doctor');
    expect(verifiedCoord?.role).toBe('coordinator');
  });

  it('requireDoctorApiAuth returns 403 for coordinator sessions and allows doctor sessions', async () => {
    process.env.DATABASE_URL = 'postgresql://clinic_app:pw@localhost:5439/clinic_parviz';
    process.env.CLINIC_ENCRYPTION_KEY = TEST_AES_KEY;
    process.env.CLINIC_HMAC_SECRET = TEST_HMAC_SECRET;
    process.env.APP_URL = 'http://localhost:3000';
    resetServerEnvCache();

    const { token: coordToken } = createClinicianSessionToken({
      role: 'coordinator',
      hmacSecret: TEST_HMAC_SECRET,
    });
    const coordReq = new Request('http://localhost:3000/api/clinician/settings', {
      method: 'GET',
      headers: {
        cookie: `${CLINICIAN_SESSION_COOKIE}=${encodeURIComponent(coordToken)}`,
      },
    });
    const coordResult = await requireDoctorApiAuth(coordReq);
    expect(coordResult.ok).toBe(false);
    if (!coordResult.ok) {
      expect(coordResult.response.status).toBe(403);
    }

    const { token: doctorToken } = createClinicianSessionToken({
      role: 'doctor',
      hmacSecret: TEST_HMAC_SECRET,
    });
    const doctorReq = new Request('http://localhost:3000/api/clinician/settings', {
      method: 'GET',
      headers: {
        cookie: `${CLINICIAN_SESSION_COOKIE}=${encodeURIComponent(doctorToken)}`,
      },
    });
    const doctorResult = await requireDoctorApiAuth(doctorReq);
    expect(doctorResult.ok).toBe(true);
    if (doctorResult.ok) {
      expect(doctorResult.session.role).toBe('doctor');
    }
  });
});

describe('Returning patient phoneHash matching & encrypted clinician notes', () => {
  it('produces identical keyed HMAC-SHA256 hex digest for equivalent phone formats', () => {
    const h1 = computePhoneHmac('077 712 22 71', TEST_HMAC_SECRET);
    const h2 = computePhoneHmac('+994777122271', TEST_HMAC_SECRET);
    const h3 = computePhoneHmac('994-77-712-22-71', TEST_HMAC_SECRET);
    const other = computePhoneHmac('+994501112233', TEST_HMAC_SECRET);

    expect(h1).toMatch(/^[a-f0-9]{64}$/);
    expect(h1).toBe(h2);
    expect(h2).toBe(h3);
    expect(h1).not.toBe(other);
  });

  it('encrypts and decrypts private clinician notes with row-bound AAD', () => {
    const keyRing = createKeyRing({
      activeKeyId: 'k1',
      activeKeyBase64: TEST_AES_KEY,
    });
    const appointmentId = randomUUID();
    const aad = buildFieldAad('appointment_requests', appointmentId, 'clinician_note_ciphertext');
    const note = 'Dermatoskopiya nəticəsi sabitdir. 6 aydan sonra nəzarət.';

    const ciphertext = encryptField(note, aad, keyRing);
    expect(ciphertext).not.toContain('Dermatoskopiya');
    expect(decryptField(ciphertext, aad, keyRing)).toBe(note);

    const wrongAad = buildFieldAad(
      'appointment_requests',
      randomUUID(),
      'clinician_note_ciphertext'
    );
    expect(() => decryptField(ciphertext, wrongAad, keyRing)).toThrow();
  });
});

describe('Deterministic clinical self-check tools & procedure overview metadata', () => {
  it('classifies Fitzpatrick phototypes I through VI deterministically', () => {
    expect(calculateFitzpatrickResult([0, 0, 0, 0, 0, 0])).toEqual({
      score: 0,
      phototype: 'I',
      spfRecommendation: 'SPF 50+',
      laserSensitivityLevel: 'standard',
    });
    expect(calculateFitzpatrickResult([1, 1, 1, 1, 1, 1]).phototype).toBe('II');
    expect(calculateFitzpatrickResult([2, 2, 2, 2, 2, 2]).phototype).toBe('III');
    expect(calculateFitzpatrickResult([3, 3, 2, 2, 3, 2]).phototype).toBe('IV');
    expect(calculateFitzpatrickResult([3, 3, 3, 3, 3, 3]).phototype).toBe('V');
    expect(calculateFitzpatrickResult([4, 4, 4, 4, 4, 4])).toEqual({
      score: 24,
      phototype: 'VI',
      spfRecommendation: 'SPF 30–50',
      laserSensitivityLevel: 'specialized',
    });

    expect(() => calculateFitzpatrickResult([0, 1, 2])).toThrow();
    expect(() => calculateFitzpatrickResult([0, 1, 2, 3, 4, 5])).toThrow();
  });

  it('evaluates ABCDE mole self-check criteria accurately', () => {
    expect(evaluateAbcdeChecklist({})).toEqual({
      checkedCount: 0,
      checkedKeys: [],
      needsDermatologyCheck: false,
    });

    expect(
      evaluateAbcdeChecklist({
        asymmetry: true,
        evolving: true,
        border: false,
      })
    ).toEqual({
      checkedCount: 2,
      checkedKeys: ['asymmetry', 'evolving'],
      needsDermatologyCheck: true,
    });
  });

  it('returns localized procedure overview pills for all 6 specialties', () => {
    const slugs = [
      'dermatologiya',
      'trixologiya',
      'venerologiya',
      'dermatocerrahiyye',
      'lazer-dermatologiyasi',
      'kosmetologiya',
    ];
    for (const slug of slugs) {
      for (const locale of ['az', 'ru', 'en'] as const) {
        const overview = getProcedureOverview(slug, locale);
        expect(overview.duration.length).toBeGreaterThan(2);
        expect(overview.anesthesia.length).toBeGreaterThan(2);
        expect(overview.sessions.length).toBeGreaterThan(2);
        expect(overview.recovery.length).toBeGreaterThan(2);
      }
    }
  });
});
