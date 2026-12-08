import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { buildFieldAad, createKeyRing, decryptField, encryptField } from '@/lib/crypto/aes-gcm';
import {
  AppointmentStatusError,
  buildAppointmentIcs,
  extractLast4Digits,
  lookupAppointmentStatus,
  verifyPhoneLast4,
} from '@/modules/scheduling/status';
import { createWaitlistEntry, normalizeWaitlistCity } from '@/modules/waitlist';
import { GET as getClinicianWaitlist } from '@/app/api/clinician/waitlist/route';
import {
  DELETE as deleteClinicianWaitlist,
  PATCH as patchClinicianWaitlist,
} from '@/app/api/clinician/waitlist/[id]/route';

function makeTestKeyRing() {
  return createKeyRing({
    activeKeyId: 'test-v1',
    activeKeyBase64: randomBytes(32).toString('base64'),
  });
}

describe('Appointment calendar (.ics) builder', () => {
  it('generates RFC 5545 compliant VCALENDAR with Baku-to-UTC times and escaped fields', () => {
    const ics = buildAppointmentIcs({
      referenceCode: 'PRV-654321',
      consultationType: 'in_clinic',
      locationName: 'Məlhəm Beynəlxalq Hospital',
      city: 'Bakı',
      addressLine: 'Mikayıl Əliyev küç., 25',
      clinicPhone: '+994 77 712 22 71',
      preferredDate: '2026-12-18',
      preferredTimeWindow: 'morning',
      specialtyTitle: 'Dermatologiya',
      now: new Date('2026-12-08T10:00:00.000Z'),
    });

    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('UID:PRV-654321@drparviz.az\r\n');
    expect(ics).toContain('DTSTART:20261218T050000Z\r\n');
    expect(ics).toContain('DTEND:20261218T073000Z\r\n');
    expect(ics).toContain('SUMMARY:Dr. Pərviz Dadaşov — Dermatologiya\r\n');
    // Commas in LOCATION must be escaped per RFC 5545
    expect(ics).toContain(
      'LOCATION:Məlhəm Beynəlxalq Hospital\\, Mikayıl Əliyev küç.\\, 25\\, Bakı'
    );
    expect(ics).toContain('Müraciət kodu: PRV-654321');
  });

  it('formats online consultation events without physical clinic address', () => {
    const ics = buildAppointmentIcs({
      referenceCode: 'PRV-777888',
      consultationType: 'online',
      locationName: 'Onlayn konsultasiya',
      city: 'Onlayn',
      addressLine: '',
      clinicPhone: '+994 77 712 22 71',
      preferredDate: '2026-12-20',
      preferredTimeWindow: 'afternoon',
      now: new Date('2026-12-08T10:00:00.000Z'),
    });

    expect(ics).toContain('SUMMARY:Dr. Pərviz Dadaşov — Onlayn konsultasiya\r\n');
    expect(ics).toContain('LOCATION:Onlayn konsultasiya\r\n');
    expect(ics).toContain('DTSTART:20261220T100000Z\r\n');
    expect(ics).toContain('DTEND:20261220T120000Z\r\n');
  });
});

describe('Phone last-4-digit verification and constant-time rejection', () => {
  it('extracts and matches last 4 digits across phone formats', () => {
    expect(extractLast4Digits('+994 77 712 22 71')).toBe('2271');
    expect(extractLast4Digits('0777122271')).toBe('2271');
    expect(verifyPhoneLast4('+994777122271', '2271')).toBe(true);
    expect(verifyPhoneLast4('+994777122271', '2272')).toBe(false);
    expect(verifyPhoneLast4('+994777122271', '271')).toBe(false);
    expect(verifyPhoneLast4('123', '0123')).toBe(false);
  });

  it('returns identical generic NOT_FOUND error for missing referenceCode and wrong last 4 digits', async () => {
    const keyRing = makeTestKeyRing();
    const recordId = '11111111-1111-4111-8111-111111111111';
    const phoneEnc = encryptField(
      '+994501234567',
      buildFieldAad('appointment_requests', recordId, 'patient_phone_enc'),
      keyRing
    );

    const makeMockDb = (rows: unknown[]) =>
      ({
        select: () => ({
          from: () => ({
            innerJoin: () => ({
              leftJoin: () => ({
                where: () => ({
                  limit: async () => rows,
                }),
              }),
            }),
          }),
        }),
      }) as never;

    const allowRate = async () => ({ allowed: true, remaining: 10, retryAfterSeconds: 0 });

    let missingErr: AppointmentStatusError | null = null;
    try {
      await lookupAppointmentStatus(
        { referenceCode: 'PRV-000000', phoneLast4: '4567', locale: 'az' },
        '127.0.0.1',
        { db: makeMockDb([]), keyRing, rateLimiter: allowRate }
      );
    } catch (err) {
      missingErr = err as AppointmentStatusError;
    }

    let wrongDigitsErr: AppointmentStatusError | null = null;
    try {
      await lookupAppointmentStatus(
        { referenceCode: 'PRV-111111', phoneLast4: '9999', locale: 'az' },
        '127.0.0.1',
        {
          db: makeMockDb([
            {
              appointment: {
                id: recordId,
                referenceCode: 'PRV-111111',
                status: 'pending',
                consultationType: 'in_clinic',
                preferredDate: '2026-12-22',
                preferredTimeWindow: 'morning',
                patientPhoneEnc: phoneEnc,
                patientRequestType: null,
                patientRequestedDate: null,
              },
              location: {
                name: { az: 'Məlhəm' },
                city: { az: 'Bakı' },
                addressLine: { az: 'Bakı' },
                mapDirectionsUrl: null,
                phone: '+994777122271',
              },
              specialty: null,
            },
          ]),
          keyRing,
          rateLimiter: allowRate,
        }
      );
    } catch (err) {
      wrongDigitsErr = err as AppointmentStatusError;
    }

    expect(missingErr).toBeInstanceOf(AppointmentStatusError);
    expect(wrongDigitsErr).toBeInstanceOf(AppointmentStatusError);
    expect(missingErr?.code).toBe('NOT_FOUND');
    expect(wrongDigitsErr?.code).toBe('NOT_FOUND');
    expect(missingErr?.statusCode).toBe(404);
    expect(wrongDigitsErr?.statusCode).toBe(404);
    expect(missingErr?.message).toBe(wrongDigitsErr?.message);
  });
});

