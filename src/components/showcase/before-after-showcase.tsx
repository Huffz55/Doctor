import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { BeforeAfterCaseDTO } from '@/modules/clinical-cms';
import { BeforeAfterCard } from './before-after-card';

interface BeforeAfterShowcaseProps {
  locale: Locale;
  cases: BeforeAfterCaseDTO[];
  showAllLink?: boolean;
}

export async function BeforeAfterShowcase({
  locale,
  cases,
  showAllLink = true,
}: BeforeAfterShowcaseProps) {
  const t = await getTranslations({ locale, namespace: 'cases' });
  const tHome = await getTranslations({ locale, namespace: 'home' });

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div className="max-w-2xl space-y-3">
          <h2 className="font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.015em] text-ink md:text-[2.125rem]">
            {t('title')}
          </h2>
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {cases.map((item) => (
          <BeforeAfterCard
            key={item.id}
            item={item}
            beforeVerifiedSrc={resolveVerifiedPublicAsset(item.beforeImageUrl)}
            afterVerifiedSrc={resolveVerifiedPublicAsset(item.afterImageUrl)}
            labels={{
              sensitivityNotice: t('sensitivityNotice'),
              revealButton: t('revealButton'),
              hideButton: t('hideButton'),
              beforeLabel: t('beforeLabel'),
              afterLabel: t('afterLabel'),
              sessionsLabel: item.sessionsCount
                ? t('sessionsLabel', { count: item.sessionsCount })
                : undefined,
            }}
          />
        ))}
      </div>
    </div>
  );
}
