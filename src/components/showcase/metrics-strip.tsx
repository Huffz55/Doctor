import { getTranslations } from 'next-intl/server';
import { AnchorBand } from '@/components/layout/surface-band';
import { AnimatedMetricValue } from '@/components/motion/editorial-reveal';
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
      target: experienceYears,
      suffix: t('experienceSuffix'),
      label: t('experienceLabel'),
    },
    {
      key: 'specialties',
      target: specialtyCount,
      suffix: t('specialtiesSuffix'),
      label: t('specialtiesLabel'),
    },
    {
      key: 'locations',
      target: 4,
      suffix: t('regionsSuffix'),
      label: t('locationsLabel'),
    },
    {
      key: 'privacy',
      target: 100,
      suffix: t('privacySuffix'),
      label: t('membershipLabel'),
    },
  ];

  if (embedded) {
    return (
      <div
        id="authority-metrics"
        data-testid="hero-metrics-bar"
        aria-label={t('label')}
        className="hero-glass-plinth flex h-full w-full overflow-hidden rounded-2xl text-on-anchor"
      >
        <dl className="grid h-full w-full grid-cols-2">
          {metrics.map((metric, index) => (
            <div
              key={metric.key}
              data-testid={`hero-metric-card-${metric.key}`}
              className={[
                'hero-metric-glass flex flex-col justify-center gap-1.5 px-4 py-4 sm:px-6 sm:py-5',
                index % 2 === 1 ? 'border-l border-white/15' : '',
                index >= 2 ? 'border-t border-white/15' : '',
              ].join(' ')}
            >
              <dd className="order-1 font-serif text-[1.4rem] font-medium leading-none tracking-[-0.02em] text-on-anchor tabular-nums sm:text-[1.7rem] xl:text-[1.9rem]">
                <AnimatedMetricValue target={metric.target} suffix={metric.suffix} />
              </dd>
              <dt className="order-2 text-xs leading-snug text-on-anchor/80">{metric.label}</dt>
            </div>
          ))}
        </dl>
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
      <dl className="grid grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <div
            key={metric.key}
            className={[
              'flex flex-col gap-0.5 px-3 py-2.5 lg:px-7 lg:py-0.5',
              index % 2 === 1 ? 'border-l border-on-anchor/15' : '',
              index >= 2 ? 'border-t border-on-anchor/15 lg:border-t-0' : '',
              index > 0 ? 'lg:border-l lg:border-on-anchor/15' : 'lg:pl-0',
            ].join(' ')}
          >
            <dd className="order-1 font-serif text-[1.45rem] font-medium leading-none tracking-[-0.01em] text-on-anchor sm:text-[1.65rem] xl:text-[1.8rem]">
              <AnimatedMetricValue target={metric.target} suffix={metric.suffix} />
            </dd>
            <dt className="order-2 text-[11px] leading-snug text-on-anchor-muted sm:text-xs">
              {metric.label}
            </dt>
          </div>
        ))}
      </dl>
    </AnchorBand>
  );
}
