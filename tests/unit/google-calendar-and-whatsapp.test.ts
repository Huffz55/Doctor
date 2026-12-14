import { generateKeyPairSync } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  bakuDateTimeToUtcCompact,
  bakuDateTimeToUtcIso,
  buildClinicianCalendarFeedIcs,
  buildDeterministicGoogleEventId,
  buildGoogleCalendarTemplateUrl,
  computeClinicianCalendarFeedToken,
  createGoogleServiceAccountJwt,
  isGoogleCalendarConfigured,
  resetGoogleCalendarTokenCache,
  resolveBakuWindowRange,
  syncAppointmentToGoogleCalendar,
  verifyClinicianCalendarFeedToken,
} from '@/modules/calendar/google-calendar';
import {
  isWhatsAppCloudConfigured,
  WhatsAppCloudAdapter,
} from '@/modules/notifications/whatsapp-adapter';

afterEach(() => {
  resetGoogleCalendarTokenCache();
  vi.restoreAllMocks();
});

describe('Google Calendar URL Formatting (Asia/Baku -> UTC)', () => {
  it('converts Asia/Baku (UTC+4) local times to exact UTC compact and ISO stamps', () => {
    expect(bakuDateTimeToUtcCompact('2026-12-15', '09:00')).toBe('20261215T050000Z');
    expect(bakuDateTimeToUtcCompact('2026-12-15', '11:30')).toBe('20261215T073000Z');
    expect(bakuDateTimeToUtcIso('2026-12-15', '14:00')).toBe('2026-12-15T10:00:00Z');
    // Handles early-morning Baku times rolling back across UTC midnight
    expect(bakuDateTimeToUtcCompact('2026-12-15', '02:00')).toBe('20261214T220000Z');
  });

  it('resolves all four appointment time windows cleanly in UTC', () => {
    expect(resolveBakuWindowRange('2026-12-20', 'morning')).toMatchObject({
      startUtcCompact: '20261220T050000Z',
      endUtcCompact: '20261220T073000Z',
      startUtcIso: '2026-12-20T05:00:00Z',
      endUtcIso: '2026-12-20T07:30:00Z',
    });
    expect(resolveBakuWindowRange('2026-12-20', 'midday')).toMatchObject({
      startUtcCompact: '20261220T073000Z',
      endUtcCompact: '20261220T100000Z',
    });
    expect(resolveBakuWindowRange('2026-12-20', 'afternoon')).toMatchObject({
      startUtcCompact: '20261220T100000Z',
      endUtcCompact: '20261220T120000Z',
    });
    expect(resolveBakuWindowRange('2026-12-20', 'any')).toMatchObject({
      startUtcCompact: '20261220T050000Z',
      endUtcCompact: '20261220T120000Z',
    });
  });

  it('builds a valid Google Calendar template URL for patient & clinician views', () => {
    const urlStr = buildGoogleCalendarTemplateUrl({
      referenceCode: 'PRV-554433',
      preferredDate: '2026-12-18',
      preferredTimeWindow: 'morning',
      consultationType: 'in_clinic',
      locationName: 'Məlhəm Beynəlxalq Hospital',
      city: 'Bakı',
      locale: 'az',
    });

    const parsed = new URL(urlStr);
    expect(parsed.origin).toBe('https://calendar.google.com');
    expect(parsed.pathname).toBe('/calendar/render');
    expect(parsed.searchParams.get('action')).toBe('TEMPLATE');
    expect(parsed.searchParams.get('text')).toBe('Dr. Pərviz Dadaşov — Qəbul');
    expect(parsed.searchParams.get('dates')).toBe('20261218T050000Z/20261218T073000Z');
    expect(parsed.searchParams.get('location')).toContain('Məlhəm Beynəlxalq Hospital');
    expect(parsed.searchParams.get('details')).toContain('PRV-554433');
    expect(parsed.searchParams.get('ctz')).toBe('Asia/Baku');

    const enOnline = new URL(
      buildGoogleCalendarTemplateUrl({
        referenceCode: 'PRV-778899',
        preferredDate: '2026-12-19',
        preferredTimeWindow: 'afternoon',
        consultationType: 'online',
        locationName: 'Online',
        city: 'Baku',
        locale: 'en',
      })
    );
    expect(enOnline.searchParams.get('text')).toBe('Dr. Parviz Dadashov — Appointment');
    expect(enOnline.searchParams.get('location')).toBe('Online consultation');
    expect(enOnline.searchParams.get('dates')).toBe('20261219T100000Z/20261219T120000Z');
  });
});

