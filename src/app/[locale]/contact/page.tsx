import { Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone, UserPlus } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { SocialLinks } from '@/components/layout/social-links';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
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

      <EditorialPageHero
        eyebrow={tContact('eyebrow')}
        title={tContact('title')}
        subtitle={`${clinicName} · ${city} · ${tHome('scheduleWeekdayRule')} ${config.primaryClinic.weekdayHours}`}
        backgroundImageSrc="/images/showcase/clinic-reception.jpg"
        backgroundImageAlt={clinicName}
      />

      <section className="bg-canvas py-12 md:py-16 lg:py-20">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-10">
            <EditorialReveal direction="fromLeft" className="lg:col-span-5">
              <div className="cinema-petrol-band space-y-6 rounded-2xl border border-accent-warm/25 p-7 text-on-anchor shadow-[0_24px_56px_-26px_rgba(9,34,53,0.45)] sm:p-8">
                <div className="space-y-2">
                  <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.09em] text-accent-warm-border uppercase">
                    <span className="h-px w-6 bg-accent-warm" aria-hidden="true" />
                    <span>{city}</span>
                  </div>
                  <h2 className="font-serif text-2xl font-medium leading-snug text-on-anchor">
                    {tContact('primaryClinicTitle')}
                  </h2>
                </div>

                <ul className="space-y-4 text-sm text-on-anchor-muted">
                  <li className="flex items-start gap-3">
                    <MapPin
                      className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold text-on-anchor">{clinicName}</p>
                      <p className="mt-0.5 text-on-anchor/82">{fullAddress}</p>
                    </div>
                  </li>
                  <li className="flex items-center gap-3">
                    <Clock className="h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                    <span className="tabular-nums">
                      {tHome('scheduleWeekdayRule')}:{' '}
                      <strong className="font-mono font-medium text-on-anchor">
                        {config.primaryClinic.weekdayHours}
                      </strong>
                    </span>
                  </li>
                  <li className="flex items-center gap-3">
                    <Phone className="h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                    <a
                      href={config.primaryClinic.phoneHref}
                      className="font-mono font-medium text-on-anchor transition-colors hover:text-accent-warm-border tabular-nums"
                    >
                      {config.primaryClinic.phoneDisplay}
                    </a>
                  </li>
                  <li className="flex items-center gap-3">
                    <Mail className="h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                    <a
                      href={`mailto:${config.primaryClinic.email}`}
                      className="text-on-anchor transition-colors hover:text-accent-warm-border"
                    >
                      {config.primaryClinic.email}
                    </a>
                  </li>
                </ul>

                <div className="space-y-3 pt-1">
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <Button
                      asChild
                      variant="inverse"
                      className="flex-1 border border-accent-warm-border/70 bg-canvas text-cinema hover:bg-accent-warm-subtle"
                    >
                      <a href={config.primaryClinic.phoneHref}>
                        <Phone className="h-4 w-4" aria-hidden="true" />
                        {tContact('callClinic')}
                      </a>
                    </Button>
                    <Button
                      asChild
                      variant="inverse-outline"
                      className="flex-1 border-on-anchor/30 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:border-accent-warm/70 hover:bg-on-anchor/18"
                    >
                      <a href={config.socials.whatsapp} target="_blank" rel="noopener noreferrer">
                        <MessageCircle className="h-4 w-4 text-accent-warm" aria-hidden="true" />
                        {tContact('whatsappClinic')}
                      </a>
                    </Button>
                  </div>

                  <Button
                    asChild
                    variant="inverse-outline"
                    className="w-full border-on-anchor/25 bg-on-anchor/8 text-on-anchor hover:border-accent-warm/70 hover:bg-on-anchor/16"
                    data-testid="contact-add-vcard-btn"
                  >
                    <a href="/api/clinic/vcard" download="dr-perviz-dadasov.vcf">
                      <UserPlus className="h-4 w-4 text-accent-warm" aria-hidden="true" />
                      {tContact('addToContacts')}
                    </a>
                  </Button>
                </div>

                <div className="space-y-3 border-t border-on-anchor/15 pt-5">
                  <p className="text-xs font-medium text-on-anchor-muted">
                    {tContact('socialsHeading')}
                  </p>
                  <SocialLinks socials={config.socials} variant="dark" />
                </div>

                <a
                  href={directionsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-accent-warm-border transition-colors hover:text-on-anchor hover:underline"
                >
                  {tContact('getDirections')}
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </EditorialReveal>

            <EditorialReveal direction="fromRight" delay={0.08} className="lg:col-span-7">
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
            </EditorialReveal>
          </div>
        </div>
      </section>

      {config.features.enableRegionalSchedule && (
        <section
          id="regional"
          className="scroll-mt-24 border-t border-[var(--border-subtle)]/80 bg-canvas py-14 lg:py-20"
        >
          <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
            <EditorialReveal direction="fromLeft" className="max-w-3xl space-y-2.5">
              <h2 className="type-h2">{tContact('regionalScheduleTitle')}</h2>
              <p className="text-sm leading-relaxed text-ink-secondary sm:text-base">
                {tContact('regionalFallbackNote')}
              </p>
            </EditorialReveal>

            <EditorialReveal direction="fromBottom" delay={0.08}>
              <RegionalCityCards
                locale={locale}
                visits={options.upcomingRegionalVisits}
                ctaLabel={tNav('book')}
                followingLabel={tHome('scheduleFollowingDate')}
                noDateLabel={tHome('scheduleNoDate')}
                turnstileSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
                devBypassTurnstile={devBypassTurnstile}
              />
            </EditorialReveal>
          </div>
        </section>
      )}
    </>
  );
}
