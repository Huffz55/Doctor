import type { Metadata } from 'next';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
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

  if (!config.features.enableSelfCheckTools) {
    return (
      <section className="bg-canvas py-16 md:py-24">
        <div className="mx-auto w-full max-w-[720px] space-y-4 px-4 text-center sm:px-6">
          <p className="type-eyebrow text-primary">{t('eyebrow')}</p>
          <h1 className="type-h1">{t('disabledTitle')}</h1>
          <p className="text-base leading-relaxed text-ink-secondary">{t('disabledBody')}</p>
          <div className="pt-2">
            <Button asChild>
              <Link href="/book">{t('bookCta')}</Link>
            </Button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-surface-subtle py-10 md:py-14 lg:py-16">
      <div className="mx-auto w-full max-w-[960px] space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="space-y-3">
          <p className="type-eyebrow text-primary">{t('eyebrow')}</p>
          <h1 className="type-h1">{t('title')}</h1>
          <p className="max-w-prose text-base leading-relaxed text-ink-secondary">
            {t('subtitle')}
          </p>
        </div>

        <ClinicalToolsClient />
      </div>
    </section>
  );
}
