import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';
import type { ArticleSummaryDTO } from '@/modules/clinical-cms';
import { GuideCard } from './guide-card';

interface FeaturedGuidesProps {
  locale: Locale;
  articles: ArticleSummaryDTO[];
}

export async function FeaturedGuides({ locale, articles }: FeaturedGuidesProps) {
  const [t, tGuides] = await Promise.all([
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'guides' }),
  ]);

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <h2 className="type-h2">{t('guidesTitle')}</h2>
        <Link
          href="/guides"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
        >
          {t('guidesAll')}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {articles.map((article, index) => (
          <EditorialReveal
            key={article.id}
            direction={index === 0 ? 'fromLeft' : index === 2 ? 'fromRight' : 'fromBottom'}
            delay={index * 0.08}
            className="h-full"
          >
            <GuideCard
              article={article}
              readingTimeLabel={t('readingTime', { minutes: article.readingTimeMinutes })}
              ctaLabel={tGuides('readArticle')}
            />
          </EditorialReveal>
        ))}
      </div>
    </div>
  );
}
