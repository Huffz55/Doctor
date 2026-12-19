import { getTranslations } from 'next-intl/server';
import { AnchorBand } from '@/components/layout/surface-band';
import type { Locale } from '@/lib/db/types';

interface MetricsStripProps {
  locale: Locale;
  experienceYears: number;
  specialtyCount?: number;
  embedded?: boolean;
}

export async function MetricsStrip({
  locale,
  experienceYears,
  specialtyCount = 6,
  embedded = false,
}: MetricsStripProps) {
  const t = await getTranslations({ locale, namespace: 'metrics' });

  const metrics = [
    {
      key: 'experience',
      text: t('experience', { years: experienceYears }),
    },
    {
      key: 'specialties',
      text: t('specialties', { count: specialtyCount }),
    },
    {
      key: 'locations',
      text: t('locations'),
    },
    {
      key: 'clinics',
      text: t('clinics'),
    },
  ];

  if (embedded) {
    return (
      <div
        id="authority-metrics"
        data-testid="hero-metrics-bar"
        role="region"
        aria-label={t('label')}
        className="hero-glass-plinth w-full overflow-hidden rounded-2xl text-on-anchor"
      >
        <ul className="grid w-full grid-cols-2">
          {metrics.map((metric, index) => (
            <li
              key={metric.key}
              data-testid={`hero-metric-card-${metric.key}`}
              className={[
                'hero-metric-glass flex min-w-0 items-center px-4 py-3.5 sm:px-5 sm:py-4.5 lg:px-5 lg:py-4.5 xl:px-6 xl:py-5',
                index % 2 === 1 ? 'border-l border-on-anchor/15' : '',
                index >= 2 ? 'border-t border-on-anchor/15' : '',
              ].join(' ')}
            >
              <span className="min-w-0 text-[0.9375rem] font-medium leading-snug tracking-tight text-on-anchor tabular-nums sm:text-[1.0625rem] lg:text-[1rem] xl:text-[1.125rem]">
                {metric.text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <AnchorBand
      id="authority-metrics"
      compact
      className="border-t border-accent-warm/30 py-4 lg:py-4.5 xl:py-5"
      aria-label={t('label')}
    >
      <ul className="grid grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <li
            key={metric.key}
            className={[
              'flex min-w-0 items-center px-3 py-2.5 lg:px-7 lg:py-1',
              index % 2 === 1 ? 'border-l border-on-anchor/15' : '',
              index >= 2 ? 'border-t border-on-anchor/15 lg:border-t-0' : '',
              index > 0 ? 'lg:border-l lg:border-on-anchor/15' : 'lg:pl-0',
            ].join(' ')}
          >
            <span className="min-w-0 text-base font-medium leading-snug tracking-tight text-on-anchor tabular-nums sm:text-lg">
              {metric.text}
            </span>
          </li>
        ))}
      </ul>
    </AnchorBand>
  );
}
