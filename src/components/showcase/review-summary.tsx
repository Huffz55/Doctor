import { Star } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { Locale } from '@/lib/db/types';
import type { HomeShowcaseDTO } from '@/modules/clinical-cms';

interface ReviewSummaryProps {
  locale: Locale;
  reviews: HomeShowcaseDTO['reviews'];
}

export async function ReviewSummary({ locale, reviews }: ReviewSummaryProps) {
  const t = await getTranslations({ locale, namespace: 'home' });

  return (
    <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-12 lg:gap-16">
      {/* Left Sticky Editorial Score Column — directly on warm porcelain canvas */}
      <EditorialReveal direction="fromLeft" className="space-y-6 lg:sticky lg:top-24 lg:col-span-4">
        <h2 className="type-h2">{t('reviewsTitle')}</h2>

        <div className="space-y-4 border-t border-accent-warm/50 pt-6">
          <div className="flex items-baseline gap-2.5">
            <p className="font-serif text-6xl font-medium leading-none tracking-[-0.03em] text-ink tabular-nums sm:text-7xl">
              {reviews.summary.score.toFixed(1)}
            </p>
            <span className="font-mono text-sm text-ink-muted">/ 5.0</span>
          </div>

          <div className="flex items-center gap-1.5 text-accent-warm" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Star key={idx} className="h-4.5 w-4.5 fill-accent-warm" />
            ))}
          </div>

          <p className="text-sm leading-relaxed text-ink-secondary tabular-nums">
            {t('reviewsSummary', {
              score: reviews.summary.score.toFixed(1),
              count: reviews.summary.reviewCount,
              source: reviews.summary.sourceLabel,
            })}
          </p>
        </div>
      </EditorialReveal>

      {/* Right Borderless Editorial Quotes separated strictly by hairline horizontal rules */}
      <EditorialReveal direction="fromRight" delay={0.08} className="lg:col-span-8">
        <div className="divide-y divide-hairline border-y border-hairline">
          {reviews.items.slice(0, 4).map((review) => (
            <figure key={review.id} className="py-7 first:pt-6 last:pb-6 sm:py-8">
              <div className="flex items-start gap-4">
                <span
                  aria-hidden="true"
                  className="hidden shrink-0 select-none font-serif text-4xl leading-none text-accent-warm sm:block"
                >
                  &ldquo;
                </span>
                <div className="min-w-0 flex-1 space-y-4">
                  <blockquote className="font-serif text-lg leading-relaxed text-ink sm:text-[1.2rem]">
                    {review.quote}
                  </blockquote>
                  <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold tracking-wide text-ink">
                        {review.authorDisplayName}
                      </span>
                      {review.specialtyTitle && (
                        <span className="text-accent-warm-ink">· {review.specialtyTitle}</span>
                      )}
                    </div>
                    <time
                      dateTime={review.reviewedAt}
                      className="font-mono text-ink-muted tabular-nums"
                    >
                      {review.reviewedAt}
                    </time>
                  </figcaption>
                </div>
              </div>
            </figure>
          ))}
        </div>
      </EditorialReveal>
    </div>
  );
}
