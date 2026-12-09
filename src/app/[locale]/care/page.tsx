import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AftercareLetterhead } from '@/components/clinical/aftercare-letterhead';
import { routing } from '@/i18n/routing';
import { AftercareError, getPublicAftercareSheetByCode } from '@/modules/aftercare';

export const dynamic = 'force-dynamic';

const UNAVAILABLE_COPY = {
  az: {
    title: 'Baxım təlimatı əlçatan deyil',
    body: 'Bu keçid tapılmadı və ya müddəti bitib. Yenidən əldə etmək üçün klinika ilə əlaqə saxlayın.',
  },
  ru: {
    title: 'Рекомендации недоступны',
    body: 'Ссылка не найдена или срок её действия истёк. Свяжитесь с клиникой для получения новой ссылки.',
  },
  en: {
    title: 'Care instructions unavailable',
    body: 'This link could not be found or has expired. Please contact the clinic for a new copy.',
  },
} as const;

export default async function PublicCarePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ code?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const query = await searchParams;
  const code = typeof query.code === 'string' ? query.code.trim() : '';
  const headerStore = await headers();
  const forwarded = headerStore.get('x-forwarded-for');
  const clientIp = forwarded?.split(',')[0]?.trim() || headerStore.get('x-real-ip') || '127.0.0.1';

  let sheet = null;
  try {
    sheet = await getPublicAftercareSheetByCode(code, clientIp, locale);
  } catch (error) {
    if (!(error instanceof AftercareError)) {
      console.error('Unhandled error in /[locale]/care:', error);
    }
  }

  if (sheet) {
    return <AftercareLetterhead sheet={sheet} locale={locale} />;
  }

  const copy = UNAVAILABLE_COPY[locale] ?? UNAVAILABLE_COPY.az;
  return (
    <section className="bg-surface-subtle py-12 sm:py-16">
      <div className="mx-auto w-full max-w-lg px-4">
        <div
          data-testid="aftercare-unavailable"
          className="space-y-2 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-8 text-center"
        >
          <h1 className="font-serif text-2xl font-medium text-ink">{copy.title}</h1>
          <p className="text-sm text-ink-secondary">{copy.body}</p>
        </div>
      </div>
    </section>
  );
}
