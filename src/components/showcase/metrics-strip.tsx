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
        className="relative z-10 w-full pb-4 pt-1 text-on-anchor sm:pb-5 lg:pb-6"
      >
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <dl className="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4 lg:gap-4">
            {metrics.map((metric) => (
              <div
                key={metric.key}
                data-testid={`hero-metric-card-${metric.key}`}
                className="flex flex-col gap-1 rounded-xl border border-white/20 bg-white/10 px-4 py-3 backdrop-blur-md shadow-[0_12px_32px_-16px_rgba(4,16,26,0.45)] transition-[transform,border-color,background-color] duration-300 hover:-translate-y-0.5 hover:border-white/35 hover:bg-white/15 lg:px-5 lg:py-3.5"
              >
                <dd className="order-1 font-serif text-[1.35rem] font-medium leading-none tracking-[-0.015em] text-on-anchor sm:text-[1.55rem] xl:text-[1.7rem]">
                  <AnimatedMetricValue target={metric.target} suffix={metric.suffix} />
                </dd>
                <dt className="order-2 text-xs leading-snug text-on-anchor/85">{metric.label}</dt>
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
