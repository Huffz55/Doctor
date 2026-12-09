import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  GET as getAftercareRoute,
  POST as postAftercareRoute,
} from '@/app/api/clinician/appointments/[id]/aftercare/route';
import {
  CLINICIAN_SESSION_COOKIE,
  createClinicianSessionToken,
} from '@/lib/auth/clinician-session';
import { AFTERCARE_TEMPLATES } from '@/lib/clinical/aftercare-templates';
import { buildFieldAad, encryptField } from '@/lib/crypto/aes-gcm';
import { generateSecureToken, hashTokenSha256 } from '@/lib/crypto/blind-index';
import type { DrizzleDb } from '@/lib/db/client';
import {
  doesBlockedScopeApplyToConsultation,
  expandIsoDateRange,
  findBlockingEntryForDate,
  getBlockedDateMessage,
  type BlockedDateItem,
} from '@/lib/scheduling/clinic-dates';
import {
  AftercareError,
  createAppointmentAftercareSheet,
  getPublicAftercareSheetByCode,
} from '@/modules/aftercare';
import {
  ReviewInviteError,
  submitVerifiedPatientReview,
  validateReviewInviteCode,
} from '@/modules/reviews/invites';

const TEST_KEY_RING = {
  activeKeyId: 'k1',
  keys: new Map([['k1', Buffer.alloc(32, 0x33)]]),
};

const ALLOW_RATE_LIMIT = async () => ({
  allowed: true,
  remaining: 10,
  retryAfterSeconds: 0,
});

function createMockDbForReviewInvites(initialInvite: {
  id: string;
  appointmentId: string;
  tokenHash: string;
  specialtyLabel: string | null;
  expiresAt: Date;
  usedAt: Date | null;
}) {
  let inviteState = { ...initialInvite };
  const insertedReviews: Array<Record<string, unknown>> = [];

  const mockDb = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => {
            return [inviteState];
          },
        }),
      }),
    }),
    update: () => ({
      set: (values: { usedAt?: Date }) => ({
        where: () => ({
          returning: async () => {
            const now = values.usedAt ?? new Date();
            if (inviteState.usedAt !== null || inviteState.expiresAt.getTime() <= now.getTime()) {
              return [];
            }
            inviteState = { ...inviteState, usedAt: now };
            return [{ id: inviteState.id, appointmentId: inviteState.appointmentId }];
          },
        }),
      }),
    }),
    insert: () => ({
      values: (row: Record<string, unknown>) => {
        insertedReviews.push(row);
        return {
          returning: async () => [{ id: randomUUID() }],
        };
      },
    }),
  };

  return { mockDb: mockDb as unknown as DrizzleDb, insertedReviews, getState: () => inviteState };
}

