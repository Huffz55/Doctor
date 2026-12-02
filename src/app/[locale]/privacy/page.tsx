import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { routing } from '@/i18n/routing';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const config = getSiteConfig();
  const [tPrivacy, tDisclaimer] = await Promise.all([
    getTranslations({ locale, namespace: 'privacy' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  return (
    <section className="bg-canvas py-12 md:py-20">
      <div className="mx-auto w-full max-w-[820px] space-y-10 px-4 sm:px-6 lg:px-8">
        <header className="space-y-3 border-b border-hairline pb-6">
          <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[2.5rem]">
            {tPrivacy('title')}
          </h1>
          <p className="font-mono text-xs text-ink-muted">
            {tPrivacy('consentVersionLabel')}: {config.consent.currentVersion}
          </p>
        </header>

        <div className="space-y-8 text-base leading-relaxed text-ink-secondary">
          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-medium text-ink">
              {tPrivacy('encryptionHeading')}
            </h2>
            <p className="max-w-prose">{tPrivacy('encryptionBody')}</p>
          </div>

          <div className="space-y-2">
            <h2 className="font-serif text-2xl font-medium text-ink">
              {tPrivacy('retentionHeading')}
            </h2>
            <p className="max-w-prose">
              {tPrivacy('retentionBody', { days: config.retention.defaultDays })}
            </p>
          </div>
        </div>

        <MedicalDisclaimer
          label={tDisclaimer('label')}
          text={resolveLocalized(config.disclaimers.publicMedical, locale)}
        />
      </div>
    </section>
  );
}