describe('Regional waitlist encryption and clinician 401 guard', () => {
  it('normalizes city names and encrypts patient name and phone with row-bound AAD', async () => {
    expect(normalizeWaitlistCity('Lənkəran')).toBe('lenkeran');
    expect(normalizeWaitlistCity('Şəki')).toBe('seki');
    expect(normalizeWaitlistCity('Gəncə')).toBe('gence');
    expect(normalizeWaitlistCity('Salyan')).toBe('salyan');
    expect(normalizeWaitlistCity('UnknownCity')).toBeNull();

    const keyRing = makeTestKeyRing();
    const insertedRows: Array<Record<string, unknown>> = [];
    const mockDb = {
      insert: () => ({
        values: vi.fn(async (row: Record<string, unknown>) => {
          insertedRows.push(row);
        }),
      }),
    } as never;

    const created = await createWaitlistEntry(
      {
        city: 'Lənkəran',
        fullName: 'Nigar Həsənova',
        phone: '050 555 44 33',
        specialtySlug: 'dermatologiya',
        turnstileToken: 'ok-token',
      },
      '127.0.0.1',
      {
        db: mockDb,
        keyRing,
        verifyTurnstile: async () => ({ ok: true }),
        rateLimiter: async () => ({ allowed: true, remaining: 4, retryAfterSeconds: 0 }),
      }
    );

    expect(created.city).toBe('lenkeran');
    expect(created.status).toBe('waiting');
    expect(insertedRows).toHaveLength(1);

    const stored = insertedRows[0]!;
    const id = String(stored.id);
    const fullNameCiphertext = String(stored.fullNameCiphertext);
    const phoneCiphertext = String(stored.phoneCiphertext);

    // Plaintext must never appear in stored ciphertext
    expect(fullNameCiphertext).not.toContain('Nigar');
    expect(phoneCiphertext).not.toContain('5554433');

    // Decrypts cleanly with row-bound AAD
    expect(
      decryptField(
        fullNameCiphertext,
        buildFieldAad('regional_waitlist', id, 'full_name_ciphertext'),
        keyRing
      )
    ).toBe('Nigar Həsənova');
    expect(
      decryptField(
        phoneCiphertext,
        buildFieldAad('regional_waitlist', id, 'phone_ciphertext'),
        keyRing
      )
    ).toBe('+994505554433');
  });

  it('rejects unauthenticated requests to clinician waitlist routes with 401', async () => {
    const getRes = await getClinicianWaitlist(
      new Request('http://localhost:3000/api/clinician/waitlist', { method: 'GET' })
    );
    expect(getRes.status).toBe(401);

    const patchRes = await patchClinicianWaitlist(
      new Request(
        'http://localhost:3000/api/clinician/waitlist/11111111-1111-4111-8111-111111111111',
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json', Origin: 'http://localhost:3000' },
          body: JSON.stringify({ status: 'notified' }),
        }
      ),
      { params: Promise.resolve({ id: '11111111-1111-4111-8111-111111111111' }) }
    );
    expect(patchRes.status).toBe(401);

    const deleteRes = await deleteClinicianWaitlist(
      new Request(
        'http://localhost:3000/api/clinician/waitlist/11111111-1111-4111-8111-111111111111',
        {
          method: 'DELETE',
          headers: { Origin: 'http://localhost:3000' },
        }
      ),
      { params: Promise.resolve({ id: '11111111-1111-4111-8111-111111111111' }) }
    );
    expect(deleteRes.status).toBe(401);
  });
});
