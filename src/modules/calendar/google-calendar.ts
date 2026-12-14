import { createHash, createHmac, createSign, timingSafeEqual } from 'node:crypto';
import type { ConsultationType, TimeWindow } from '@/modules/scheduling/validation';
import { resolveBakuWindowRange } from './google-calendar-url';

export * from './google-calendar-url';

export interface GoogleCalendarConfig {
  calendarId: string;
  serviceAccountEmail: string;
  privateKey: string;
}

export interface GoogleCalendarSyncPayload {
  referenceCode: string;
  preferredDate: string;
  preferredTimeWindow: TimeWindow;
  consultationType: ConsultationType;
  locationName: string;
  city: string;
  specialtyTitle?: string | null;
  status?: string;
}

export interface GoogleCalendarSyncResult {
  ok: boolean;
  skipped: boolean;
  reason?: string;
  eventId?: string;
  error?: string;
}

export interface GoogleCalendarSyncDeps {
  env?: Record<string, string | undefined>;
  fetchFn?: typeof fetch;
  now?: Date;
}

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events';

let cachedAccessToken: { token: string; expiresAtMs: number; email: string } | null = null;

export function resetGoogleCalendarTokenCache(): void {
  cachedAccessToken = null;
}

export function resolveGoogleCalendarConfig(
  env: Record<string, string | undefined> = process.env
): GoogleCalendarConfig | null {
  const calendarId = (env.GOOGLE_CALENDAR_ID ?? '').trim();
  const serviceAccountEmail = (env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? '').trim();
  const rawPrivateKey = (env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY ?? '').trim();
  if (!calendarId || !serviceAccountEmail || !rawPrivateKey) {
    return null;
  }
  const privateKey = rawPrivateKey.replace(/\\n/g, '\n');
  return { calendarId, serviceAccountEmail, privateKey };
}

export function isGoogleCalendarConfigured(
  env: Record<string, string | undefined> = process.env
): boolean {
  return resolveGoogleCalendarConfig(env) !== null;
}

/**
 * Deterministic Google Calendar event ID compliant with RFC / Google Calendar base32hex rules ([a-v0-9], 5..1024 chars).
 */
export function buildDeterministicGoogleEventId(referenceCode: string): string {
  const digest = createHash('sha256')
    .update(`drparviz-gcal:${referenceCode.trim().toUpperCase()}`)
    .digest('hex');
  return `a0${digest.slice(0, 30)}`;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

/**
 * Creates a signed RS256 Service Account JWT using native Node crypto (zero external dependencies).
 */
export function createGoogleServiceAccountJwt(
  config: Pick<GoogleCalendarConfig, 'serviceAccountEmail' | 'privateKey'>,
  now: Date = new Date()
): string {
  const iat = Math.floor(now.getTime() / 1000);
  const exp = iat + 3600;

  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claimSet = base64UrlEncode(
    JSON.stringify({
      iss: config.serviceAccountEmail,
      scope: GOOGLE_CALENDAR_SCOPE,
      aud: GOOGLE_TOKEN_URL,
      iat,
      exp,
    })
  );

  const signingInput = `${header}.${claimSet}`;
  const signer = createSign('RSA-SHA256');
  signer.update(signingInput);
  signer.end();
  const signature = base64UrlEncode(signer.sign(config.privateKey));

  return `${signingInput}.${signature}`;
}

async function fetchGoogleAccessToken(
  config: GoogleCalendarConfig,
  fetchFn: typeof fetch,
  now: Date
): Promise<string> {
  if (
    cachedAccessToken &&
    cachedAccessToken.email === config.serviceAccountEmail &&
    cachedAccessToken.expiresAtMs > now.getTime() + 60_000
  ) {
    return cachedAccessToken.token;
  }

  const assertion = createGoogleServiceAccountJwt(config, now);
  const res = await fetchFn(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  });

  if (!res.ok) {
    throw new Error(`Google OAuth token exchange failed (${res.status})`);
  }

  const json = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) {
    throw new Error('Google OAuth response missing access_token');
  }

  const ttlSeconds = Number(json.expires_in) || 3600;
  cachedAccessToken = {
    token: json.access_token,
    email: config.serviceAccountEmail,
    expiresAtMs: now.getTime() + ttlSeconds * 1000,
  };
  return json.access_token;
}

