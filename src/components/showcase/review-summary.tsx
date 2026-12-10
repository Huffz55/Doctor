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
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
      <EditorialReveal direction="fromLeft" className="space-y-4 lg:col-span-4">
        <h2 className="type-h2">{t('reviewsTitle')}</h2>
        <div className="rounded-[var(--radius-lg)] border border-accent-warm-border bg-surface-elevated p-6">
          <p className="font-serif text-4xl font-medium text-ink tabular-nums">
            {reviews.summary.score.toFixed(1)}
            <span className="text-lg text-ink-muted"> / 5.0</span>
          </p>
          <div className="mt-2 flex items-center gap-1 text-accent-warm" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, idx) => (
              <Star key={idx} className="h-4 w-4 fill-accent-warm" />
            ))}
          </div>
          <p className="mt-3 text-sm text-ink-secondary tabular-nums">
            {t('reviewsSummary', {
              score: reviews.summary.score.toFixed(1),
              count: reviews.summary.reviewCount,
              source: reviews.summary.sourceLabel,
            })}
          </p>
        </div>
      </EditorialReveal>

      <EditorialReveal direction="fromRight" delay={0.1} className="lg:col-span-8">
        <div className="divide-y divide-hairline overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-elevated">
          {reviews.items.slice(0, 4).map((review) => (
            <figure key={review.id} className="space-y-3 p-6">
              <blockquote className="text-base leading-relaxed text-ink">
                &ldquo;{review.quote}&rdquo;
              </blockquote>
              <figcaption className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-ink">{review.authorDisplayName}</span>
                  {review.specialtyTitle && <span>· {review.specialtyTitle}</span>}
                </div>
                <time
                  dateTime={review.reviewedAt}
                  className="font-mono text-ink-muted tabular-nums"
                >
                  {review.reviewedAt}
                </time>
              </figcaption>
            </figure>
          ))}
        </div>
      </EditorialReveal>
    </div>
  );
}