describe('Post-visit verified review invite token hashing, expiry, and single-use enforcement', () => {
  it('validates active invite via SHA-256 hash and returns only clinic + specialty (zero PII)', async () => {
    const rawToken = generateSecureToken(32);
    const tokenHash = hashTokenSha256(rawToken);
    const now = new Date('2026-06-10T10:00:00Z');
    const expiresAt = new Date('2026-06-24T10:00:00Z');

    const { mockDb } = createMockDbForReviewInvites({
      id: randomUUID(),
      appointmentId: randomUUID(),
      tokenHash,
      specialtyLabel: 'Klinik dermatologiya',
      expiresAt,
      usedAt: null,
    });

    // Override select to also serve clinic_settings fallback gracefully
    const baseSelect = mockDb.select.bind(mockDb);
    let callCount = 0;
    (mockDb as unknown as { select: unknown }).select = () => {
      callCount += 1;
      if (callCount === 1) return baseSelect();
      return {
        from: () => ({
          where: () => ({
            limit: async () => [],
          }),
        }),
      };
    };

    const result = await validateReviewInviteCode(rawToken, '127.0.0.1', 'az', {
      db: mockDb,
      now,
      rateLimiter: ALLOW_RATE_LIMIT,
    });

    expect(result.specialtyLabel).toBe('Klinik dermatologiya');
    expect(result.clinicName).toBeTruthy();
    expect(Object.keys(result).sort()).toEqual(['clinicName', 'specialtyLabel']);
  });

  it('rejects expired review invite tokens', async () => {
    const rawToken = generateSecureToken(32);
    const now = new Date('2026-06-25T10:00:00Z');
    const expiredAt = new Date('2026-06-20T10:00:00Z');

    const { mockDb } = createMockDbForReviewInvites({
      id: randomUUID(),
      appointmentId: randomUUID(),
      tokenHash: hashTokenSha256(rawToken),
      specialtyLabel: 'Dermatologiya',
      expiresAt: expiredAt,
      usedAt: null,
    });

    await expect(
      validateReviewInviteCode(rawToken, '127.0.0.1', 'az', {
        db: mockDb,
        now,
        rateLimiter: ALLOW_RATE_LIMIT,
      })
    ).rejects.toMatchObject({
      code: 'INVALID_OR_EXPIRED',
      statusCode: 410,
    });
  });

  it('consumes invite atomically on first submit, inserts unpublished verified review, and rejects reuse', async () => {
    const rawToken = generateSecureToken(32);
    const now = new Date('2026-06-10T10:00:00Z');
    const expiresAt = new Date('2026-06-24T10:00:00Z');

    const { mockDb, insertedReviews } = createMockDbForReviewInvites({
      id: randomUUID(),
      appointmentId: randomUUID(),
      tokenHash: hashTokenSha256(rawToken),
      specialtyLabel: 'Trixologiya',
      expiresAt,
      usedAt: null,
    });

    const first = await submitVerifiedPatientReview(
      {
        code: rawToken,
        rating: 5,
        authorDisplayName: 'Leyla Ə.',
        quote: 'Çox diqqətli müayinə və aydın izahat üçün təşəkkür edirəm.',
        locale: 'az',
      },
      '127.0.0.1',
      { db: mockDb, now, rateLimiter: ALLOW_RATE_LIMIT }
    );

    expect(first.isPublished).toBe(false);
    expect(first.isVerifiedVisit).toBe(true);
    expect(insertedReviews).toHaveLength(1);
    expect(insertedReviews[0]).toMatchObject({
      authorDisplayName: 'Leyla Ə.',
      rating: 5,
      source: 'patient_invite',
      isPublished: false,
      isVerifiedVisit: true,
    });

    // Second submission with the same token must be rejected as ALREADY_USED (409)
    await expect(
      submitVerifiedPatientReview(
        {
          code: rawToken,
          rating: 4,
          authorDisplayName: 'Leyla Ə.',
          quote: 'Təkrar göndərilən rəy qəbul edilməməlidir.',
          locale: 'az',
        },
        '127.0.0.1',
        { db: mockDb, now, rateLimiter: ALLOW_RATE_LIMIT }
      )
    ).rejects.toThrow(ReviewInviteError);

    await expect(
      validateReviewInviteCode(rawToken, '127.0.0.1', 'az', {
        db: mockDb,
        now,
        rateLimiter: ALLOW_RATE_LIMIT,
      })
    ).rejects.toMatchObject({
      code: 'ALREADY_USED',
      statusCode: 410,
    });
  });
});

