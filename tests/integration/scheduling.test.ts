import { randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildFieldAad, decryptField } from '@/lib/crypto/aes-gcm';
import { computePhoneHmac, hashTokenSha256 } from '@/lib/crypto/blind-index';
import { getDb } from '@/lib/db/client';
import { appointmentRequests } from '@/lib/db/schema';
import { seedPilotClinic } from '@/lib/db/seed';
import type { NotificationAdapter } from '@/modules/notifications';
import {
  createAppointmentRequest,
  getSchedulingOptions,
  SchedulingError,
} from '@/modules/scheduling';
import { getSiteConfig } from '@/modules/site-config';
import { POST as postAppointment } from '@/app/api/appointments/route';

function nextIsoWeekday(targetIsoDay: number, from = new Date()): string {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  d.setUTCDate(d.getUTCDate() + 1);
  while (true) {
    const iso = d.getUTCDay() === 0 ? 7 : d.getUTCDay();
    if (iso === targetIsoDay) return d.toISOString().slice(0, 10);
    d.setUTCDate(d.getUTCDate() + 1);
  }
}

const createdRefCodes: string[] = [];

afterEach(async () => {
  const db = getDb();
  while (createdRefCodes.length > 0) {
    const ref = createdRefCodes.pop()!;
    await db.delete(appointmentRequests).where(eq(appointmentRequests.referenceCode, ref));
  }
});

