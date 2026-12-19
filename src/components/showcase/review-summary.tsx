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
      {/* Left Sticky Editorial Heading Column — directly on warm porcelain canvas */}
      <EditorialReveal direction="fromLeft" className="space-y-4 lg:sticky lg:top-24 lg:col-span-4">
        <h2 className="type-h2">{t('reviewsTitle')}</h2>
        <span className="block h-px w-12 bg-accent-warm/70" aria-hidden="true" />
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
                  <figcaption className="text-xs font-semibold tracking-wide text-ink">
                    {review.authorDisplayName}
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
