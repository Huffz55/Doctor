import { Mail, MapPin, Phone } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { SiteConfig } from '@/modules/site-config';

export async function SiteFooter({ locale, config }: { locale: Locale; config: SiteConfig }) {
  const tNav = await getTranslations({ locale, namespace: 'nav' });
  const tFooter = await getTranslations({ locale, namespace: 'footer' });
  const tHome = await getTranslations({ locale, namespace: 'home' });

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const addressLine = resolveLocalized(config.primaryClinic.addressLine, locale);
  const district = resolveLocalized(config.primaryClinic.district, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);
  const disclaimer = resolveLocalized(config.disclaimers.publicMedical, locale);

  return (
    <footer className="border-t border-hairline bg-canvas pb-24 pt-14 md:pb-12">
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-4 md:col-span-5">
            <p className="font-serif text-xl font-medium text-ink">{doctorName}</p>
            <p className="text-sm leading-relaxed text-ink-secondary">
              {resolveLocalized(config.doctor.title, locale)}
            </p>
            <p className="max-w-prose text-xs leading-relaxed text-ink-muted">{disclaimer}</p>
          </div>

          <div className="space-y-3 md:col-span-3">
            <h2 className="text-sm font-semibold text-ink">{tFooter('navigationHeading')}</h2>
            <ul className="space-y-1 text-sm">
              <li>
                <Link
                  href="/about"
                  className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                >
                  {tNav('about')}
                </Link>
              </li>
              <li>
                <Link
                  href="/specialties"
                  className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                >
                  {tNav('specialties')}
                </Link>
              </li>
              {config.features.enableBeforeAfter && (
                <li>
                  <Link
                    href="/cases"
                    className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                  >
                    {tNav('cases')}
                  </Link>
                </li>
              )}
              <li>
                <Link
                  href="/guides"
                  className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                >
                  {tNav('guides')}
                </Link>
              </li>
              <li>
                <Link
                  href="/contact"
                  className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                >
                  {tNav('contact')}
                </Link>
              </li>
              <li>
                <Link
                  href="/book"
                  className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                >
                  {tNav('book')}
                </Link>
              </li>
              <li>
                <Link
                  href="/intake"
                  className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                >
                  {tNav('intake')}
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="inline-block py-1 text-ink-secondary transition-colors hover:text-primary"
                >
                  {tNav('privacy')}
                </Link>
              </li>
            </ul>
          </div>

          <div className="space-y-3 md:col-span-4">
            <h2 className="text-sm font-semibold text-ink">{tFooter('contactHeading')}</h2>
            <ul className="space-y-2.5 text-sm text-ink-secondary">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>
                  {clinicName} — {addressLine}, {city}, {district},{' '}
                  {config.primaryClinic.postalCode}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-primary" />
                <a
                  href={config.primaryClinic.phoneHref}
                  className="font-mono text-ink transition-colors hover:text-primary tabular-nums"
                >
                  {config.primaryClinic.phoneDisplay}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-primary" />
                <a
                  href={`mailto:${config.primaryClinic.email}`}
                  className="transition-colors hover:text-primary"
                >
                  {config.primaryClinic.email}
                </a>
              </li>
            </ul>
            <div className="space-y-1 border-t border-hairline pt-3 text-xs text-ink-muted tabular-nums">
              <p>
                {tHome('scheduleWeekdayRule')}: {config.primaryClinic.weekdayHours} ({city})
              </p>
              {config.features.enableRegionalSchedule && (
                <>
                  <p>
                    {tHome('scheduleSaturdayLabel')}:{' '}
                    {resolveLocalized(config.regionalSummary.saturdayCities, locale)}
                  </p>
                  <p>
                    {tHome('scheduleSundayLabel')}:{' '}
                    {resolveLocalized(config.regionalSummary.sundayCities, locale)}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-hairline pt-6 text-xs text-ink-muted">
          {tFooter('rights', { year: new Date().getFullYear(), doctorName })}
        </div>
      </div>
    </footer>
  );
}
