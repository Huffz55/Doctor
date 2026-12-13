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
        className="relative z-10 w-full border-t border-on-anchor/18 bg-cinema/72 text-on-anchor backdrop-blur-md"
      >
        <div className="mx-auto w-full max-w-[1280px] px-4 py-3.5 sm:px-6 lg:px-8 lg:py-4">
          <dl className="grid grid-cols-2 lg:grid-cols-4">
            {metrics.map((metric, index) => (
              <div
                key={metric.key}
                className={[
                  'flex flex-col gap-0.5 px-3 py-2 lg:px-7 lg:py-0.5',
                  index % 2 === 1 ? 'border-l border-on-anchor/15' : '',
                  index >= 2 ? 'border-t border-on-anchor/15 lg:border-t-0' : '',
                  index > 0 ? 'lg:border-l lg:border-on-anchor/15' : 'lg:pl-0',
                ].join(' ')}
              >
                <dd className="order-1 font-serif text-[1.35rem] font-medium leading-none tracking-[-0.015em] text-on-anchor sm:text-[1.55rem] xl:text-[1.7rem]">
                  <AnimatedMetricValue target={metric.target} suffix={metric.suffix} />
                </dd>
                <dt className="order-2 text-xs leading-snug text-on-anchor-muted">
                  {metric.label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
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