describe('scheduling & notifications deep modules', () => {
  it('returns active locations, Baku weekday rules, upcoming regional visits, and omits online by default', async () => {
    const db = getDb();
    await seedPilotClinic(db);

    const options = await getSchedulingOptions('az', {
      db,
      config: getSiteConfig({ ENABLE_ONLINE_CONSULTATION: 'false' }),
    });

    expect(options.enabledConsultationTypes).toEqual(['in_clinic', 'regional']);
    expect(options.primaryLocation?.slug).toBe('baku-melhem');
    expect(options.regionalLocations.map((l) => l.slug).sort()).toEqual([
      'gence',
      'lenkeran',
      'salyan',
      'seki',
    ]);
    expect(options.upcomingRegionalVisits.length).toBeGreaterThanOrEqual(4);
  });

  it('creates an encrypted Baku weekday appointment request, hashes intakeLinkToken, and sends PII-minimal notification', async () => {
    const db = getDb();
    const options = await getSchedulingOptions('az', { db });
    const notifyNewAppointmentRequest = vi.fn<NotificationAdapter['notifyNewAppointmentRequest']>(
      async () => {}
    );
    const mockNotifier: NotificationAdapter = {
      notifyNewAppointmentRequest,
      notifyNewIntakeSubmission: vi.fn(async () => {}),
    };

    const monday = nextIsoWeekday(1);
    const result = await createAppointmentRequest(
      {
        patientName: 'Aysel Məmmədova',
        patientPhone: '(077) 555 11 22',
        consultationType: 'in_clinic',
        locationId: options.primaryLocation!.id,
        preferredDate: monday,
        preferredTimeWindow: 'morning',
        locale: 'az',
        turnstileToken: 'ok-token',
      },
      { clientIp: `198.51.100.${Math.floor(Math.random() * 200) + 1}` },
      {
        db,
        notifier: mockNotifier,
        verifyTurnstile: async () => ({ ok: true }),
      }
    );

    createdRefCodes.push(result.referenceCode);

    expect(result.referenceCode).toMatch(/^PRV-\d{6}$/);
    expect(result.intakeLinkToken.length).toBeGreaterThan(20);
    expect(result.summary.preferredDate).toBe(monday);

    const [row] = await db
      .select()
      .from(appointmentRequests)
      .where(eq(appointmentRequests.referenceCode, result.referenceCode));

    expect(row).toBeDefined();
    expect(row!.status).toBe('pending');
    // Must be AES-256-GCM ciphertext, never plaintext
    expect(row!.patientNameEnc).not.toContain('Aysel');
    expect(row!.patientPhoneEnc).not.toContain('555');
    expect(
      decryptField(
        row!.patientNameEnc,
        buildFieldAad('appointment_requests', row!.id, 'patient_name_enc')
      )
    ).toBe('Aysel Məmmədova');
    expect(
      decryptField(
        row!.patientPhoneEnc,
        buildFieldAad('appointment_requests', row!.id, 'patient_phone_enc')
      )
    ).toBe('+994775551122');
    expect(row!.patientPhoneHmac).toBe(computePhoneHmac('+994775551122'));
    expect(row!.intakeLinkTokenHash).toBe(hashTokenSha256(result.intakeLinkToken));

    // Retention ~180 days ahead
    const diffDays = Math.round(
      (row!.retentionExpiresAt.getTime() - row!.createdAt.getTime()) / (1000 * 60 * 60 * 24)
    );
    expect(diffDays).toBe(180);

    // Notification payload MUST NOT include PII
    expect(notifyNewAppointmentRequest).toHaveBeenCalledTimes(1);
    const notifPayload = JSON.stringify(notifyNewAppointmentRequest.mock.calls[0]?.[0]);
    expect(notifPayload).toContain(result.referenceCode);
    expect(notifPayload).not.toContain('Aysel');
    expect(notifPayload).not.toContain('555');
  });

  it('links dated regional visits cleanly and rejects mismatched regional weekdays', async () => {
    const db = getDb();
    const options = await getSchedulingOptions('az', { db });
    const firstVisit = options.upcomingRegionalVisits[0]!;
    const regionalLoc = options.regionalLocations.find((l) => l.id === firstVisit.locationId)!;

    const okResult = await createAppointmentRequest(
      {
        patientName: 'Kamran Əliyev',
        patientPhone: '0501234567',
        consultationType: 'regional',
        locationId: regionalLoc.id,
        regionalVisitDateId: firstVisit.id,
        preferredDate: firstVisit.visitDate,
        preferredTimeWindow: 'any',
        locale: 'az',
        turnstileToken: 'ok',
      },
      { clientIp: `198.51.101.${Math.floor(Math.random() * 200) + 1}` },
      { db, verifyTurnstile: async () => ({ ok: true }) }
    );
    createdRefCodes.push(okResult.referenceCode);

    const [row] = await db
      .select()
      .from(appointmentRequests)
      .where(eq(appointmentRequests.referenceCode, okResult.referenceCode));
    expect(row?.regionalVisitDateId).toBe(firstVisit.id);

    // Requesting a regional weekend-only city on a Wednesday must fail
    const wednesday = nextIsoWeekday(3);
    await expect(
      createAppointmentRequest(
        {
          patientName: 'Test User',
          patientPhone: '0501234567',
          consultationType: 'regional',
          locationId: regionalLoc.id,
          preferredDate: wednesday,
          preferredTimeWindow: 'morning',
          locale: 'az',
          turnstileToken: 'ok',
        },
        { clientIp: `198.51.102.${Math.floor(Math.random() * 200) + 1}` },
        { db, verifyTurnstile: async () => ({ ok: true }) }
      )
    ).rejects.toMatchObject({ code: 'INVALID_SCHEDULE_DATE' });
  });

  it('rejects online consultation when enableOnlineConsultation is false', async () => {
    const db = getDb();
    const options = await getSchedulingOptions('az', {
      db,
      config: getSiteConfig({ ENABLE_ONLINE_CONSULTATION: 'true' }),
    });
    const onlineLoc = options.onlineLocation!;

    await expect(
      createAppointmentRequest(
        {
          patientName: 'Test User',
          patientPhone: '0501234567',
          consultationType: 'online',
          locationId: onlineLoc.id,
          preferredDate: nextIsoWeekday(2),
          preferredTimeWindow: 'afternoon',
          locale: 'en',
          turnstileToken: 'ok',
        },
        { clientIp: `198.51.103.${Math.floor(Math.random() * 200) + 1}` },
        {
          db,
          config: getSiteConfig({ ENABLE_ONLINE_CONSULTATION: 'false' }),
          verifyTurnstile: async () => ({ ok: true }),
        }
      )
    ).rejects.toBeInstanceOf(SchedulingError);
  });

  it('hardens POST /api/appointments with origin check (403) and PostgreSQL rate limiting (429)', async () => {
    const evilReq = new Request('http://localhost:3000/api/appointments', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://evil.example',
        host: 'localhost:3000',
      },
      body: JSON.stringify({}),
    });
    const forbidden = await postAppointment(evilReq);
    expect(forbidden.status).toBe(403);

    // Exhaust rate limit (5 requests/window) from a unique test IP
    const testIp = `203.0.113.${Math.floor(Math.random() * 200) + 10}`;
    const db = getDb();
    const options = await getSchedulingOptions('az', { db });

    let lastStatus = 0;
    let retryAfter: string | null = null;
    for (let i = 0; i < 6; i++) {
      const req = new Request('http://localhost:3000/api/appointments', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          origin: 'http://localhost:3000',
          host: 'localhost:3000',
          'x-forwarded-for': testIp,
        },
        body: JSON.stringify({
          patientName: 'Rate Test',
          patientPhone: '+994771112233',
          consultationType: 'in_clinic',
          locationId: options.primaryLocation!.id,
          preferredDate: nextIsoWeekday(4),
          preferredTimeWindow: 'morning',
          locale: 'az',
          turnstileToken: '',
        }),
      });
      const res = await postAppointment(req);
      lastStatus = res.status;
      retryAfter = res.headers.get('Retry-After');
    }

    expect(lastStatus).toBe(429);
    expect(Number(retryAfter)).toBeGreaterThan(0);

    // Clean up test rate-limit rows
    await db.execute(sql`DELETE FROM rate_limit_buckets WHERE bucket_key LIKE 'appointments:%'`);
    expect(randomUUID()).toBeTruthy();
  });
});
