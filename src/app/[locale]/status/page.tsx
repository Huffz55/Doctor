import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { AppointmentStatusTracker } from '@/components/forms/appointment-status-tracker';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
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
    <>
      <EditorialPageHero
        variant="compact"
        title={t('title')}
        subtitle={t('subtitle')}
        contentClassName="max-w-3xl"
      />

      <section className="bg-canvas py-8 lg:py-10">
        <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
          <EditorialReveal direction="fromBottom" immediate duration={0.5} distance={16}>
            <AppointmentStatusTracker locale={locale} initialReferenceCode={query.ref ?? ''} />
          </EditorialReveal>
        </div>
      </section>
    </>
  );
}
