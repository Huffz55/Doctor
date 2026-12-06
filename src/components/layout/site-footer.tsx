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
    <footer className="border-t border-hairline bg-canvas pb-24 pt-14 md:pb-12">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-12">
          {/* Column 1: Practice identity + concise Mission */}
          <div className="space-y-3.5 lg:col-span-4">
            <p className="font-serif text-xl font-medium text-ink">{doctorName}</p>
            <p className="text-sm font-medium text-primary">{doctorTitle}</p>
            <p className="max-w-prose text-xs leading-relaxed text-ink-secondary">{mission}</p>
          </div>

          {/* Column 2: Sitemap links */}
          <div className="space-y-3 lg:col-span-2">
            <h2 className="text-sm font-semibold text-ink">{tFooter('navigationHeading')}</h2>
            <ul className="space-y-1 text-sm">
              {sitemapLinks.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Clinic hours */}
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-sm font-semibold text-ink">{tFooter('hoursHeading')}</h2>
            <ul className="space-y-2.5 text-sm text-ink-secondary tabular-nums">
              <li className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-medium text-ink">{tFooter('weekdayHoursLabel')}</p>
                  <p className="font-mono text-xs text-ink-secondary">
                    {config.primaryClinic.weekdayHours} · {city}
                  </p>
                </div>
              </li>
              {config.features.enableRegionalSchedule && (
                <>
                  <li className="pl-6">
                    <p className="font-medium text-ink">{tFooter('saturdayLabel')}</p>
                    <p className="text-xs text-ink-secondary">
                      {resolveLocalized(config.regionalSummary.saturdayCities, locale).replace(
                        ', ',
                        ' — '
                      )}
                    </p>
                  </li>
                  <li className="pl-6">
                    <p className="font-medium text-ink">{tFooter('sundayLabel')}</p>
                    <p className="text-xs text-ink-secondary">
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
          <div className="space-y-3 lg:col-span-3">
            <h2 className="text-sm font-semibold text-ink">{tFooter('contactHeading')}</h2>
            <ul className="space-y-2.5 text-sm text-ink-secondary">
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <a
                  href={config.primaryClinic.phoneHref}
                  className="font-mono font-medium text-ink transition-colors hover:text-primary tabular-nums"
                >
                  {config.primaryClinic.phoneDisplay}
                </a>
              </li>
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div className="space-y-1">
                  <p>
                    {clinicName}, {addressLine}, {city}
                  </p>
                  <a
                    href={config.primaryClinic.mapDirectionsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    {tFooter('mapLink')}
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                </div>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <a
                  href={`mailto:${config.primaryClinic.email}`}
                  className="transition-colors hover:text-primary"
                >
                  {config.primaryClinic.email}
                </a>
              </li>
            </ul>

            <div className="pt-1">
              <SocialLinks socials={config.socials} size="sm" />
            </div>
          </div>
        </div>

        <div className="mt-10 space-y-2 border-t border-hairline pt-6 text-xs text-ink-muted">
          <p className="max-w-3xl leading-relaxed">
            <span className="font-medium text-ink-secondary">{tDisclaimer('label')}:</span>{' '}
            {disclaimer}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 md:pr-14">
            <p>{tFooter('rights', { year: new Date().getFullYear(), doctorName })}</p>
            <NextLink
              href="/clinician"
              prefetch={false}
              className="text-ink-muted transition-colors hover:text-primary"
            >
              {tFooter('clinicianLogin')}
            </NextLink>
          </div>
        </div>
      </div>
    </footer>
  );
}
