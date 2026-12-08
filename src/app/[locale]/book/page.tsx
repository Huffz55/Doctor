import { headers } from 'next/headers';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { BookingReassurancePanel } from '@/components/forms/booking-reassurance-panel';
import { QuickBookingFlow } from '@/components/forms/quick-booking-form';
import { routing } from '@/i18n/routing';
import { getPublicEnv, getServerEnv } from '@/lib/env';
import { listActiveSpecialties } from '@/modules/clinical-cms';
import { getIntakeSchema } from '@/modules/intake';
import { getSchedulingOptions, type ConsultationType } from '@/modules/scheduling';
import { getResolvedClinicConfig } from '@/modules/site-config';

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
  const publicEnv = getPublicEnv();
  const serverEnv = getServerEnv();
  const devBypassTurnstile = serverEnv.NODE_ENV !== 'production' && serverEnv.TURNSTILE_BYPASS_DEV;

  const [config, options, specialties, headerStore, tBooking] = await Promise.all([
    getResolvedClinicConfig(),
    getSchedulingOptions(locale),
    listActiveSpecialties(locale),
    headers(),
    getTranslations({ locale, namespace: 'booking' }),
  ]);

  const nonce = headerStore.get('x-nonce') ?? undefined;
  const initialType: ConsultationType | undefined =
    query.type === 'in_clinic' || query.type === 'regional' || query.type === 'online'
      ? query.type
      : undefined;

  return (
    <section className="bg-canvas py-3.5 lg:py-4">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <header className="mb-3.5 max-w-3xl space-y-1">
          <h1 className="type-h1">{tBooking('title')}</h1>
          <p className="text-sm leading-snug text-ink-secondary sm:text-[15px]">
            {tBooking('subtitle')}
          </p>
        </header>

        <div className="grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="space-y-5 lg:col-span-7">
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
              enablePhotoIntake={config.features.enablePhotoIntake}
            />
          </div>

          <div className="lg:col-span-5">
            <BookingReassurancePanel locale={locale} config={config} />
          </div>
        </div>
      </div>
    </section>
  );
}
