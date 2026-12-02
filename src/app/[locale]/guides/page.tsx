import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { GuideCard } from '@/components/showcase/guide-card';
import { MediaPosterCard } from '@/components/showcase/media-poster-card';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { routing } from '@/i18n/routing';
import { getGuidesAndMedia } from '@/modules/clinical-cms';

export const dynamic = 'force-dynamic';

export default async function GuidesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [data, tGuides, tHome, tDisclaimer] = await Promise.all([
    getGuidesAndMedia(locale),
    getTranslations({ locale, namespace: 'guides' }),
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  return (
    <>
      <section className="bg-canvas py-10 md:py-14 lg:py-16">
        <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <h1 className="type-h1">{tGuides('title')}</h1>
            <p className="text-base leading-relaxed text-ink-secondary">{tGuides('subtitle')}</p>
          </div>

          <div className="space-y-6">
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
        </div>
      </section>

      {data.mediaAppearances.length > 0 && (
        <section className="border-t border-hairline bg-surface-subtle py-14 lg:py-16">
          <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
            <h2 className="type-h2">{tGuides('mediaHeading')}</h2>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.mediaAppearances.map((media) => (
                <MediaPosterCard
                  key={media.id}
                  media={media}
                  watchLabel={tGuides('watchExternal')}
                />
              ))}
            </div>

            <MedicalDisclaimer
              label={tDisclaimer('label')}
              text={data.medicalDisclaimer}
              surface="canvas"
            />
          </div>
        </section>
      )}
    </>
  );
}
