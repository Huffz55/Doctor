import { ArrowRight, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';
import { getPublicEnv, getServerEnv } from '@/lib/env';
import { resolveLocalized } from '@/lib/i18n/localize';
import type { HomeShowcaseDTO } from '@/modules/clinical-cms';
import type { SiteConfig } from '@/modules/site-config';
import { RegionalCityCards } from './regional-city-cards';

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
  const publicEnv = getPublicEnv();
  const serverEnv = getServerEnv();
  const devBypassTurnstile = serverEnv.NODE_ENV !== 'production' && serverEnv.TURNSTILE_BYPASS_DEV;
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const addressLine = resolveLocalized(config.primaryClinic.addressLine, locale);
  const city = resolveLocalized(config.primaryClinic.city, locale);
  const district = resolveLocalized(config.primaryClinic.district, locale);

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl space-y-3">
          <h2 className="type-h2">{t('scheduleTitle')}</h2>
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

      <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
        <EditorialReveal direction="fromLeft" className="lg:col-span-5">
          <div className="space-y-5 rounded-xl bg-cinema p-7 text-on-anchor shadow-[0_24px_56px_-28px_rgba(9,34,53,0.45)] sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.08em] text-accent-warm-border uppercase">
              <MapPin className="h-4 w-4 text-accent-warm" aria-hidden="true" />
              <span>{t('schedulePrimaryLabel')}</span>
            </div>
            <h3 className="font-serif text-2xl font-medium leading-snug text-on-anchor">
              {clinicName}
            </h3>
            <p className="text-sm leading-relaxed text-on-anchor-muted">
              {addressLine}, {city}, {district}, {config.primaryClinic.postalCode}
            </p>
            <div className="space-y-3 border-t border-on-anchor/15 pt-5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <span className="text-on-anchor-muted">{t('scheduleWeekdayRule')}</span>
                <span className="font-mono font-medium text-on-anchor tabular-nums">
                  {schedule.weekdayHours}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-on-anchor/12 pt-3">
                <span className="text-on-anchor-muted">{t('scheduleSaturdayLabel')}</span>
                <span className="font-medium text-accent-warm-border">
                  {schedule.saturdayCities}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4 border-t border-on-anchor/12 pt-3">
                <span className="text-on-anchor-muted">{t('scheduleSundayLabel')}</span>
                <span className="font-medium text-accent-warm-border">{schedule.sundayCities}</span>
              </div>
            </div>
          </div>
        </EditorialReveal>

        <EditorialReveal direction="fromRight" delay={0.1} className="lg:col-span-7">
          <RegionalCityCards
            locale={locale}
            visits={schedule.upcomingRegionalVisits}
            ctaLabel={t('ctaPrimary')}
            followingLabel={t('scheduleFollowingDate')}
            noDateLabel={t('scheduleNoDate')}
            turnstileSiteKey={publicEnv.NEXT_PUBLIC_TURNSTILE_SITE_KEY}
            devBypassTurnstile={devBypassTurnstile}
          />
        </EditorialReveal>
      </div>
    </div>
  );
}