/**
 * Fail-safe, non-blocking server-side Google Calendar sync.
 * Cleanly no-ops when GOOGLE_CALENDAR_* env vars are unset and never throws into appointment flows.
 * Strictly PII-minimal: syncs reference code, city/location, specialty, and status (no patient phone/clinical answers).
 */
export async function syncAppointmentToGoogleCalendar(
  action: 'create' | 'update' | 'cancel',
  payload: GoogleCalendarSyncPayload,
  deps: GoogleCalendarSyncDeps = {}
): Promise<GoogleCalendarSyncResult> {
  const config = resolveGoogleCalendarConfig(deps.env ?? process.env);
  if (!config) {
    return { ok: true, skipped: true, reason: 'not_configured' };
  }

  const fetchFn = deps.fetchFn ?? fetch;
  const now = deps.now ?? new Date();
  const eventId = buildDeterministicGoogleEventId(payload.referenceCode);
  const encodedCalId = encodeURIComponent(config.calendarId);
  const eventsBaseUrl = `https://www.googleapis.com/calendar/v3/calendars/${encodedCalId}/events`;

  try {
    const accessToken = await fetchGoogleAccessToken(config, fetchFn, now);
    const authHeaders = {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    };

    if (action === 'cancel') {
      const delRes = await fetchFn(`${eventsBaseUrl}/${eventId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (delRes.ok || delRes.status === 404 || delRes.status === 410) {
        return { ok: true, skipped: false, eventId };
      }
      return {
        ok: false,
        skipped: false,
        eventId,
        error: `Google Calendar delete failed (${delRes.status})`,
      };
    }

    const range = resolveBakuWindowRange(payload.preferredDate, payload.preferredTimeWindow);
    const isOnline = payload.consultationType === 'online';
    const locationText = isOnline
      ? 'Onlayn konsultasiya'
      : `${payload.city}, ${payload.locationName}`;
    const statusSuffix = payload.status ? ` [${payload.status}]` : '';
    const summary = payload.specialtyTitle
      ? `Qəbul ${payload.referenceCode} — ${payload.specialtyTitle}${statusSuffix}`
      : `Qəbul ${payload.referenceCode}${statusSuffix}`;

    const eventBody = {
      id: eventId,
      summary,
      location: locationText,
      description: [
        `İstinad kodu: ${payload.referenceCode}`,
        `Saat aralığı (Bakı): ${range.bakuLabel}`,
        `Məkan: ${locationText}`,
        payload.status ? `Status: ${payload.status}` : null,
      ]
        .filter(Boolean)
        .join('\n'),
      start: { dateTime: range.startUtcIso, timeZone: 'Asia/Baku' },
      end: { dateTime: range.endUtcIso, timeZone: 'Asia/Baku' },
    };

    if (action === 'create') {
      const createRes = await fetchFn(eventsBaseUrl, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(eventBody),
      });
      if (createRes.ok) {
        return { ok: true, skipped: false, eventId };
      }
      if (createRes.status === 409) {
        const patchRes = await fetchFn(`${eventsBaseUrl}/${eventId}`, {
          method: 'PATCH',
          headers: authHeaders,
          body: JSON.stringify(eventBody),
        });
        if (patchRes.ok) return { ok: true, skipped: false, eventId };
        return {
          ok: false,
          skipped: false,
          eventId,
          error: `Google Calendar upsert failed (${patchRes.status})`,
        };
      }
      return {
        ok: false,
        skipped: false,
        eventId,
        error: `Google Calendar create failed (${createRes.status})`,
      };
    }

    // action === 'update'
    const patchRes = await fetchFn(`${eventsBaseUrl}/${eventId}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify(eventBody),
    });
    if (patchRes.ok) {
      return { ok: true, skipped: false, eventId };
    }
    if (patchRes.status === 404) {
      const createRes = await fetchFn(eventsBaseUrl, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify(eventBody),
      });
      if (createRes.ok) return { ok: true, skipped: false, eventId };
      return {
        ok: false,
        skipped: false,
        eventId,
        error: `Google Calendar recreate failed (${createRes.status})`,
      };
    }
    return {
      ok: false,
      skipped: false,
      eventId,
      error: `Google Calendar update failed (${patchRes.status})`,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown Google Calendar sync error';
    console.error('Google Calendar sync warning (non-blocking):', message);
    return { ok: false, skipped: false, eventId, error: message };
  }
}

