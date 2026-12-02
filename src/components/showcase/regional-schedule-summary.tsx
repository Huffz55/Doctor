import { ArrowRight, Calendar, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { HomeShowcaseDTO } from '@/modules/clinical-cms';
import type { SiteConfig } from '@/modules/site-config';

interface RegionalScheduleSummaryProps {
  locale: Locale;
  config: SiteConfig;
  schedule: HomeShowcaseDTO['schedule'];
}

export async function RegionalScheduleSummary({
  locale,
  config,
  schedule,
}: RegionalScheduleSummaryProps) {
  const t = await getTranslations({ locale, namespace: 'home' });
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const addressLine = resolveLocalized(config.primaryClinic.addressLine, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);
  const district = resolveLocalized(config.primaryClinic.district, locale);

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.015em] text-ink md:text-[2.125rem]">
            {t('scheduleTitle')}
          </h2>
          <p className="text-base leading-relaxed text-ink-secondary">{t('scheduleSubtitle')}</p>
        </div>
        <Link
          href="/contact"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
        >
          {t('scheduleFullCalendar')}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 lg:col-span-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-primary">
            <MapPin className="h-4 w-4" aria-hidden="true" />
            <span>{t('schedulePrimaryLabel')}</span>
          </div>
          <h3 className="font-serif text-xl font-medium text-ink">{clinicName}</h3>
          <p className="text-sm leading-relaxed text-ink-secondary">
            {addressLine}, {city}, {district}, {config.primaryClinic.postalCode}
          </p>
          <div className="flex items-center justify-between border-t border-hairline pt-4 text-sm">
            <span className="text-ink-secondary">{t('scheduleWeekdayRule')}</span>
            <span className="font-mono font-medium text-ink tabular-nums">
              {schedule.weekdayHours}
            </span>
          </div>
          <div className="flex items-center justify-between border-t border-hairline pt-3 text-sm">
            <span className="text-ink-secondary">{t('scheduleSaturdayLabel')}</span>
            <span className="font-medium text-ink">{schedule.saturdayCities}</span>
          </div>
          <div className="flex items-center justify-between border-t border-hairline pt-3 text-sm">
            <span className="text-ink-secondary">{t('scheduleSundayLabel')}</span>
            <span className="font-medium text-ink">{schedule.sundayCities}</span>
          </div>
        </div>

        <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas lg:col-span-7">
          {schedule.upcomingRegionalVisits.map((visit) => (
            <div
              key={visit.id}
              className="flex flex-col justify-between gap-3 p-5 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-medium text-ink">{visit.city}</p>
                  <p className="text-sm text-ink-secondary">{visit.locationName}</p>
                </div>
              </div>
              <div className="flex items-center justify-between gap-4 sm:justify-end">
                <div className="text-left sm:text-right">
                  <p className="font-mono text-sm font-medium text-ink tabular-nums">
                    {visit.visitDate}
                  </p>
                  <p className="font-mono text-xs text-ink-muted tabular-nums">
                    {visit.startTime}–{visit.endTime}
                  </p>
                </div>
                <Link
                  href={`/book?type=regional&location=${visit.locationSlug}&date=${visit.visitDate}`}
                  className="inline-flex min-h-[40px] items-center rounded-[var(--radius-md)] border border-border-strong px-3 text-xs font-medium text-primary transition-colors hover:border-primary hover:bg-primary-subtle"
                >
                  {t('ctaPrimary')}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
