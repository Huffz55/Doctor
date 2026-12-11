import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { SpecialtyGrid } from '@/components/showcase/specialty-grid';
import { routing } from '@/i18n/routing';
import { listActiveSpecialties } from '@/modules/clinical-cms';

export const dynamic = 'force-dynamic';

export default async function SpecialtiesIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [specialties, tHome] = await Promise.all([
    listActiveSpecialties(locale),
    getTranslations({ locale, namespace: 'home' }),
  ]);

  return (
    <>
      <EditorialPageHero
        variant="compact"
        eyebrow={tHome('specialtiesEyebrow')}
        title={tHome('specialtiesTitle')}
        subtitle={tHome('specialtiesSubtitle')}
      />

      <section className="bg-canvas py-8 md:py-10 lg:py-12">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <SpecialtyGrid
            locale={locale}
            specialties={specialties}
            showAllLink={false}
            showHeading={false}
          />
        </div>
      </section>
    </>
  );
}
