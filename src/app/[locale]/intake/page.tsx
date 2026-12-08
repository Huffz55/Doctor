import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { MultiStepIntakeForm } from '@/components/forms/multi-step-intake-form';
import { routing } from '@/i18n/routing';
import { getPublicEnv, getServerEnv } from '@/lib/env';
import { getIntakeSchema } from '@/modules/intake';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function StandaloneIntakePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ specialty?: string; mode?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const query = await searchParams;
  const specialtySlug = query.specialty?.trim() || 'dermatologiya';
  const initialMode = query.mode === 'quick-photo' ? 'quick_photo' : 'full';
  const config = getSiteConfig();
  const publicEnv = getPublicEnv();
  const serverEnv = getServerEnv();
  const devBypassTurnstile = serverEnv.NODE_ENV !== 'production' && serverEnv.TURNSTILE_BYPASS_DEV;

  const [headerStore, tIntake] = await Promise.all([
    headers(),
    getTranslations({ locale, namespace: 'intake' }),
  ]);

  const nonce = headerStore.get('x-nonce') ?? undefined;

  return (
    <section className="bg-surface-subtle py-6 md:py-8 lg:py-10">
      <div className="mx-auto w-full max-w-[820px] space-y-5 px-4 sm:px-6 lg:px-8">
        <header className="space-y-1.5">
          <h1 className="type-h1">{tIntake('title')}</h1>
          <p className="max-w-prose text-sm leading-relaxed text-ink-secondary sm:text-base">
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
          initialMode={initialMode}
        />
      </div>
    </section>
  );
}
