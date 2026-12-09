import { describe, expect, it, vi } from 'vitest';
import {
  CLINICIAN_SESSION_COOKIE,
  createClinicianSessionToken,
} from '@/lib/auth/clinician-session';
import { generateLocalQrSvg } from '@/lib/clinic/qr';
import { buildClinicVCard } from '@/lib/clinic/vcard';
import { buildCalendarMonthGrid } from '@/lib/scheduling/clinic-dates';
import { PILOT_CLINIC_CONFIG } from '@/modules/site-config/clinic.config';

// Mock DB-backed modules for pure unit testing of route handlers
vi.mock('@/modules/clinician/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/clinician/analytics')>();
  return {
    ...actual,
    getClinicianAnalytics: vi.fn(async (range) => ({
      range,
      generatedAt: '2026-12-09T10:00:00.000Z',
      summary: {
        totalRequests: 14,
        confirmedOrCompletedCount: 11,
        confirmedOrCompletedRate: 79,
        attendanceConfirmedCount: 7,
        returningPatientCount: 3,
        attachmentUploadCount: 5,
        attachmentUploadRate: 36,
      },
      byLocationFormat: [
        { key: 'in_clinic', label: 'Bakı', count: 9, percentage: 64 },
        { key: 'regional', label: 'Regionlar', count: 4, percentage: 29 },
        { key: 'online', label: 'Onlayn', count: 1, percentage: 7 },
      ],
      byStatus: [
        { key: 'pending', label: 'Gözləmədə', count: 2, percentage: 14 },
        { key: 'confirmed', label: 'Təsdiqlənib', count: 6, percentage: 43 },
        { key: 'completed', label: 'Tamamlanıb', count: 5, percentage: 36 },
        { key: 'cancelled', label: 'Ləğv edilib', count: 1, percentage: 7 },
      ],
      topSpecialties: [{ key: 'dermatologiya', label: 'Dermatologiya', count: 8, percentage: 57 }],
      waitlistByCity: [
        { key: 'lənkəran', label: 'Lənkəran', count: 4, percentage: 50 },
        { key: 'şəki', label: 'Şəki', count: 2, percentage: 25 },
        { key: 'gəncə', label: 'Gəncə', count: 1, percentage: 13 },
        { key: 'salyan', label: 'Salyan', count: 1, percentage: 13 },
      ],
      reviews: {
        averageRating: 4.9,
        publishedCount: 12,
        verifiedVisitCount: 6,
        pendingApprovalCount: 1,
      },
    })),
  };
});

vi.mock('@/modules/site-config', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/modules/site-config')>();
  return {
    ...actual,
    getResolvedClinicConfig: vi.fn(async () => PILOT_CLINIC_CONFIG),
  };
});

describe('Calendar month grid helper', () => {
  it('builds Monday-first weeks and maps appointments, regional trips, and blocked dates accurately', () => {
    // December 2026 starts on Tuesday (2026-12-01), so Monday 2026-11-30 leads the grid
    const cells = buildCalendarMonthGrid({
      year: 2026,
      month: 12,
      todayIso: '2026-12-09',
      appointments: [
        { id: '1', preferredDate: '2026-12-09', consultationType: 'in_clinic' },
        { id: '2', preferredDate: '2026-12-09', consultationType: 'online' },
        { id: '3', preferredDate: '2026-12-12', consultationType: 'regional' },
      ],
      regionalVisits: [{ id: 'rv-1', visitDate: '2026-12-12', city: 'Lənkəran' }],
      blockedDates: [{ id: 'blk-1', date: '2026-12-15', scope: 'all', reason: 'Konqres' }],
    });

    expect(cells.length % 7).toBe(0);
    expect(cells[0]?.isoDate).toBe('2026-11-30');
    expect(cells[0]?.inCurrentMonth).toBe(false);
    expect(cells[1]?.isoDate).toBe('2026-12-01');
    expect(cells[1]?.inCurrentMonth).toBe(true);

    const dec9 = cells.find((c) => c.isoDate === '2026-12-09');
    expect(dec9?.isToday).toBe(true);
    expect(dec9?.counts).toEqual({ baku: 1, regional: 0, online: 1, total: 2 });

    const dec12 = cells.find((c) => c.isoDate === '2026-12-12');
    expect(dec12?.counts).toEqual({ baku: 0, regional: 1, online: 0, total: 1 });
    expect(dec12?.regionalVisits).toHaveLength(1);
    expect(dec12?.regionalVisits[0]?.city).toBe('Lənkəran');

    const dec15 = cells.find((c) => c.isoDate === '2026-12-15');
    expect(dec15?.blockedEntry?.reason).toBe('Konqres');
    expect(dec15?.blockedEntry?.scope).toBe('all');
  });
});

