import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import type { SpecialtySummaryDTO } from '@/modules/clinical-cms';

interface SpecialtyGridProps {
  locale: Locale;
  specialties: SpecialtySummaryDTO[];
  showAllLink?: boolean;
  showHeading?: boolean;
}

export async function SpecialtyGrid({
  locale,
  specialties,
  showAllLink = true,
  showHeading = true,
}: SpecialtyGridProps) {
  const t = await getTranslations({ locale, namespace: 'home' });

  return (
    <div className="space-y-10">
      {showHeading && (
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-3">
            <h2 className="font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.015em] text-ink md:text-[2.125rem]">
              {t('specialtiesTitle')}
            </h2>
            <p className="text-base leading-relaxed text-ink-secondary">
              {t('specialtiesSubtitle')}
            </p>
          </div>
          {showAllLink && (
            <Link
              href="/specialties"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
            >
              {t('allSpecialties')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-hairline md:grid-cols-2 lg:grid-cols-3">
        {specialties.map((item) => (
          <Link
            key={item.id}
            href={`/specialties/${item.slug}`}
            className="group flex flex-col justify-between bg-canvas p-6 transition-colors duration-200 hover:bg-primary-subtle/40 md:p-7"
          >
            <div className="space-y-2.5">
              <h3 className="font-sans text-lg font-semibold text-ink transition-colors group-hover:text-primary">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">{item.shortSummary}</p>
            </div>
            <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
              <span>{t('learnMore')}</span>
              <ArrowRight
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
