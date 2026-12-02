import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import { ArrowLeft, Clock } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { MarkdownProse } from '@/components/showcase/markdown-prose';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import type { Locale } from '@/lib/db/types';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { buildArticleJsonLd, serializeJsonLd } from '@/lib/seo/json-ld';
import { getArticleBySlug } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale: Locale = hasLocale(routing.locales, rawLocale) ? rawLocale : 'az';
  const article = await getArticleBySlug(slug, locale);
  if (!article) return {};

  return {
    title: article.seoTitle,
    description: article.seoDescription,
  };
}

export default async function ArticleDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const config = getSiteConfig();
  const [article, headerStore, tGuides, tHome, tNav, tDisclaimer] = await Promise.all([
    getArticleBySlug(slug, locale),
    headers(),
    getTranslations({ locale, namespace: 'guides' }),
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  if (!article) notFound();

  const nonce = headerStore.get('x-nonce') ?? undefined;
  const jsonLd = buildArticleJsonLd(article, locale, config);
  const coverSrc = resolveVerifiedPublicAsset(article.coverImageUrl);

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <article className="bg-canvas py-10 md:py-14 lg:py-16">
        <div className="mx-auto w-full max-w-[820px] space-y-8 px-4 sm:px-6 lg:px-8">
          <Link
            href="/guides"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {tGuides('backToGuides')}
          </Link>

          <header className="space-y-4 border-b border-hairline pb-8">
            <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
              {article.specialtySlug && article.specialtyTitle && (
                <Link
                  href={`/specialties/${article.specialtySlug}`}
                  className="font-medium text-primary hover:underline"
                >
                  {article.specialtyTitle}
                </Link>
              )}
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                {tHome('readingTime', { minutes: article.readingTimeMinutes })}
              </span>
            </div>

            <h1 className="type-h1">{article.title}</h1>
            <p className="text-lg leading-relaxed text-ink-secondary">{article.excerpt}</p>
          </header>

          {coverSrc && (
            <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-backdrop">
              <Image
                src={coverSrc}
                alt={article.title}
                fill
                priority
                sizes="(max-width: 820px) 100vw, 756px"
                className="object-cover"
              />
            </div>
          )}

          <MarkdownProse content={article.bodyMarkdown} />

          <div className="flex flex-wrap gap-3 border-t border-hairline pt-8">
            <Button asChild>
              <Link href="/book">{tNav('book')}</Link>
            </Button>
            <Button asChild variant="secondary">
              <Link href="/intake">{tNav('intake')}</Link>
            </Button>
          </div>

          <MedicalDisclaimer label={tDisclaimer('label')} text={article.medicalDisclaimer} />
        </div>
      </article>
    </>
  );
}
