import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { MultiStepIntakeForm } from '@/components/forms/multi-step-intake-form';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { routing } from '@/i18n/routing';
import { getPublicEnv, getServerEnv } from '@/lib/env';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getIntakeSchema } from '@/modules/intake';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function StandaloneIntakePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ specialty?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const query = await searchParams;
  const specialtySlug = query.specialty?.trim() || 'dermatologiya';
  const config = getSiteConfig();
  const publicEnv = getPublicEnv();
  const serverEnv = getServerEnv();
  const devBypassTurnstile = serverEnv.NODE_ENV !== 'production' && serverEnv.TURNSTILE_BYPASS_DEV;

  const [headerStore, tIntake, tDisclaimer] = await Promise.all([
    headers(),
    getTranslations({ locale, namespace: 'intake' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  const nonce = headerStore.get('x-nonce') ?? undefined;

  return (
    <section className="bg-surface-subtle py-12 md:py-20">
      <div className="mx-auto w-full max-w-[820px] space-y-8 px-4 sm:px-6 lg:px-8">
        <header className="space-y-3">
          <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[2.5rem]">
            {tIntake('title')}
          </h1>
          <p className="max-w-prose text-base leading-relaxed text-ink-secondary">
            {tIntake('subtitle')}
          </p>
        </header>

        <MultiStepIntakeForm
          locale={locale}
          source="standalone"
          specialtySlug={specialtySlug}
          schema={getIntakeSchema(specialtySlug)}
          consentVersion={config.consent.currentVersion}
          turnstileSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          nonce={nonce}
          devBypassTurnstile={devBypassTurnstile}
        />

        <MedicalDisclaimer
          label={tDisclaimer('label')}
          text={resolveLocalized(config.disclaimers.publicMedical, locale)}
        />
      </div>
    </section>
  );
}
