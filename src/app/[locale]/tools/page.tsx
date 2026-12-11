import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { ClinicalToolsClient } from '@/components/tools/clinical-tools-client';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import type { Locale } from '@/lib/db/types';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = hasLocale(routing.locales, rawLocale) ? rawLocale : 'az';
  const t = await getTranslations({ locale, namespace: 'tools' });

  return {
    title: t('title'),
    description: t('subtitle'),
    alternates: {
      canonical: locale === 'az' ? '/tools' : `/${locale}/tools`,
      languages: {
        az: '/tools',
        ru: '/ru/tools',
        en: '/en/tools',
      },
    },
  };
}

export default async function ClinicalToolsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [config, t] = await Promise.all([
    getResolvedClinicConfig(),
    getTranslations({ locale, namespace: 'tools' }),
  ]);

  return (
    <>
      <EditorialPageHero
        eyebrow={t('eyebrow')}
        title={t('title')}
        subtitle={t('subtitle')}
        backgroundImageSrc="/images/showcase/skin-scan-portrait.jpg"
        backgroundImageAlt={t('title')}
        contentClassName="max-w-[960px]"
      />

      {!config.features.enableSelfCheckTools ? (
        <section className="bg-canvas py-16 md:py-24">
          <div className="mx-auto w-full max-w-[720px] space-y-4 px-4 text-center sm:px-6">
            <h2 className="type-h2">{t('disabledTitle')}</h2>
            <p className="text-base leading-relaxed text-ink-secondary">{t('disabledBody')}</p>
            <div className="pt-2">
              <Button asChild>
                <Link href="/book">{t('bookCta')}</Link>
              </Button>
            </div>
          </div>
        </section>
      ) : (
        <section className="bg-canvas py-10 md:py-14 lg:py-16">
          <div className="mx-auto w-full max-w-[960px] px-4 sm:px-6 lg:px-8">
            <EditorialReveal direction="fromBottom" immediate duration={0.6} distance={18}>
              <ClinicalToolsClient />
            </EditorialReveal>
          </div>
        </section>
      )}
    </>
  );
}