describe('Doctor-only analytics API route', () => {
  it('returns 403 Forbidden for coordinator and valid zero-PII aggregates for doctor', async () => {
    const { GET } = await import('@/app/api/clinician/analytics/route');

    const coordToken = createClinicianSessionToken({ role: 'coordinator' }).token;
    const coordReq = new Request('http://127.0.0.1:3000/api/clinician/analytics?range=30d', {
      headers: { cookie: `${CLINICIAN_SESSION_COOKIE}=${coordToken}` },
    });
    const coordRes = await GET(coordReq);
    expect(coordRes.status).toBe(403);

    const doctorToken = createClinicianSessionToken({ role: 'doctor' }).token;
    const doctorReq = new Request('http://127.0.0.1:3000/api/clinician/analytics?range=90d', {
      headers: { cookie: `${CLINICIAN_SESSION_COOKIE}=${doctorToken}` },
    });
    const doctorRes = await GET(doctorReq);
    expect(doctorRes.status).toBe(200);

    const rawText = await doctorRes.text();
    const json = JSON.parse(rawText) as {
      ok: boolean;
      data: {
        range: string;
        summary: { totalRequests: number; returningPatientCount: number };
        byLocationFormat: Array<{ key: string; count: number }>;
      };
    };

    expect(json.ok).toBe(true);
    expect(json.data.range).toBe('90d');
    expect(json.data.summary.totalRequests).toBe(14);
    expect(json.data.summary.returningPatientCount).toBe(3);

    // Zero PII fields in payload
    expect(rawText).not.toContain('patientName');
    expect(rawText).not.toContain('patientPhone');
    expect(rawText).not.toContain('phoneHash');
  });
});

describe('Digital contact card (vCard)', () => {
  it('emits valid RFC 6350 BEGIN:VCARD / END:VCARD matching resolved clinic config', async () => {
    const vcard = buildClinicVCard(PILOT_CLINIC_CONFIG, 'https://dermatoloqparviz.az');
    expect(vcard).toContain('BEGIN:VCARD\r\n');
    expect(vcard).toContain('VERSION:4.0\r\n');
    expect(vcard).toContain(`FN:${PILOT_CLINIC_CONFIG.doctor.fullName.az}`);
    expect(vcard).toContain(`ORG:${PILOT_CLINIC_CONFIG.primaryClinic.name.az}`);
    expect(vcard).toContain(`EMAIL;TYPE=work:${PILOT_CLINIC_CONFIG.primaryClinic.email}`);
    expect(vcard).toContain('TEL;TYPE=work,voice;VALUE=uri:tel:+994777122271');
    expect(vcard).toContain('URL:https://dermatoloqparviz.az');
    expect(vcard).toContain('END:VCARD\r\n');

    const { GET } = await import('@/app/api/clinic/vcard/route');
    const res = await GET(new Request('https://dermatoloqparviz.az/api/clinic/vcard'));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/vcard; charset=utf-8');
    expect(res.headers.get('content-disposition')).toBe(
      'attachment; filename="dr-perviz-dadasov.vcf"'
    );
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    const body = await res.text();
    expect(body).toContain('BEGIN:VCARD');
    expect(body).toContain('END:VCARD');
  });
});

describe('Local QR SVG generator', () => {
  it('generates valid inline SVG output locally with zero external network references', async () => {
    const svg = await generateLocalQrSvg('https://dermatoloqparviz.az/az/links');
    expect(svg.trim().startsWith('<svg')).toBe(true);
    expect(svg.trim().endsWith('</svg>')).toBe(true);
    expect(svg).toContain('#0F3D5E');
    expect(svg).not.toMatch(/\b(href|src)=/i);
    expect(svg).not.toContain('<img');
  });
});
