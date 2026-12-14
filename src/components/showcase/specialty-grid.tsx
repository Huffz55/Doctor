import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { resolveSpecialtyPhotoBySlug } from '@/lib/media/specialty-photos';
import type { SpecialtySummaryDTO } from '@/modules/clinical-cms';
import { SpecialtyInteractiveShowcase } from './specialty-interactive-showcase';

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

  const resolvedPhotos = Object.fromEntries(
    specialties.map((item, index) => {
      const rawPath = resolveSpecialtyPhotoBySlug(item.slug, index);
      return [item.slug, resolveVerifiedPublicAsset(rawPath) ?? rawPath];
    })
  );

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

      <SpecialtyInteractiveShowcase
        specialties={specialties}
        resolvedPhotos={resolvedPhotos}
        learnMoreLabel={t('learnMore')}
      />
    </div>
  );
}
