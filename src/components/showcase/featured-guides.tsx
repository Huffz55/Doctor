import { ArrowRight, Clock } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { Locale } from '@/lib/db/types';
import type { ArticleSummaryDTO } from '@/modules/clinical-cms';

interface FeaturedGuidesProps {
  locale: Locale;
  articles: ArticleSummaryDTO[];
}

export async function FeaturedGuides({ locale, articles }: FeaturedGuidesProps) {
  const t = await getTranslations({ locale, namespace: 'home' });

  return (
    <div className="space-y-10">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <h2 className="font-serif text-[1.625rem] font-medium leading-tight tracking-[-0.015em] text-ink md:text-[2.125rem]">
          {t('guidesTitle')}
        </h2>
        <Link
          href="/guides"
          className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:text-primary-hover hover:underline"
        >
          {t('guidesAll')}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {articles.map((article) => (
          <Link
            key={article.id}
            href={`/guides/${article.slug}`}
            className="group flex flex-col justify-between rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                <span>{article.specialtyTitle ?? 'Dermatologiya'}</span>
                <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('readingTime', { minutes: article.readingTimeMinutes })}
                </span>
              </div>
              <h3 className="font-serif text-xl font-medium leading-snug text-ink transition-colors group-hover:text-primary">
                {article.title}
              </h3>
              <p className="text-sm leading-relaxed text-ink-secondary">{article.excerpt}</p>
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