describe('Aftercare sheets RBAC, templates, and encrypted PII-free public share', () => {
  it('provides 5 Azerbaijani aftercare templates without DB imports', () => {
    expect(AFTERCARE_TEMPLATES).toHaveLength(5);
    for (const tpl of AFTERCARE_TEMPLATES) {
      expect(tpl.key.length).toBeGreaterThan(2);
      expect(tpl.title.length).toBeGreaterThan(5);
      expect(tpl.instructions.length).toBeGreaterThan(20);
    }
  });

  it('blocks coordinator role with 403 Forbidden on GET and POST aftercare routes', async () => {
    const { token: coordToken } = createClinicianSessionToken({ role: 'coordinator' });
    const apptId = randomUUID();

    const getReq = new Request(
      `http://localhost:3000/api/clinician/appointments/${apptId}/aftercare`,
      {
        method: 'GET',
        headers: { cookie: `${CLINICIAN_SESSION_COOKIE}=${coordToken}` },
      }
    );
    const getRes = await getAftercareRoute(getReq, {
      params: Promise.resolve({ id: apptId }),
    });
    expect(getRes.status).toBe(403);

    const postReq = new Request(
      `http://localhost:3000/api/clinician/appointments/${apptId}/aftercare`,
      {
        method: 'POST',
        headers: {
          cookie: `${CLINICIAN_SESSION_COOKIE}=${coordToken}`,
          origin: 'http://localhost:3000',
          'content-type': 'application/json',
        },
        body: JSON.stringify({
          templateKey: 'laser_post_care',
          title: 'Lazer proseduru sonrası qulluq',
          instructions: 'İlk 48 saat ərzində isti sudan uzaq durun.',
        }),
      }
    );
    const postRes = await postAftercareRoute(postReq, {
      params: Promise.resolve({ id: apptId }),
    });
    expect(postRes.status).toBe(403);
  });

  it('encrypts aftercare instructions with AES-256-GCM and exposes zero patient PII on public /care', async () => {
    const apptId = randomUUID();
    const secretPatientName = 'Məxfi Pasiyent Adı';
    const secretPatientPhone = '+994509998877';
    const now = new Date('2026-06-10T10:00:00Z');

    const apptRow = {
      id: apptId,
      patientNameEnc: encryptField(
        secretPatientName,
        buildFieldAad('appointment_requests', apptId, 'patient_name_enc'),
        TEST_KEY_RING
      ),
      patientPhoneEnc: encryptField(
        secretPatientPhone,
        buildFieldAad('appointment_requests', apptId, 'patient_phone_enc'),
        TEST_KEY_RING
      ),
    };

    let savedSheetRow: Record<string, unknown> | null = null;

    const createMockDb = {
      select: () => ({
        from: () => ({
          where: () => ({
            limit: async () => [apptRow],
          }),
        }),
      }),
      insert: () => ({
        values: async (row: Record<string, unknown>) => {
          savedSheetRow = row;
        },
      }),
    } as unknown as DrizzleDb;

    const created = await createAppointmentAftercareSheet(
      apptId,
      {
        templateKey: 'laser_post_care',
        title: 'Lazer proseduru sonrası qulluq',
        instructions:
          'Hər səhər SPF 50 günəşdən qoruyucu çəkin.\nİlk 48 saat isti sudan uzaq durun.',
        warningSigns: 'Güclü şişkinlik olarsa əlaqə saxlayın.',
        nextStepNote: '14 gün sonra nəzarət müayinəsi.',
      },
      {
        db: createMockDb,
        now,
        origin: 'https://drparviz.az',
        keyRing: TEST_KEY_RING,
      }
    );

    expect(savedSheetRow).not.toBeNull();
    const ciphertext = String(savedSheetRow!['instructionsCiphertext']);
    expect(ciphertext).toMatch(/^v1:/);
    expect(ciphertext).not.toContain('SPF 50');

    const rawCode = new URL(created.publicUrl).searchParams.get('code');
    expect(rawCode).toBeTruthy();

    let publicSelectCall = 0;
    const publicMockDb = {
      select: () => ({
        from: () => {
          publicSelectCall += 1;
          if (publicSelectCall === 1) {
            return {
              innerJoin: () => ({
                leftJoin: () => ({
                  where: () => ({
                    limit: async () => [
                      {
                        sheet: savedSheetRow,
                        specialty: null,
                      },
                    ],
                  }),
                }),
              }),
            };
          }
          return {
            where: () => ({
              limit: async () => [],
            }),
          };
        },
      }),
    } as unknown as DrizzleDb;

    const publicDto = await getPublicAftercareSheetByCode(rawCode, '127.0.0.1', 'az', {
      db: publicMockDb,
      now,
      keyRing: TEST_KEY_RING,
      rateLimiter: ALLOW_RATE_LIMIT,
    });

    expect(publicDto.title).toBe('Lazer proseduru sonrası qulluq');
    expect(publicDto.instructions).toHaveLength(2);
    expect(publicDto.patientName).toBeUndefined();
    const serialized = JSON.stringify(publicDto);
    expect(serialized).not.toContain(secretPatientName);
    expect(serialized).not.toContain(secretPatientPhone);

    // Expired sheet is rejected
    const afterExpiry = new Date(now.getTime() + 31 * 24 * 60 * 60 * 1000);
    publicSelectCall = 0;
    await expect(
      getPublicAftercareSheetByCode(rawCode, '127.0.0.1', 'az', {
        db: publicMockDb,
        now: afterExpiry,
        keyRing: TEST_KEY_RING,
        rateLimiter: ALLOW_RATE_LIMIT,
      })
    ).rejects.toThrow(AftercareError);
  });
});

