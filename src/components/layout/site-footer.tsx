import { Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import NextLink from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { SiteConfig } from '@/modules/site-config';
import { SocialLinks } from './social-links';

export async function SiteFooter({ locale, config }: { locale: Locale; config: SiteConfig }) {
  const tNav = await getTranslations({ locale, namespace: 'nav' });
  const tFooter = await getTranslations({ locale, namespace: 'footer' });
  const tDisclaimer = await getTranslations({ locale, namespace: 'disclaimer' });

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const mission = resolveLocalized(config.doctor.mission, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const addressLine = resolveLocalized(config.primaryClinic.addressLine, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);
  const disclaimer = resolveLocalized(config.disclaimers.publicMedical, locale);

  const sitemapLinks = [
    { href: '/', label: tNav('home') },
    { href: '/about', label: tNav('about') },
    { href: '/specialties', label: tNav('specialties') },
    ...(config.features.enableBeforeAfter ? [{ href: '/cases', label: tNav('cases') }] : []),
    { href: '/guides', label: tNav('guides') },
    { href: '/contact', label: tNav('contact') },
    { href: '/book', label: tNav('book') },
    { href: '/privacy', label: tNav('privacy') },
  ];

  return (
    <footer className="border-t border-on-anchor/15 bg-anchor pb-20 text-on-anchor md:pb-0">
      <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 pb-3 sm:px-6 lg:px-8 lg:pt-6 lg:pb-3">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Practice identity + concise Mission */}
          <div className="space-y-1.5 lg:col-span-4">
            <p className="font-serif text-lg font-medium text-on-anchor">{doctorName}</p>
            <p className="text-xs font-medium text-on-anchor-muted">{doctorTitle}</p>
            <p className="max-w-md pt-0.5 text-xs leading-relaxed text-on-anchor-muted/90">
              {mission}
            </p>
          </div>

          {/* Column 2: Sitemap links (compact 2-column grid) */}
          <div className="space-y-1.5 lg:col-span-3">
            <h2 className="text-sm font-semibold text-on-anchor">{tFooter('navigationHeading')}</h2>
            <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-[13px]">
              {sitemapLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-block py-0.5 text-on-anchor-muted transition-colors hover:text-on-anchor focus-visible:outline-on-anchor"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Clinic hours */}
          <div className="space-y-1.5 lg:col-span-2">
            <h2 className="text-sm font-semibold text-on-anchor">{tFooter('hoursHeading')}</h2>
            <ul className="space-y-1 text-[13px] text-on-anchor-muted tabular-nums">
              <li className="flex items-start gap-2">
                <Clock
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-on-anchor-muted"
                  aria-hidden="true"
                />
                <div>
                  <p className="font-medium leading-snug text-on-anchor">
                    {tFooter('weekdayHoursLabel')}
                  </p>
                  <p className="font-mono text-xs text-on-anchor-muted">
                    {config.primaryClinic.weekdayHours} · {city}
                  </p>
                </div>
              </li>
              {config.features.enableRegionalSchedule && (
                <>
                  <li className="pl-5.5">
                    <p className="font-medium leading-snug text-on-anchor">
                      {tFooter('saturdayLabel')}
                    </p>
                    <p className="text-xs text-on-anchor-muted">
                      {resolveLocalized(config.regionalSummary.saturdayCities, locale).replace(
                        ', ',
                        ' — '
                      )}
                    </p>
                  </li>
                  <li className="pl-5.5">
                    <p className="font-medium leading-snug text-on-anchor">
                      {tFooter('sundayLabel')}
                    </p>
                    <p className="text-xs text-on-anchor-muted">
                      {resolveLocalized(config.regionalSummary.sundayCities, locale).replace(
                        ', ',
                        ' — '
                      )}
                    </p>
                  </li>
                </>
              )}
            </ul>
          </div>

          {/* Column 4: Contact, Address & 5 Social Icons */}
          <div className="space-y-1.5 lg:col-span-3">
            <h2 className="text-sm font-semibold text-on-anchor">{tFooter('contactHeading')}</h2>
            <ul className="space-y-1 text-[13px] text-on-anchor-muted">
              <li className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 shrink-0 text-on-anchor-muted" aria-hidden="true" />
                <a
                  href={config.primaryClinic.phoneHref}
                  className="font-mono font-medium text-on-anchor transition-colors hover:text-on-anchor-muted focus-visible:outline-on-anchor tabular-nums"
                >
                  {config.primaryClinic.phoneDisplay}
                </a>
              </li>
              <li className="flex items-start gap-2">
                <MapPin
                  className="mt-0.5 h-3.5 w-3.5 shrink-0 text-on-anchor-muted"
                  aria-hidden="true"
                />
                <div className="space-y-0.5">
                  <p className="leading-snug">
                    {clinicName}, {addressLine}, {city}
                  </p>
                  <a
                    href={config.primaryClinic.mapDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-on-anchor underline-offset-4 hover:underline focus-visible:outline-on-anchor"
                  >
                    {tFooter('mapLink')}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 shrink-0 text-on-anchor-muted" aria-hidden="true" />
                <a
                  href={`mailto:${config.primaryClinic.email}`}
                  className="transition-colors hover:text-on-anchor focus-visible:outline-on-anchor"
                >
                  {config.primaryClinic.email}
                </a>
              </li>
            </ul>

            <div className="pt-0.5">
              <SocialLinks socials={config.socials} size="sm" variant="dark" />
            </div>
          </div>
        </div>

        <div className="mt-4 space-y-1 border-t border-on-anchor/15 pt-3 text-xs text-on-anchor-muted">
          <p className="leading-relaxed">
            <span className="font-medium text-on-anchor">{tDisclaimer('label')}:</span> {disclaimer}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 md:pr-14">
            <p>{tFooter('rights', { year: new Date().getFullYear(), doctorName })}</p>
            <div className="flex items-center gap-4">
              <Link
                href="/status"
                className="text-on-anchor-muted transition-colors hover:text-on-anchor focus-visible:outline-on-anchor"
              >
                {tFooter('checkStatus')}
              </Link>
              <NextLink
                href="/clinician"
                prefetch={false}
                className="text-on-anchor-muted transition-colors hover:text-on-anchor focus-visible:outline-on-anchor"
              >
                {tFooter('clinicianLogin')}
              </NextLink>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