describe('Fail-Safe Server-Side Google Calendar Sync Adapter', () => {
  it('no-ops cleanly without throwing when env vars are unset', async () => {
    expect(isGoogleCalendarConfigured({})).toBe(false);
    const result = await syncAppointmentToGoogleCalendar(
      'create',
      {
        referenceCode: 'PRV-100200',
        preferredDate: '2026-12-22',
        preferredTimeWindow: 'morning',
        consultationType: 'in_clinic',
        locationName: 'Məlhəm Beynəlxalq Hospital',
        city: 'Bakı',
      },
      { env: {} }
    );
    expect(result).toEqual({ ok: true, skipped: true, reason: 'not_configured' });
  });

  it('produces deterministic RFC base32hex-safe event IDs', () => {
    const idA = buildDeterministicGoogleEventId('PRV-123456');
    const idB = buildDeterministicGoogleEventId('prv-123456');
    expect(idA).toBe(idB);
    expect(idA).toMatch(/^[a-v0-9]{5,64}$/);
  });

  it('signs RS256 JWT and executes create/update/cancel via native fetch cleanly', async () => {
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });

    const testEnv = {
      GOOGLE_CALENDAR_ID: 'clinic@group.calendar.google.com',
      GOOGLE_SERVICE_ACCOUNT_EMAIL: 'sync@clinic-project.iam.gserviceaccount.com',
      GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: privateKey.replace(/\n/g, '\\n'),
    };

    expect(isGoogleCalendarConfigured(testEnv)).toBe(true);

    const jwt = createGoogleServiceAccountJwt({
      serviceAccountEmail: testEnv.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      privateKey,
    });
    expect(jwt.split('.')).toHaveLength(3);

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes('oauth2.googleapis.com/token')) {
        return new Response(
          JSON.stringify({ access_token: 'mock-access-token', expires_in: 3600 }),
          {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }
        );
      }
      if (init?.method === 'POST' && url.includes('/events')) {
        return new Response(JSON.stringify({ id: 'created' }), { status: 200 });
      }
      if (init?.method === 'PATCH') {
        return new Response(JSON.stringify({ id: 'updated' }), { status: 200 });
      }
      if (init?.method === 'DELETE') {
        return new Response(null, { status: 204 });
      }
      return new Response('unexpected', { status: 500 });
    }) as unknown as typeof fetch;

    const payload = {
      referenceCode: 'PRV-889900',
      preferredDate: '2026-12-23',
      preferredTimeWindow: 'midday' as const,
      consultationType: 'in_clinic' as const,
      locationName: 'Məlhəm Beynəlxalq Hospital',
      city: 'Bakı',
      status: 'confirmed',
    };

    const createRes = await syncAppointmentToGoogleCalendar('create', payload, {
      env: testEnv,
      fetchFn: fetchMock,
    });
    expect(createRes.ok).toBe(true);
    expect(createRes.skipped).toBe(false);

    const updateRes = await syncAppointmentToGoogleCalendar('update', payload, {
      env: testEnv,
      fetchFn: fetchMock,
    });
    expect(updateRes.ok).toBe(true);

    const cancelRes = await syncAppointmentToGoogleCalendar('cancel', payload, {
      env: testEnv,
      fetchFn: fetchMock,
    });
    expect(cancelRes.ok).toBe(true);
  });

  it('catches network errors without throwing so bookings never fail', async () => {
    const { privateKey } = generateKeyPairSync('rsa', {
      modulusLength: 2048,
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    const testEnv = {
      GOOGLE_CALENDAR_ID: 'clinic@group.calendar.google.com',
      GOOGLE_SERVICE_ACCOUNT_EMAIL: 'sync@clinic-project.iam.gserviceaccount.com',
      GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY: privateKey,
    };
    const failingFetch = vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    }) as unknown as typeof fetch;

    const res = await syncAppointmentToGoogleCalendar(
      'create',
      {
        referenceCode: 'PRV-991122',
        preferredDate: '2026-12-24',
        preferredTimeWindow: 'morning',
        consultationType: 'in_clinic',
        locationName: 'Məlhəm Beynəlxalq Hospital',
        city: 'Bakı',
      },
      { env: testEnv, fetchFn: failingFetch }
    );
    expect(res.ok).toBe(false);
    expect(res.skipped).toBe(false);
    expect(res.error).toContain('ECONNREFUSED');
  });

  it('verifies clinician .ics subscription token and builds valid RFC 5545 feed', () => {
    const secret = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
    const token = computeClinicianCalendarFeedToken(secret);
    expect(verifyClinicianCalendarFeedToken(token, secret)).toBe(true);
    expect(verifyClinicianCalendarFeedToken('wrong-token', secret)).toBe(false);

    const ics = buildClinicianCalendarFeedIcs([
      {
        referenceCode: 'PRV-111222',
        status: 'confirmed',
        consultationType: 'in_clinic',
        preferredDate: '2026-12-25',
        preferredTimeWindow: 'morning',
        locationName: 'Məlhəm Beynəlxalq Hospital',
        city: 'Bakı',
        specialtyTitle: 'Dermatologiya',
      },
      {
        referenceCode: 'PRV-333444',
        status: 'cancelled',
        consultationType: 'in_clinic',
        preferredDate: '2026-12-25',
        preferredTimeWindow: 'afternoon',
        locationName: 'Məlhəm Beynəlxalq Hospital',
        city: 'Bakı',
        specialtyTitle: null,
      },
    ]);

    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('UID:PRV-111222@drparviz.az');
    expect(ics).toContain('DTSTART:20261225T050000Z');
    expect(ics).toContain('DTEND:20261225T073000Z');
    expect(ics).not.toContain('PRV-333444');
    expect(ics).toContain('END:VCALENDAR');
  });
});

describe('Optional WhatsApp Cloud API Adapter Hook', () => {
  it('stays disabled and no-ops cleanly when credentials are unset', async () => {
    expect(isWhatsAppCloudConfigured({})).toBe(false);
    const adapter = new WhatsAppCloudAdapter({ env: {} });
    expect(adapter.isEnabled()).toBe(false);

    const res = await adapter.sendTemplateMessage({
      toPhoneDigits: '994501234567',
      templateName: 'appointment_confirmed',
      languageCode: 'az',
    });
    expect(res).toEqual({ ok: true, skipped: true, reason: 'not_configured' });
  });
});
