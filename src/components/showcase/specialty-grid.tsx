import {
  ArrowRight,
  HeartHandshake,
  Microscope,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';
import type { SpecialtySummaryDTO } from '@/modules/clinical-cms';

const SPECIALTY_ICONS: Record<string, LucideIcon> = {
  stethoscope: Stethoscope,
  microscope: Microscope,
  'shield-check': ShieldCheck,
  scissors: Scissors,
  sparkles: Sparkles,
  'heart-handshake': HeartHandshake,
};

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
        <EditorialReveal direction="fromLeft">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div className="max-w-2xl space-y-3">
              <h2 className="type-h2">{t('specialtiesTitle')}</h2>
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
        </EditorialReveal>
      )}

      <EditorialReveal direction="fromRight" delay={0.08}>
        <div className="grid grid-cols-1 gap-px overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-hairline md:grid-cols-2 lg:grid-cols-3">
          {specialties.map((item, index) => {
            const Icon = SPECIALTY_ICONS[item.iconKey] ?? Stethoscope;
            return (
              <Link
                key={item.id}
                href={`/specialties/${item.slug}`}
                className="group relative isolate flex flex-col justify-between overflow-hidden bg-canvas p-6 transition-colors duration-200 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary md:p-7"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 top-0 h-[3px] origin-left scale-x-0 bg-primary transition-transform duration-200 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100"
                />
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex h-11 w-11 items-center justify-center rounded-[var(--radius-md)] bg-primary-subtle text-primary">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span
                      className="font-mono text-sm font-medium text-ink-muted tabular-nums"
                      aria-hidden="true"
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>
                  </div>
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
            );
          })}
        </div>
      </EditorialReveal>
    </div>
  );
}
