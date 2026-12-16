import { ArrowRight, Calendar } from 'lucide-react';
import { RegionalWaitlistTrigger } from '@/components/forms/regional-waitlist-modal';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import {
  formatHumanDate,
  getCalendarBadgeParts,
  getRegionalWeekdayLabel,
} from '@/lib/i18n/format-date';
import type { RegionalVisitSummaryDTO } from '@/modules/clinical-cms';

interface RegionalCityMeta {
  slug: 'lenkeran' | 'seki' | 'gence' | 'salyan';
  weekday: 'saturday' | 'sunday';
  fallbackCity: Record<Locale, string>;
}

const REGIONAL_CITIES: readonly RegionalCityMeta[] = [
  {
    slug: 'lenkeran',
    weekday: 'saturday',
    fallbackCity: { az: 'Lənkəran', ru: 'Лянкяран', en: 'Lənkəran' },
  },
  {
    slug: 'seki',
    weekday: 'saturday',
    fallbackCity: { az: 'Şəki', ru: 'Шеки', en: 'Şəki' },
  },
  {
    slug: 'gence',
    weekday: 'sunday',
    fallbackCity: { az: 'Gəncə', ru: 'Гянджа', en: 'Gəncə' },
  },
  {
    slug: 'salyan',
    weekday: 'sunday',
    fallbackCity: { az: 'Salyan', ru: 'Сальян', en: 'Salyan' },
  },
];

interface RegionalCityCardsProps {
  locale: Locale;
  visits: RegionalVisitSummaryDTO[];
  ctaLabel: string;
  followingLabel: string;
  noDateLabel: string;
  turnstileSiteKey?: string;
  devBypassTurnstile?: boolean;
}

export function RegionalCityCards({
  locale,
  visits,
  ctaLabel,
  followingLabel,
  noDateLabel,
  turnstileSiteKey = '',
  devBypassTurnstile = false,
}: RegionalCityCardsProps) {
  const visitsBySlug = new Map<string, RegionalVisitSummaryDTO[]>();
  for (const visit of visits) {
    const bucket = visitsBySlug.get(visit.locationSlug) ?? [];
    bucket.push(visit);
    visitsBySlug.set(visit.locationSlug, bucket);
  }

  return (
    <div
      className="grid grid-cols-1 border-b border-hairline sm:grid-cols-2"
      data-testid="regional-city-cards"
    >
      {REGIONAL_CITIES.map((meta, index) => {
        const cityVisits = visitsBySlug.get(meta.slug) ?? [];
        const firstVisit = cityVisits[0] ?? null;
        const secondVisit = cityVisits[1] ?? null;
        const cityName = firstVisit?.city ?? meta.fallbackCity[locale];
        const weekdayLabel = getRegionalWeekdayLabel(meta.weekday, locale);
        const badgeParts = firstVisit ? getCalendarBadgeParts(firstVisit.visitDate, locale) : null;
        const bookHref = firstVisit
          ? `/book?type=regional&location=${meta.slug}&date=${firstVisit.visitDate}`
          : `/book?type=regional&location=${meta.slug}`;

        return (
          <div
            key={meta.slug}
            className={[
              'flex flex-col justify-between gap-5 border-t border-hairline py-6 transition-colors',
              index % 2 === 1 ? 'sm:border-l sm:pl-7' : 'sm:pr-7',
            ].join(' ')}
          >
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-serif text-2xl font-medium leading-tight text-ink">
                    {cityName}
                  </h3>
                  <p className="mt-1 font-mono text-xs font-medium tracking-wide text-accent-warm-ink">
                    {weekdayLabel}
                  </p>
                </div>

                {badgeParts ? (
                  <div
                    data-testid={`regional-date-badge-${meta.slug}`}
                    aria-hidden="true"
                    className="flex w-[56px] shrink-0 flex-col items-center justify-center rounded-lg border border-primary-border bg-surface-elevated px-2 py-2 text-center shadow-[0_6px_16px_-12px_rgba(9,34,53,0.22)]"
                  >
                    <span className="font-serif text-[22px] font-semibold leading-none tracking-tight text-cinema tabular-nums">
                      {badgeParts.day}
                    </span>
                    <span className="mt-1.5 w-full border-t border-hairline pt-1 text-[10px] font-semibold leading-none tracking-[0.12em] text-primary uppercase">
                      {badgeParts.monthShort}
                    </span>
                  </div>
                ) : (
                  <div
                    data-testid={`regional-date-badge-${meta.slug}`}
                    aria-hidden="true"
                    className="flex h-[54px] w-[56px] shrink-0 items-center justify-center rounded-lg border border-hairline bg-surface-subtle text-ink-muted"
                  >
                    <Calendar className="h-4 w-4" />
                  </div>
                )}
              </div>

              {firstVisit ? (
                <div className="space-y-1.5">
                  <p className="text-sm font-medium text-ink tabular-nums">
                    {formatHumanDate(firstVisit.visitDate, locale)} ·{' '}
                    <span className="font-mono text-xs text-ink-secondary sm:text-sm">
                      {firstVisit.startTime}–{firstVisit.endTime}
                    </span>
                  </p>
                  {secondVisit && (
                    <p className="text-xs text-ink-muted tabular-nums">
                      {followingLabel}: {formatHumanDate(secondVisit.visitDate, locale)} ·{' '}
                      <span className="font-mono">
                        {secondVisit.startTime}–{secondVisit.endTime}
                      </span>
                    </p>
                  )}
                </div>
              ) : (
                <p className="text-sm text-ink-secondary">{noDateLabel}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Link
                href={bookHref}
                className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 transition-colors hover:text-primary-hover hover:underline"
              >
                <span>{ctaLabel}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <RegionalWaitlistTrigger
                citySlug={meta.slug}
                cityName={cityName}
                locale={locale}
                turnstileSiteKey={turnstileSiteKey}
                devBypassTurnstile={devBypassTurnstile}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