/** Generates a stable HMAC token allowing Dr. Parviz to subscribe to the live .ics calendar feed in Google Calendar. */
export function computeClinicianCalendarFeedToken(hmacSecret: string): string {
  return createHmac('sha256', hmacSecret)
    .update('drparviz:clinician-calendar-ics-feed:v1')
    .digest('hex')
    .slice(0, 40);
}

export function verifyClinicianCalendarFeedToken(candidate: string, hmacSecret: string): boolean {
  const expected = computeClinicianCalendarFeedToken(hmacSecret);
  const bufA = Buffer.from(candidate.trim(), 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.length !== bufB.length) {
    timingSafeEqual(bufB, bufB);
    return false;
  }
  return timingSafeEqual(bufA, bufB);
}

function escapeIcsValue(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

export interface ClinicianCalendarFeedEvent {
  referenceCode: string;
  status: string;
  consultationType: ConsultationType;
  preferredDate: string;
  preferredTimeWindow: TimeWindow;
  locationName: string;
  city: string;
  specialtyTitle: string | null;
}

/**
 * Generates a live RFC 5545 VCALENDAR subscription feed for Google Calendar / Apple Calendar.
 * Excludes sensitive clinical answers, private doctor notes, and patient phone numbers.
 */
export function buildClinicianCalendarFeedIcs(
  events: readonly ClinicianCalendarFeedEvent[],
  now: Date = new Date()
): string {
  const dtStamp = now
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}Z$/, 'Z');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Dr. Parviz Dadashov Clinic//Clinician Schedule Feed//AZ',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Dr. Pərviz Dadaşov — Qəbul Cədvəli',
    'X-WR-TIMEZONE:Asia/Baku',
  ];

  for (const item of events) {
    if (item.status === 'cancelled' || item.status === 'no_show') continue;
    const range = resolveBakuWindowRange(item.preferredDate, item.preferredTimeWindow);
    const isOnline = item.consultationType === 'online';
    const location = isOnline ? 'Onlayn konsultasiya' : `${item.city}, ${item.locationName}`;
    const summary = item.specialtyTitle
      ? `${item.referenceCode} — ${item.specialtyTitle}`
      : `${item.referenceCode} — Dermatoloji qəbul`;
    const description = [
      `İstinad kodu: ${item.referenceCode}`,
      `Status: ${item.status}`,
      `Saat aralığı (Bakı): ${range.bakuLabel}`,
      `Məkan: ${location}`,
    ].join('\n');

    lines.push(
      'BEGIN:VEVENT',
      `UID:${escapeIcsValue(item.referenceCode)}@drparviz.az`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART:${range.startUtcCompact}`,
      `DTEND:${range.endUtcCompact}`,
      `SUMMARY:${escapeIcsValue(summary)}`,
      `LOCATION:${escapeIcsValue(location)}`,
      `DESCRIPTION:${escapeIcsValue(description)}`,
      `STATUS:${item.status === 'confirmed' ? 'CONFIRMED' : 'TENTATIVE'}`,
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return `${lines.join('\r\n')}\r\n`;
}
