import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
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
    <section className="bg-canvas py-10 md:py-14 lg:py-16">
      <div className="mx-auto w-full max-w-[1280px] space-y-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <h1 className="type-h1">{tHome('specialtiesTitle')}</h1>
          <p className="text-base leading-relaxed text-ink-secondary">
            {tHome('specialtiesSubtitle')}
          </p>
        </div>

        <SpecialtyGrid
          locale={locale}
          specialties={specialties}
          showAllLink={false}
          showHeading={false}
        />
      </div>
    </section>
  );
}
