import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { QuickBookingFlow } from '@/components/forms/quick-booking-form';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { routing } from '@/i18n/routing';
import { getPublicEnv, getServerEnv } from '@/lib/env';
import { resolveLocalized } from '@/lib/i18n/localize';
import { listActiveSpecialties } from '@/modules/clinical-cms';
import { getIntakeSchema } from '@/modules/intake';
import { getSchedulingOptions, type ConsultationType } from '@/modules/scheduling';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function BookPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ type?: string; location?: string; specialty?: string; date?: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const query = await searchParams;
  const config = getSiteConfig();
  const publicEnv = getPublicEnv();
  const serverEnv = getServerEnv();
  const devBypassTurnstile = serverEnv.NODE_ENV !== 'production' && serverEnv.TURNSTILE_BYPASS_DEV;

  const [options, specialties, headerStore, tBooking, tDisclaimer] = await Promise.all([
    getSchedulingOptions(locale, { config }),
    listActiveSpecialties(locale, { config }),
    headers(),
    getTranslations({ locale, namespace: 'booking' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  const nonce = headerStore.get('x-nonce') ?? undefined;
  const initialType: ConsultationType | undefined =
    query.type === 'in_clinic' || query.type === 'regional' || query.type === 'online'
      ? query.type
      : undefined;

  return (
    <section className="bg-surface-subtle py-12 md:py-20">
      <div className="mx-auto w-full max-w-[820px] space-y-8 px-4 sm:px-6 lg:px-8">
        <header className="space-y-3">
          <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[2.5rem]">
            {tBooking('title')}
          </h1>
          <p className="max-w-prose text-base leading-relaxed text-ink-secondary">
            {tBooking('subtitle')}
          </p>
        </header>

        <QuickBookingFlow
          locale={locale}
          options={options}
          specialties={specialties}
          intakeSchema={getIntakeSchema(query.specialty)}
          consentVersion={config.consent.currentVersion}
          turnstileSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
          nonce={nonce}
          devBypassTurnstile={devBypassTurnstile}
          initialType={initialType}
          initialLocationSlug={query.location}
          initialSpecialtySlug={query.specialty}
          initialDate={query.date}
        />

        <MedicalDisclaimer
          label={tDisclaimer('label')}
          text={resolveLocalized(config.disclaimers.publicMedical, locale)}
        />
      </div>
    </section>
  );
}
