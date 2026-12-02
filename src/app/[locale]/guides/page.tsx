import { ArrowRight, Clock, ExternalLink, Play } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { Badge } from '@/components/ui/badge';
import { routing } from '@/i18n/routing';
import { getGuidesAndMedia } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function GuidesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const config = getSiteConfig();
  const [data, tGuides, tHome, tDisclaimer] = await Promise.all([
    getGuidesAndMedia(locale, { config }),
    getTranslations({ locale, namespace: 'guides' }),
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  return (
    <>
      <section className="bg-canvas py-12 md:py-20">
        <div className="mx-auto w-full max-w-[1200px] space-y-10 px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl space-y-3">
            <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[2.75rem]">
              {tGuides('title')}
            </h1>
            <p className="text-base leading-relaxed text-ink-secondary">{tGuides('subtitle')}</p>
          </div>

          <div className="space-y-6">
            <h2 className="font-serif text-2xl font-medium text-ink">
              {tGuides('articlesHeading')}
            </h2>
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.articles.map((article) => (
                <Link
                  key={article.id}
                  href={`/guides/${article.slug}`}
                  className="group flex flex-col justify-between rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-ink-muted">
                      <span>{article.specialtyTitle ?? 'Dermatologiya'}</span>
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                        {tHome('readingTime', { minutes: article.readingTimeMinutes })}
                      </span>
                    </div>
                    <h3 className="font-serif text-xl font-medium leading-snug text-ink transition-colors group-hover:text-primary">
                      {article.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-ink-secondary">{article.excerpt}</p>
                  </div>
                  <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                    <span>{tGuides('readArticle')}</span>
                    <ArrowRight
                      className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {data.mediaAppearances.length > 0 && (
        <section className="border-t border-hairline bg-surface-subtle py-14 md:py-20">
          <div className="mx-auto w-full max-w-[1200px] space-y-10 px-4 sm:px-6 lg:px-8">
            <h2 className="font-serif text-2xl font-medium text-ink md:text-3xl">
              {tGuides('mediaHeading')}
            </h2>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {data.mediaAppearances.map((media) => (
                <a
                  key={media.id}
                  href={media.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex flex-col justify-between rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant="neutral">
                        <Play className="mr-1 h-3 w-3" aria-hidden="true" />
                        {media.outletName}
                      </Badge>
                      <span className="font-mono text-xs text-ink-muted tabular-nums">
                        {media.publishedAt}
                      </span>
                    </div>
                    <h3 className="text-base font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
                      {media.title}
                    </h3>
                    {media.summary && (
                      <p className="text-sm leading-relaxed text-ink-secondary">{media.summary}</p>
                    )}
                  </div>
                  <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                    {tGuides('watchExternal')}
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </a>
              ))}
            </div>

            <MedicalDisclaimer label={tDisclaimer('label')} text={data.medicalDisclaimer} />
          </div>
        </section>
      )}
    </>
  );
}
