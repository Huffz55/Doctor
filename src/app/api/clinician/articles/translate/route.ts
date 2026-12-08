import { requireClinicianApiAuth } from '@/lib/auth/clinician-session';
import { computeIpHmac } from '@/lib/crypto/blind-index';
import { extractClientIp } from '@/lib/security/origin-check';
import { checkRateLimit } from '@/lib/security/rate-limit';
import {
  AiProviderError,
  TranslateArticleInputSchema,
  translateArticleFromAz,
} from '@/modules/ai-assist';
import { clinicianJson, handleClinicianRouteError } from '@/modules/clinician/http';

const TRANSLATE_RATE_LIMIT = {
  endpoint: 'clinician_article_translate',
  limit: 15,
  windowSeconds: 15 * 60,
} as const;

export async function POST(request: Request) {
  const auth = await requireClinicianApiAuth(request);
  if (!auth.ok) return auth.response;

  try {
    const ipHmac = computeIpHmac(extractClientIp(request));
    const rate = await checkRateLimit({
      endpoint: TRANSLATE_RATE_LIMIT.endpoint,
      ipHmac,
      limit: TRANSLATE_RATE_LIMIT.limit,
      windowSeconds: TRANSLATE_RATE_LIMIT.windowSeconds,
    });

    if (!rate.allowed) {
      return clinicianJson(
        {
          ok: false,
          code: 'RATE_LIMITED',
          message: 'Tərcümə sorğusu həddini aşdı. Bir qədər sonra yenidən cəhd edin.',
        },
        429,
        { 'Retry-After': String(rate.retryAfterSeconds) }
      );
    }

    const body = (await request.json()) as unknown;
    const parsed = TranslateArticleInputSchema.safeParse(body);
    if (!parsed.success) {
      return clinicianJson(
        {
          ok: false,
          code: 'VALIDATION_FAILED',
          message:
            parsed.error.issues[0]?.message ??
            'Tərcümə üçün başlıq, qısa xülasə və məqalə mətni tam doldurulmalıdır.',
        },
        400
      );
    }

    const translated = await translateArticleFromAz(parsed.data);
    return clinicianJson({ ok: true, data: translated });
  } catch (error) {
    if (error instanceof AiProviderError) {
      const status =
        error.code === 'RATE_LIMITED'
          ? 429
          : error.code === 'CONFIG_MISSING'
            ? 503
            : error.code === 'TIMEOUT'
              ? 504
              : 502;
      const message =
        error.code === 'CONFIG_MISSING'
          ? 'Avtomatik tərcümə xidməti hazırda aktiv deyil.'
          : error.code === 'RATE_LIMITED'
            ? 'Tərcümə xidməti müvəqqəti məşğuldur. Bir qədər sonra yenidən cəhd edin.'
            : 'Tərcümə zamanı texniki xəta baş verdi. Zəhmət olmasa yenidən cəhd edin.';
      return clinicianJson({ ok: false, code: error.code, message }, status);
    }

    return handleClinicianRouteError(error, 'POST /api/clinician/articles/translate');
  }
}
