import { beforeAll, describe, expect, it, vi } from 'vitest';
import { GET as getSettings, PATCH as patchSettings } from '@/app/api/clinician/settings/route';
import { GET as getReviews, POST as postReviews } from '@/app/api/clinician/reviews/route';
import {
  DELETE as deleteReview,
  PATCH as patchReview,
} from '@/app/api/clinician/reviews/[id]/route';
import { GET as getFaqs, POST as postFaqs } from '@/app/api/clinician/faqs/route';
import { DELETE as deleteFaq, PATCH as patchFaq } from '@/app/api/clinician/faqs/[id]/route';
import { GET as getCases, POST as postCases } from '@/app/api/clinician/cases/route';
import { DELETE as deleteCase, PATCH as patchCase } from '@/app/api/clinician/cases/[id]/route';
import { POST as translateArticleRoute } from '@/app/api/clinician/articles/translate/route';
import {
  AiProviderError,
  parseTranslatedArticleJson,
  translateArticleFromAz,
} from '@/modules/ai-assist';
import { CreateCaseSchema, isValidCaseImageUrl } from '@/modules/clinician';
import {
  buildDefaultClinicSettingsValues,
  buildPhoneHref,
  getSiteConfig,
  mergeClinicSettingsIntoConfig,
  normalizeWhatsappDigits,
  UpdateClinicSettingsSchema,
} from '@/modules/site-config';

beforeAll(() => {
  process.env.DATABASE_URL ??= 'postgresql://clinic:clinic@localhost:5439/clinic';
  process.env.CLINIC_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString('base64');
  process.env.CLINIC_HMAC_SECRET ??= 'test-hmac-secret-value-at-least-32-chars-long';
});

describe('clinic_settings merge, fallback & validation', () => {
  it('returns base config untouched when DB row is null or undefined', () => {
    const base = getSiteConfig({});
    expect(mergeClinicSettingsIntoConfig(base, null)).toBe(base);
    expect(mergeClinicSettingsIntoConfig(base, undefined)).toBe(base);
  });

  it('merges live DB settings, normalizes phone hrefs, and applies feature switches cleanly', () => {
    const base = getSiteConfig({});
    const merged = mergeClinicSettingsIntoConfig(base, {
      ...buildDefaultClinicSettingsValues(base),
      weekdayHours: '09:30–17:00',
      phoneDisplay: '(050) 555 44 33',
      whatsappDigits: '050 555 44 33',
      experienceYears: 18,
      announcementEnabled: true,
      announcementText: {
        az: 'Bayram günləri qəbul 10:00–15:00 arasıdır',
        ru: 'В праздничные дни приём с 10:00 до 15:00',
        en: 'Holiday hours are 10:00–15:00',
      },
      announcementTone: 'warning',
      showBeforeAfter: true,
      enablePhotoIntake: false,
      enableOnlineConsultation: true,
      enableSelfCheckTools: false,
    });

    expect(merged.primaryClinic.weekdayHours).toBe('09:30–17:00');
    expect(merged.primaryClinic.phoneHref).toBe('tel:+994505554433');
    expect(merged.primaryClinic.whatsappDigits).toBe('994505554433');
    expect(merged.doctor.experienceYears).toBe(18);
    expect(merged.announcement.enabled).toBe(true);
    expect(merged.announcement.tone).toBe('warning');
    expect(merged.announcement.text.az).toContain('10:00–15:00');
    expect(merged.features.enableBeforeAfter).toBe(true);
    expect(merged.features.enablePhotoIntake).toBe(false);
    expect(merged.features.enableOnlineConsultation).toBe(true);
    expect(merged.features.enableSelfCheckTools).toBe(false);
  });

  it('normalizes phone and whatsapp formats accurately', () => {
    expect(normalizeWhatsappDigits('077 712 22 71')).toBe('994777122271');
    expect(normalizeWhatsappDigits('+994 (77) 712-22-71')).toBe('994777122271');
    expect(buildPhoneHref('(077) 712 22 71', '994777122271')).toBe('tel:+994777122271');
  });

  it('rejects invalid URLs and enabled announcement without Azerbaijani text', () => {
    const defaults = buildDefaultClinicSettingsValues(getSiteConfig({}));

    const badBanner = UpdateClinicSettingsSchema.safeParse({
      ...defaults,
      announcementEnabled: true,
      announcementText: { az: '', ru: '', en: '' },
      announcementTone: 'info',
    });
    expect(badBanner.success).toBe(false);

    const badUrl = UpdateClinicSettingsSchema.safeParse({
      ...defaults,
      socialInstagram: 'javascript:alert(1)',
    });
    expect(badUrl.success).toBe(false);

    const valid = UpdateClinicSettingsSchema.safeParse({
      ...defaults,
      announcementEnabled: true,
      announcementText: { az: 'Klinika 10:00-dan açılır', ru: '', en: '' },
      announcementTone: 'info',
    });
    expect(valid.success).toBe(true);
  });
});

