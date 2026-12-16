import { ArrowUpRight, Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import NextLink from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { SiteConfig } from '@/modules/site-config';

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

  const channelCards = [
    {
      key: 'whatsapp',
      title: 'WhatsApp',
      subtitle: tFooter('channelWhatsappSub'),
      href: config.socials.whatsapp,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[17px] w-[17px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M21 11.5a8.5 8.5 0 0 1-12.56 7.47L3 20.5l1.53-5.22A8.5 8.5 0 1 1 21 11.5Z" />
          <path d="M9.5 9.2c.2-.5.5-.5.8-.5h.5c.2 0 .4.1.5.4l.7 1.6c.1.2.1.4 0 .6l-.4.5c-.1.2-.2.3 0 .6.4.7 1.1 1.4 1.9 1.8.2.1.4.1.6-.1l.5-.5c.2-.2.4-.2.6-.1l1.5.7c.2.1.4.3.4.5v.5c0 .4-.4.9-.9 1.1-.6.2-1.9.3-3.6-.5-1.9-.9-3.3-2.5-4.1-4.2-.7-1.4-.5-2.6-.3-3.1Z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      title: 'Instagram',
      subtitle: tFooter('channelInstagramSub'),
      href: config.socials.instagram,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[17px] w-[17px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      ),
    },
    {
      key: 'tiktok',
      title: 'TikTok',
      subtitle: tFooter('channelTiktokSub'),
      href: config.socials.tiktok,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[17px] w-[17px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M9 12a4 4 0 1 0 4 4V4a5 5 0 0 0 5 5" />
        </svg>
      ),
    },
    {
      key: 'youtube',
      title: 'YouTube',
      subtitle: tFooter('channelYoutubeSub'),
      href: config.socials.youtube,
      icon: (
        <svg
          viewBox="0 0 24 24"
          className="h-[17px] w-[17px]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19.1c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.43z" />
          <polygon
            points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      ),
    },
  ];

  return (
    <footer className="border-t border-on-anchor/15 bg-anchor pb-20 text-on-anchor md:pb-0">
      <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 pb-3 sm:px-6 lg:px-8 lg:pt-7 lg:pb-3">
        {/* Top Direct Channel Strip */}
        <div
          data-testid="footer-channel-cards"
          aria-label={tFooter('channelsLabel')}
          className="mb-6 grid grid-cols-2 gap-2.5 border-b border-on-anchor/10 pb-6 sm:gap-3 lg:grid-cols-4"
        >
          {channelCards.map((channel) => (
            <a
              key={channel.key}
              href={channel.href}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex min-w-0 items-center justify-between gap-2.5 rounded-xl border border-on-anchor/10 bg-on-anchor/[0.06] px-3 py-3 transition-all duration-200 hover:border-on-anchor/20 hover:bg-on-anchor/[0.11] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-anchor sm:px-3.5"
            >
              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
                <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-on-anchor/12 bg-on-anchor/[0.06] text-on-anchor transition-colors group-hover:border-on-anchor/25 sm:h-9 sm:w-9">
                  {channel.icon}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium leading-tight text-on-anchor sm:text-sm">
                    {channel.title}
                  </p>
                  <p
                    title={channel.subtitle}
                    className="mt-0.5 truncate text-[11px] leading-snug text-on-anchor-muted sm:text-xs"
                  >
                    {channel.subtitle}
                  </p>
                </div>
              </div>
              <ArrowUpRight
                className="h-3.5 w-3.5 shrink-0 text-on-anchor-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-on-anchor"
                aria-hidden="true"
              />
            </a>
          ))}
        </div>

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
              <li className="flex items-center gap-2">
                <svg
                  viewBox="0 0 24 24"
                  className="h-3.5 w-3.5 shrink-0 text-on-anchor-muted"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
                </svg>
                <a
                  href={config.socials.facebook}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 transition-colors hover:text-on-anchor focus-visible:outline-on-anchor"
                >
                  <span>Facebook</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </li>
            </ul>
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
