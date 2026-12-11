import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { GuideCard } from '@/components/showcase/guide-card';
import { MediaPosterCard } from '@/components/showcase/media-poster-card';
import { routing } from '@/i18n/routing';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { getGuidesAndMedia } from '@/modules/clinical-cms';

export const dynamic = 'force-dynamic';

export default async function GuidesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [data, tGuides, tHome] = await Promise.all([
    getGuidesAndMedia(locale),
    getTranslations({ locale, namespace: 'guides' }),
    getTranslations({ locale, namespace: 'home' }),
  ]);

  return (
    <>
      <EditorialPageHero
        eyebrow={tGuides('eyebrow')}
        title={tGuides('title')}
        subtitle={tGuides('subtitle')}
        backgroundImageSrc="/images/showcase/clinic-corridor-modern.jpg"
        backgroundImageAlt={tGuides('title')}
      />

      <section id="articles" className="scroll-mt-24 bg-canvas py-14 lg:py-20">
        <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
          <EditorialReveal direction="fromLeft">
            <h2 className="type-h2">{tGuides('articlesHeading')}</h2>
          </EditorialReveal>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {data.articles.map((article, index) => (
              <EditorialReveal
                key={article.id}
                direction={
                  index % 3 === 0 ? 'fromLeft' : index % 3 === 2 ? 'fromRight' : 'fromBottom'
                }
                delay={Math.min(index * 0.07, 0.24)}
                className="h-full"
              >
                <GuideCard
                  article={article}
                  readingTimeLabel={tHome('readingTime', { minutes: article.readingTimeMinutes })}
                  ctaLabel={tGuides('readArticle')}
                />
              </EditorialReveal>
            ))}
          </div>
        </div>
      </section>

      {data.mediaAppearances.length > 0 && (
        <section
          id="media"
          data-surface-tone="petrol"
          className="scroll-mt-24 cinema-petrol-band border-t border-accent-warm/20 py-14 text-on-anchor lg:py-20"
        >
          <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
            <EditorialReveal direction="fromLeft" className="space-y-2.5">
              <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.09em] text-accent-warm-border uppercase">
                <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
                <span>{tGuides('eyebrow')}</span>
              </div>
              <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
                {tGuides('mediaHeading')}
              </h2>
            </EditorialReveal>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.mediaAppearances.map((media, index) => (
                <EditorialReveal
                  key={media.id}
                  direction="fromBottom"
                  delay={Math.min(index * 0.08, 0.24)}
                  className="h-full"
                >
                  <MediaPosterCard
                    media={media}
                    locale={locale}
                    posterSrc={resolveVerifiedPublicAsset(media.thumbnailUrl)}
                    watchLabel={tGuides('watchExternal')}
                    playLabel={tGuides('playVideo')}
                    watchOnYoutubeLabel={tGuides('watchOnYoutube')}
                    tone="dark"
                  />
                </EditorialReveal>
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
