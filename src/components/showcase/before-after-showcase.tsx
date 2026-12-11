import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { resolveCaseAssetUrl } from '@/lib/media/resolve-asset';
import type { BeforeAfterCaseDTO } from '@/modules/clinical-cms';
import { BeforeAfterGalleryClient, type ResolvedCaseItem } from './before-after-gallery-client';

interface BeforeAfterShowcaseProps {
  locale: Locale;
  cases: BeforeAfterCaseDTO[];
  showAllLink?: boolean;
  showHeading?: boolean;
}

export async function BeforeAfterShowcase({
  locale,
  cases,
  showAllLink = true,
  showHeading = true,
}: BeforeAfterShowcaseProps) {
  const t = await getTranslations({ locale, namespace: 'cases' });
  const tHome = await getTranslations({ locale, namespace: 'home' });

  const resolvedItems: ResolvedCaseItem[] = cases.map((item) => ({
    item,
    beforeVerifiedSrc: resolveCaseAssetUrl(item.beforeImageUrl),
    afterVerifiedSrc: resolveCaseAssetUrl(item.afterImageUrl),
    labels: {
      sensitivityNotice: t('sensitivityNotice'),
      revealButton: t('revealButton'),
      hideButton: t('hideButton'),
      beforeLabel: t('beforeLabel'),
      afterLabel: t('afterLabel'),
      sliderAriaLabel: t('sliderAriaLabel'),
      sessionsLabel: item.sessionsCount
        ? t('sessionsLabel', { count: item.sessionsCount })
        : undefined,
    },
  }));

  return (
    <div className="space-y-8">
      {showHeading && (
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="max-w-2xl space-y-3">
            <h2 className="type-h2">{t('title')}</h2>
            <p className="text-base leading-relaxed text-ink-secondary">{t('subtitle')}</p>
          </div>
          {showAllLink && (
            <Link
              href="/cases"
              className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
            >
              {tHome('learnMore')}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          )}
        </div>
      )}

      <BeforeAfterGalleryClient items={resolvedItems} allCategoriesLabel={t('allCategories')} />
    </div>
  );
}
