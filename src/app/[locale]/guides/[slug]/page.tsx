import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import { ArrowLeft, ArrowRight, Calendar, Clock, ShieldCheck } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { ArticleShareActions } from '@/components/showcase/article-share-actions';
import { MarkdownProse } from '@/components/showcase/markdown-prose';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { buildArticleJsonLd, serializeJsonLd } from '@/lib/seo/json-ld';
import { getArticleBySlug, getGuidesAndMedia } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

function formatPublishedDate(iso: string | null): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return iso.slice(0, 10);
}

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
  const [article, guidesData, headerStore, tGuides, tHome, tNav] = await Promise.all([
    getArticleBySlug(slug, locale),
    getGuidesAndMedia(locale),
    headers(),
    getTranslations({ locale, namespace: 'guides' }),
    getTranslations({ locale, namespace: 'home' }),
    getTranslations({ locale, namespace: 'nav' }),
  ]);

  if (!article) notFound();

  const nonce = headerStore.get('x-nonce') ?? undefined;
  const jsonLd = buildArticleJsonLd(article, locale, config);
  const coverSrc = resolveVerifiedPublicAsset(article.coverImageUrl);
  const portraitSrc = resolveVerifiedPublicAsset(config.doctor.portraitUrl);
  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const publishedDate = formatPublishedDate(article.publishedAt);
  const recentPosts = guidesData.articles.filter((a) => a.slug !== article.slug);

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <article className="overflow-x-clip bg-canvas py-10 md:py-14 lg:py-16">
        <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
          <Link
            href="/guides"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {tGuides('backToGuides')}
          </Link>

          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-14">
            <div className="space-y-9 lg:col-span-8">
              <EditorialReveal direction="fromBottom" immediate duration={0.6} distance={18}>
                <header className="space-y-4 border-b border-[var(--border-subtle)] pb-8">
                  <div className="flex flex-wrap items-center gap-3 text-xs text-ink-muted">
                    {article.specialtySlug && article.specialtyTitle && (
                      <Link
                        href={`/specialties/${article.specialtySlug}`}
                        className="font-medium tracking-wide text-accent-warm-ink uppercase hover:text-primary hover:underline"
                      >
                        {article.specialtyTitle}
                      </Link>
                    )}
                    {publishedDate && (
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        {publishedDate}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                      <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      {tHome('readingTime', { minutes: article.readingTimeMinutes })}
                    </span>
                  </div>

                  <h1 className="font-serif text-[clamp(2rem,3.2vw,2.85rem)] font-medium leading-[1.12] tracking-[-0.02em] text-ink">
                    {article.title}
                  </h1>
                  <p className="max-w-[62ch] text-lg leading-relaxed text-ink-secondary">
                    {article.excerpt}
                  </p>
                </header>
              </EditorialReveal>

              {coverSrc && (
                <EditorialReveal
                  direction="fromBottom"
                  immediate
                  delay={0.08}
                  duration={0.65}
                  distance={20}
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden rounded-sm bg-surface-backdrop">
                    <Image
                      src={coverSrc}
                      alt={article.title}
                      fill
                      priority
                      sizes="(max-width: 1024px) 100vw, 800px"
                      className="object-cover object-[50%_15%]"
                    />
                  </div>
                </EditorialReveal>
              )}

              <EditorialReveal direction="fromBottom" distance={16}>
                <MarkdownProse content={article.bodyMarkdown} />
              </EditorialReveal>

              {/* Borderless E-E-A-T Author & Medical Review Footer + Share Actions */}
              <EditorialReveal direction="fromBottom" distance={16}>
                <section
                  aria-label={tGuides('authorLabel')}
                  className="space-y-6 border-y border-[var(--border-subtle)] py-7"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      {portraitSrc && (
                        <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full border border-accent-warm/45 bg-surface-backdrop">
                          <Image
                            src={portraitSrc}
                            alt={doctorName}
                            fill
                            sizes="56px"
                            className="object-cover object-top"
                          />
                        </div>
                      )}
                      <div className="space-y-1">
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-accent-warm-ink">
                          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{tGuides('authorLabel')}</span>
                        </div>
                        <p className="font-serif text-lg font-medium text-ink">
                          <Link href="/about" className="hover:text-primary hover:underline">
                            {doctorName}
                          </Link>
                        </p>
                        <p className="text-xs text-ink-secondary">{doctorTitle}</p>
                        <p className="text-xs text-ink-muted">
                          {tGuides('authorAttribution', { doctorName })}
                          {publishedDate ? ` · ${tGuides('publishedLabel')}: ${publishedDate}` : ''}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)]/70 pt-5">
                    <ArticleShareActions
                      title={article.title}
                      labels={{
                        shareWhatsapp: tGuides('shareWhatsapp'),
                        copyLink: tGuides('copyLink'),
                        copiedLink: tGuides('copiedLink'),
                      }}
                    />
                    <div className="flex flex-wrap gap-2.5">
                      <Button asChild size="sm">
                        <Link href="/book">
                          {tNav('book')}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                      </Button>
                      <Button asChild variant="secondary" size="sm">
                        <Link href="/intake">{tNav('intake')}</Link>
                      </Button>
                    </div>
                  </div>
                </section>
              </EditorialReveal>
            </div>

            {/* Sticky Editorial Recent Posts & Petrol Concierge Sidebar */}
            <aside className="lg:col-span-4">
              <EditorialReveal
                direction="fromRight"
                delay={0.08}
                distance={20}
                className="space-y-8 lg:sticky lg:top-24"
              >
                {recentPosts.length > 0 && (
                  <div className="space-y-4 border-t border-[var(--border-subtle)] pt-5">
                    <h2 className="font-serif text-xl font-medium text-ink">
                      {tGuides('recentTitle')}
                    </h2>
                    <ul className="divide-y divide-[var(--border-subtle)]">
                      {recentPosts.map((post) => {
                        const postDate = formatPublishedDate(post.publishedAt);
                        return (
                          <li key={post.id} className="py-4 first:pt-0 last:pb-0">
                            <Link href={`/guides/${post.slug}`} className="group block space-y-1.5">
                              <p className="font-serif text-base font-medium leading-snug text-ink transition-colors group-hover:text-primary">
                                {post.title}
                              </p>
                              <div className="flex items-center gap-3 font-mono text-xs text-ink-muted tabular-nums">
                                {postDate && <span>{postDate}</span>}
                                <span>
                                  {tHome('readingTime', { minutes: post.readingTimeMinutes })}
                                </span>
                              </div>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}

                <div className="cinema-petrol-band space-y-4 rounded-2xl border border-accent-warm/25 p-6 text-on-anchor shadow-[0_20px_48px_-24px_rgba(9,34,53,0.42)]">
                  <h3 className="font-serif text-xl font-medium leading-snug text-on-anchor">
                    {tHome('ctaTitle')}
                  </h3>
                  <p className="text-xs leading-relaxed text-on-anchor-muted">{tHome('ctaBody')}</p>
                  <Button
                    asChild
                    variant="inverse"
                    className="w-full border border-accent-warm-border/70 bg-canvas text-cinema hover:bg-accent-warm-subtle"
                  >
                    <Link href="/book">
                      {tNav('book')}
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </Button>
                </div>
              </EditorialReveal>
            </aside>
          </div>
        </div>
      </article>
    </>
  );
}
