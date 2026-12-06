import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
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
      <section className="bg-canvas py-10 md:py-12">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <h1 className="type-h1">{tGuides('title')}</h1>
            <p className="text-base leading-relaxed text-ink-secondary">{tGuides('subtitle')}</p>
          </div>
        </div>
      </section>

      <section
        id="articles"
        className="scroll-mt-16 border-t border-hairline bg-surface-subtle py-10 lg:py-14 xl:py-16"
      >
        <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
          <h2 className="type-h2">{tGuides('articlesHeading')}</h2>
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {data.articles.map((article) => (
              <GuideCard
                key={article.id}
                article={article}
                readingTimeLabel={tHome('readingTime', { minutes: article.readingTimeMinutes })}
                ctaLabel={tGuides('readArticle')}
              />
            ))}
          </div>
        </div>
      </section>

      {data.mediaAppearances.length > 0 && (
        <section
          id="media"
          className="scroll-mt-16 border-t border-hairline bg-canvas py-10 lg:py-14 xl:py-16"
        >
          <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
            <h2 className="type-h2">{tGuides('mediaHeading')}</h2>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.mediaAppearances.map((media) => (
                <MediaPosterCard
                  key={media.id}
                  media={media}
                  locale={locale}
                  posterSrc={resolveVerifiedPublicAsset(media.thumbnailUrl)}
                  watchLabel={tGuides('watchExternal')}
                  playLabel={tGuides('playVideo')}
                  watchOnYoutubeLabel={tGuides('watchOnYoutube')}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </>
  );
}