describe('Blocked dates scope enforcement and range expansion', () => {
  it('enforces all vs baku vs regional scopes accurately', () => {
    expect(doesBlockedScopeApplyToConsultation('all', 'in_clinic')).toBe(true);
    expect(doesBlockedScopeApplyToConsultation('all', 'regional')).toBe(true);
    expect(doesBlockedScopeApplyToConsultation('all', 'online')).toBe(true);

    expect(doesBlockedScopeApplyToConsultation('baku', 'in_clinic')).toBe(true);
    expect(doesBlockedScopeApplyToConsultation('baku', 'regional')).toBe(false);
    expect(doesBlockedScopeApplyToConsultation('baku', 'online')).toBe(false);

    expect(doesBlockedScopeApplyToConsultation('regional', 'regional')).toBe(true);
    expect(doesBlockedScopeApplyToConsultation('regional', 'in_clinic')).toBe(false);
    expect(doesBlockedScopeApplyToConsultation('regional', 'online')).toBe(false);
  });

  it('finds matching blocked date entries and returns localized messages', () => {
    const blocked: BlockedDateItem[] = [
      { id: '1', date: '2026-07-15', scope: 'baku', reason: 'Beynəlxalq konqres' },
      { id: '2', date: '2026-07-18', scope: 'regional', reason: 'Region səfəri təxirə salınıb' },
      { id: '3', date: '2026-07-20', scope: 'all', reason: 'Məzuniyyət' },
    ];

    expect(findBlockingEntryForDate(blocked, '2026-07-15', 'in_clinic')?.id).toBe('1');
    expect(findBlockingEntryForDate(blocked, '2026-07-15', 'regional')).toBeNull();
    expect(findBlockingEntryForDate(blocked, '2026-07-18', 'regional')?.id).toBe('2');
    expect(findBlockingEntryForDate(blocked, '2026-07-18', 'in_clinic')).toBeNull();
    expect(findBlockingEntryForDate(blocked, '2026-07-20', 'online')?.id).toBe('3');

    expect(getBlockedDateMessage('az')).toBe(
      'Seçilən tarixdə qəbul aparılmır, zəhmət olmasa başqa tarix seçin'
    );
    expect(getBlockedDateMessage('ru')).toContain('не ведётся');
    expect(getBlockedDateMessage('en')).toContain('not available');
  });

  it('expands single dates and ranges up to 30 days and rejects invalid or oversized ranges', () => {
    expect(expandIsoDateRange('2026-08-01')).toEqual(['2026-08-01']);
    expect(expandIsoDateRange('2026-08-01', '2026-08-03')).toEqual([
      '2026-08-01',
      '2026-08-02',
      '2026-08-03',
    ]);
    expect(() => expandIsoDateRange('2026-08-10', '2026-08-05')).toThrow();
    expect(() => expandIsoDateRange('2026-08-01', '2026-09-05', 30)).toThrow();
  });
});
