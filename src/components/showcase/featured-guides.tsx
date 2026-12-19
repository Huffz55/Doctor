import { ArrowRight } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import type { ArticleSummaryDTO } from '@/modules/clinical-cms';
import { FeaturedGuidesSplit } from './featured-guides-split';

interface FeaturedGuidesProps {
  locale: Locale;
  articles: ArticleSummaryDTO[];
}

export async function FeaturedGuides({ locale, articles }: FeaturedGuidesProps) {
  const t = await getTranslations({ locale, namespace: 'home' });

  const items = articles.slice(0, 3).map((article) => ({
    id: article.id,
    slug: article.slug,
    title: article.title,
    excerpt: article.excerpt,
    coverSrc: resolveVerifiedPublicAsset(article.coverImageUrl),
  }));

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

      <FeaturedGuidesSplit items={items} />
    </div>
  );
}
