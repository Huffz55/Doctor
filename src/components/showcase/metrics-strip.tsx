import { getTranslations } from 'next-intl/server';
import { AnchorBand } from '@/components/layout/surface-band';
import type { Locale } from '@/lib/db/types';

interface MetricsStripProps {
  locale: Locale;
  experienceYears: number;
  specialtyCount: number;
}

export async function MetricsStrip({ locale, experienceYears, specialtyCount }: MetricsStripProps) {
  const t = await getTranslations({ locale, namespace: 'metrics' });

  const metrics = [
    {
      key: 'experience',
      value: t('experienceValue', { years: experienceYears }),
      label: t('experienceLabel'),
    },
    {
      key: 'specialties',
      value: t('specialtiesValue', { count: specialtyCount }),
      label: t('specialtiesLabel'),
    },
    { key: 'locations', value: t('locationsValue'), label: t('locationsLabel') },
    { key: 'membership', value: t('membershipValue'), label: t('membershipLabel') },
  ];

  return (
    <AnchorBand
      id="authority-metrics"
      compact
      className="py-4 lg:py-4.5 xl:py-4.5"
      aria-label={t('label')}
    >
      <dl className="grid grid-cols-2 lg:grid-cols-4">
        {metrics.map((metric, index) => (
          <div
            key={metric.key}
            className={[
              'flex flex-col gap-1 px-4 py-4 lg:px-8 lg:py-1',
              index % 2 === 1 ? 'border-l border-on-anchor/20' : '',
              index >= 2 ? 'border-t border-on-anchor/20 lg:border-t-0' : '',
              index > 0 ? 'lg:border-l lg:border-on-anchor/20' : 'lg:pl-0',
            ].join(' ')}
          >
            <dd className="order-1 font-serif text-[1.75rem] font-medium leading-none tracking-[-0.01em] tabular-nums">
              {metric.value}
            </dd>
            <dt className="order-2 text-sm leading-snug text-on-anchor-muted">{metric.label}</dt>
          </div>
        ))}
      </dl>
    </AnchorBand>
  );
}