describe('Before/After case validation & consent guardrail', () => {
  const VALID_SPEC_ID = '11111111-1111-4111-8111-111111111111';

  it('blocks publishing a case without explicit patient consent', () => {
    const res = CreateCaseSchema.safeParse({
      specialtyId: VALID_SPEC_ID,
      titleAz: 'Postakne çapıqlarının korreksiyası',
      clinicalContextAz: '3 seans fraksional lazer müalicəsi tətbiq olunub.',
      beforeImageUrl: '/media/pilot/guide-acne.jpg',
      afterImageUrl: '/media/pilot/guide-dermoscopy.jpg',
      consentConfirmed: false,
      isPublished: true,
    });
    expect(res.success).toBe(false);
  });

  it('accepts safe /api/media/cases/<uuid> and /media/pilot/* URLs and rejects traversal or external URLs', () => {
    expect(isValidCaseImageUrl('/api/media/cases/11111111-1111-4111-8111-111111111111')).toBe(true);
    expect(isValidCaseImageUrl('/media/pilot/guide-acne.jpg')).toBe(true);
    expect(isValidCaseImageUrl('https://evil.example/image.jpg')).toBe(false);
    expect(isValidCaseImageUrl('/media/pilot/../../etc/passwd.jpg')).toBe(false);
    expect(isValidCaseImageUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('Gemini article translation adapter (mocked fetch)', () => {
  const SAMPLE_INPUT = {
    titleAz: 'Qış aylarında dəri quruluğuna qarşı qulluq',
    excerptAz: 'Soyuq havada dəri baryerini qorumaq üçün praktik tövsiyələr.',
    bodyMarkdownAz:
      '### Nəmləndirmə\nSoyuq havalarda keramidlər və qoruyucu kremlər istifadə edin.',
  };

  it('parses structured RU and EN JSON output from mocked Gemini fetch', async () => {
    const mockedPayload = {
      ru: {
        title: 'Уход за сухой кожей в зимний период',
        excerpt: 'Практические рекомендации по защите кожного барьера в холодную погоду.',
        bodyMarkdown: '### Увлажнение\nВ холодное время используйте кремы с церамидами.',
      },
      en: {
        title: 'Winter skincare for dry skin',
        excerpt: 'Practical dermatology advice to protect the skin barrier in cold weather.',
        bodyMarkdown: '### Moisturizing\nUse barrier creams containing ceramides during winter.',
      },
    };

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify(mockedPayload) }],
              },
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );

    const result = await translateArticleFromAz(SAMPLE_INPUT, {
      apiKey: 'test-gemini-key',
      model: 'gemini-3.5-flash-lite',
      fetcher: mockFetch as unknown as typeof fetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(result.ru.title).toBe(mockedPayload.ru.title);
    expect(result.en.title).toBe(mockedPayload.en.title);
    expect(result.ru.bodyMarkdown).toContain('### Увлажнение');
    expect(result.en.bodyMarkdown).toContain('### Moisturizing');
  });

  it('rejects malformed or incomplete translation JSON cleanly', () => {
    expect(() => parseTranslatedArticleJson('not-json')).toThrow(AiProviderError);
    expect(() => parseTranslatedArticleJson(JSON.stringify({ ru: { title: 'x' } }))).toThrow(
      AiProviderError
    );
  });

  it('throws CONFIG_MISSING when API key is absent', async () => {
    await expect(
      translateArticleFromAz(SAMPLE_INPUT, { apiKey: '', model: 'gemini-3.5-flash-lite' })
    ).rejects.toMatchObject({ code: 'CONFIG_MISSING' });
  });
});

describe('401 Unauthorized guards on all new /api/clinician/** routes', () => {
  const ORIGIN_HEADER = { origin: 'http://localhost:3000', host: 'localhost:3000' };
  const SAMPLE_ID = '11111111-1111-4111-8111-111111111111';

  it('returns 401 with no-store and noindex when clinician session cookie is missing', async () => {
    const checks: Array<{ name: string; res: Response }> = [
      {
        name: 'GET /api/clinician/settings',
        res: await getSettings(new Request('http://localhost:3000/api/clinician/settings')),
      },
      {
        name: 'PATCH /api/clinician/settings',
        res: await patchSettings(
          new Request('http://localhost:3000/api/clinician/settings', {
            method: 'PATCH',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          })
        ),
      },
      {
        name: 'GET /api/clinician/reviews',
        res: await getReviews(new Request('http://localhost:3000/api/clinician/reviews')),
      },
      {
        name: 'POST /api/clinician/reviews',
        res: await postReviews(
          new Request('http://localhost:3000/api/clinician/reviews', {
            method: 'POST',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          })
        ),
      },
      {
        name: 'PATCH /api/clinician/reviews/[id]',
        res: await patchReview(
          new Request(`http://localhost:3000/api/clinician/reviews/${SAMPLE_ID}`, {
            method: 'PATCH',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) }
        ),
      },
      {
        name: 'DELETE /api/clinician/reviews/[id]',
        res: await deleteReview(
          new Request(`http://localhost:3000/api/clinician/reviews/${SAMPLE_ID}`, {
            method: 'DELETE',
            headers: ORIGIN_HEADER,
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) }
        ),
      },
      {
        name: 'GET /api/clinician/faqs',
        res: await getFaqs(new Request('http://localhost:3000/api/clinician/faqs')),
      },
      {
        name: 'POST /api/clinician/faqs',
        res: await postFaqs(
          new Request('http://localhost:3000/api/clinician/faqs', {
            method: 'POST',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          })
        ),
      },
      {
        name: 'PATCH /api/clinician/faqs/[id]',
        res: await patchFaq(
          new Request(`http://localhost:3000/api/clinician/faqs/${SAMPLE_ID}`, {
            method: 'PATCH',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) }
        ),
      },
      {
        name: 'DELETE /api/clinician/faqs/[id]',
        res: await deleteFaq(
          new Request(`http://localhost:3000/api/clinician/faqs/${SAMPLE_ID}`, {
            method: 'DELETE',
            headers: ORIGIN_HEADER,
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) }
        ),
      },
      {
        name: 'GET /api/clinician/cases',
        res: await getCases(new Request('http://localhost:3000/api/clinician/cases')),
      },
      {
        name: 'POST /api/clinician/cases',
        res: await postCases(
          new Request('http://localhost:3000/api/clinician/cases', {
            method: 'POST',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          })
        ),
      },
      {
        name: 'PATCH /api/clinician/cases/[id]',
        res: await patchCase(
          new Request(`http://localhost:3000/api/clinician/cases/${SAMPLE_ID}`, {
            method: 'PATCH',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) }
        ),
      },
      {
        name: 'DELETE /api/clinician/cases/[id]',
        res: await deleteCase(
          new Request(`http://localhost:3000/api/clinician/cases/${SAMPLE_ID}`, {
            method: 'DELETE',
            headers: ORIGIN_HEADER,
          }),
          { params: Promise.resolve({ id: SAMPLE_ID }) }
        ),
      },
      {
        name: 'POST /api/clinician/articles/translate',
        res: await translateArticleRoute(
          new Request('http://localhost:3000/api/clinician/articles/translate', {
            method: 'POST',
            headers: { ...ORIGIN_HEADER, 'Content-Type': 'application/json' },
            body: JSON.stringify({}),
          })
        ),
      },
    ];

    for (const check of checks) {
      expect(check.res.status, `${check.name} should return 401`).toBe(401);
      expect(check.res.headers.get('cache-control')).toContain('no-store');
      expect(check.res.headers.get('x-robots-tag')).toContain('noindex');
    }
  });
});
