import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { SpecialtyGrid } from '@/components/showcase/specialty-grid';
import { routing } from '@/i18n/routing';
import { resolveLocalized } from '@/lib/i18n/localize';
import { listActiveSpecialties } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function SpecialtiesIndexPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const config = getSiteConfig();
  const [specialties, tHome, tDisclaimer] = await Promise.all([
    listActiveSpecialties(locale, { config }),
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  return (
    <section className="bg-canvas py-12 md:py-20">
      <div className="mx-auto w-full max-w-[1200px] space-y-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl space-y-3">
          <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[2.75rem]">
            {tHome('specialtiesTitle')}
          </h1>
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

        <MedicalDisclaimer
          label={tDisclaimer('label')}
          text={resolveLocalized(config.disclaimers.publicMedical, locale)}
        />
      </div>
    </section>
  );
}
