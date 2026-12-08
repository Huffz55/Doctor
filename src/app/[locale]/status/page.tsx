import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AppointmentStatusTracker } from '@/components/forms/appointment-status-tracker';
import { routing } from '@/i18n/routing';

export const dynamic = 'force-dynamic';

export default async function AppointmentStatusPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ ref?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const query = await searchParams;
  const t = await getTranslations({ locale, namespace: 'statusTracker' });

  return (
    <section className="bg-canvas py-6 lg:py-8">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
        <header className="mb-5 space-y-1.5">
          <h1 className="type-h1">{t('title')}</h1>
          <p className="text-sm leading-relaxed text-ink-secondary sm:text-[15px]">
            {t('subtitle')}
          </p>
        </header>

        <AppointmentStatusTracker locale={locale} initialReferenceCode={query.ref ?? ''} />
      </div>
    </section>
  );
}
