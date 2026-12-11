import { ArrowRight, Calendar } from 'lucide-react';
import { RegionalWaitlistTrigger } from '@/components/forms/regional-waitlist-modal';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { formatHumanDate, getRegionalWeekdayLabel } from '@/lib/i18n/format-date';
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
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-serif text-2xl font-medium text-ink">{cityName}</h3>
                <span className="font-mono text-xs font-medium tracking-wide text-accent-warm-ink">
                  {weekdayLabel}
                </span>
              </div>

              {firstVisit ? (
                <div className="space-y-1.5">
                  <p className="flex items-center gap-2 text-sm font-medium text-ink">
                    <Calendar className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span className="tabular-nums">
                      {formatHumanDate(firstVisit.visitDate, locale)} ·{' '}
                      <span className="font-mono text-xs sm:text-sm">
                        {firstVisit.startTime}–{firstVisit.endTime}
                      </span>
                    </span>
                  </p>
                  {secondVisit && (
                    <p className="pl-6 text-xs text-ink-muted tabular-nums">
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
