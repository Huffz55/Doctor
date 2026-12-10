import { getTranslations } from 'next-intl/server';
import { AnchorBand } from '@/components/layout/surface-band';
import { AnimatedMetricValue } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';

interface MetricsStripProps {
  locale: Locale;
  experienceYears: number;
  specialtyCount: number;
}

export async function MetricsStrip({ locale, experienceYears }: MetricsStripProps) {
  const t = await getTranslations({ locale, namespace: 'metrics' });

  const metrics = [
    {
      key: 'experience',
      target: experienceYears,
      suffix: t('experienceSuffix'),
      label: t('experienceLabel'),
    },
    {
      key: 'followers',
      target: 21,
      suffix: t('followersSuffix'),
      label: t('followersLabel'),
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
              'flex flex-col gap-1 px-4 py-3.5 lg:px-8 lg:py-1',
              index % 2 === 1 ? 'border-l border-accent-warm/25' : '',
              index >= 2 ? 'border-t border-accent-warm/25 lg:border-t-0' : '',
              index > 0 ? 'lg:border-l lg:border-accent-warm/25' : 'lg:pl-0',
            ].join(' ')}
          >
            <dd className="order-1 font-serif text-[1.65rem] font-medium leading-none tracking-[-0.01em] text-on-anchor sm:text-[1.85rem]">
              <AnimatedMetricValue target={metric.target} suffix={metric.suffix} />
            </dd>
            <dt className="order-2 text-xs leading-snug text-on-anchor-muted sm:text-sm">
              {metric.label}
            </dt>
          </div>
        ))}
      </dl>
    </AnchorBand>
  );
}
