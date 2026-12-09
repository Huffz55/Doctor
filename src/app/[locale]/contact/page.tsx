import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone, UserPlus } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SocialLinks } from '@/components/layout/social-links';
import { MapFacade } from '@/components/showcase/map-facade';
import { RegionalCityCards } from '@/components/showcase/regional-city-cards';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import { getPublicEnv, getServerEnv } from '@/lib/env';
import { resolveLocalized } from '@/lib/i18n/localize';
import { getSchedulingOptions } from '@/modules/scheduling';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function ContactPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [config, options, tContact, tHome, tNav] = await Promise.all([
    getResolvedClinicConfig(),
    getSchedulingOptions(locale),
    getTranslations({ locale, namespace: 'contact' }),
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'nav' }),
  ]);

  const primary = options.primaryLocation;
  const publicEnv = getPublicEnv();
  const serverEnv = getServerEnv();
  const devBypassTurnstile = serverEnv.NODE_ENV !== 'production' && serverEnv.TURNSTILE_BYPASS_DEV;
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const addressLine = resolveLocalized(config.primaryClinic.addressLine, locale);
  const district = resolveLocalized(config.primaryClinic.district, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);
  const fullAddress = `${addressLine}, ${city}, ${district}, ${config.primaryClinic.postalCode}`;
  const directionsUrl = config.primaryClinic.mapDirectionsUrl || primary?.mapDirectionsUrl || '';

  return (
    <>
      <link rel="preconnect" href="https://maps.google.com" />
      <link rel="preconnect" href="https://maps.googleapis.com" />
      <section className="bg-canvas py-10 md:py-14 lg:py-16">
        <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <h1 className="type-h1">{tContact('title')}</h1>
          </div>

          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            <div className="space-y-6 rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle p-6 lg:col-span-5">
              <h2 className="font-serif text-2xl font-medium text-ink">
                {tContact('primaryClinicTitle')}
              </h2>

              <ul className="space-y-4 text-sm text-ink-secondary">
                <li className="flex items-start gap-3">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-ink">{clinicName}</p>
                    <p>{fullAddress}</p>
                  </div>
                </li>
                <li className="flex items-center gap-3">
                  <Clock className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="tabular-nums">
                    {tHome('scheduleWeekdayRule')}:{' '}
                    <strong className="font-mono text-ink">
                      {config.primaryClinic.weekdayHours}
                    </strong>
                  </span>
                </li>
                <li className="flex items-center gap-3">
                  <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <a
                    href={config.primaryClinic.phoneHref}
                    className="font-mono font-medium text-ink hover:text-primary tabular-nums"
                  >
                    {config.primaryClinic.phoneDisplay}
                  </a>
                </li>
                <li className="flex items-center gap-3">
                  <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <a
                    href={`mailto:${config.primaryClinic.email}`}
                    className="text-ink hover:text-primary"
                  >
                    {config.primaryClinic.email}
                  </a>
                </li>
              </ul>

              <div className="space-y-3 pt-2">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button asChild className="flex-1">
                    <a href={config.primaryClinic.phoneHref}>
                      <Phone className="h-4 w-4" aria-hidden="true" />
                      {tContact('callClinic')}
                    </a>
                  </Button>
                  <Button asChild variant="secondary" className="flex-1">
                    <a href={config.socials.whatsapp} target="_blank" rel="noopener noreferrer">
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      {tContact('whatsappClinic')}
                    </a>
                  </Button>
                </div>

                <Button
                  asChild
                  variant="secondary"
                  className="w-full"
                  data-testid="contact-add-vcard-btn"
                >
                  <a href="/api/clinic/vcard" download="dr-perviz-dadasov.vcf">
                    <UserPlus className="h-4 w-4" aria-hidden="true" />
                    {tContact('addToContacts')}
                  </a>
                </Button>
              </div>

              <div className="space-y-2.5 border-t border-hairline pt-4">
                <p className="text-xs font-medium text-ink-muted">{tContact('socialsHeading')}</p>
                <SocialLinks socials={config.socials} />
              </div>

              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary hover:underline"
              >
                {tContact('getDirections')}
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </div>

            <div className="lg:col-span-7">
              <MapFacade
                clinicName={clinicName}
                fullAddress={fullAddress}
                coordinatesLabel={config.primaryClinic.coordinatesLabel}
                mapEmbedUrl={primary?.mapEmbedUrl ?? null}
                mapDirectionsUrl={directionsUrl}
                labels={{
                  loading: tContact('mapLoading'),
                  openInGoogleMaps: tContact('openInGoogleMaps'),
                  getDirections: tContact('getDirections'),
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {config.features.enableRegionalSchedule && (
        <section className="border-t border-hairline bg-surface-subtle py-14 lg:py-16">
          <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
            <div className="max-w-3xl space-y-2.5">
              <h2 className="type-h2">{tContact('regionalScheduleTitle')}</h2>
              <p className="text-sm leading-relaxed text-ink-secondary">
                {tContact('regionalFallbackNote')}
              </p>
            </div>

            <RegionalCityCards
              locale={locale}
              visits={options.upcomingRegionalVisits}
              ctaLabel={tNav('book')}
              followingLabel={tHome('scheduleFollowingDate')}
              noDateLabel={tHome('scheduleNoDate')}
              turnstileSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
              devBypassTurnstile={devBypassTurnstile}
            />
          </div>
        </section>
      )}
    </>
  );
}
