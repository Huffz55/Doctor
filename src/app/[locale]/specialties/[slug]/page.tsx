import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { ArrowLeft, ArrowRight, ClipboardList } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { MarkdownProse } from '@/components/showcase/markdown-prose';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/overlays';
import { routing } from '@/i18n/routing';
import type { Locale } from '@/lib/db/types';
import { buildSpecialtyJsonLd, serializeJsonLd } from '@/lib/seo/json-ld';
import { getSpecialtyBySlug } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: rawLocale, slug } = await params;
  const locale: Locale = hasLocale(routing.locales, rawLocale) ? rawLocale : 'az';
  const detail = await getSpecialtyBySlug(slug, locale);
  if (!detail) return {};

  return {
    title: detail.seoTitle,
    description: detail.seoDescription,
    alternates: {
      canonical: locale === 'az' ? `/specialties/${slug}` : `/${locale}/specialties/${slug}`,
      languages: {
        az: `/specialties/${slug}`,
        ru: `/ru/specialties/${slug}`,
        en: `/en/specialties/${slug}`,
      },
    },
  };
}

export default async function SpecialtyDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const config = getSiteConfig();
  const [detail, headerStore, tSpec, tAbout, tDisclaimer] = await Promise.all([
    getSpecialtyBySlug(slug, locale),
    headers(),
    getTranslations({ locale, namespace: 'specialty' }),
    getTranslations({ locale, namespace: 'about' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  if (!detail) notFound();

  const nonce = headerStore.get('x-nonce') ?? undefined;
  const jsonLd = buildSpecialtyJsonLd(detail, locale, config);

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      <section className="bg-canvas py-10 md:py-14 lg:py-16">
        <div className="mx-auto w-full max-w-[1280px] space-y-10 px-4 sm:px-6 lg:px-8">
          <Link
            href="/specialties"
            className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-medium text-ink-secondary transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {tSpec('backToAll')}
          </Link>

          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <h1 className="type-h1">{detail.title}</h1>
              <p className="max-w-prose text-lg leading-relaxed text-ink-secondary">
                {detail.shortSummary}
              </p>
              <MarkdownProse content={detail.bodyMarkdown} />

              {detail.preparationNotes && (
                <div className="rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle p-6">
                  <h2 className="text-base font-semibold text-ink">{tSpec('preparationTitle')}</h2>
                  <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink-secondary">
                    {detail.preparationNotes}
                  </p>
                </div>
              )}
            </div>

            <aside className="space-y-4 lg:col-span-4">
              <div className="space-y-4 rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle p-6">
                <h2 className="font-serif text-xl font-medium text-ink">{detail.title}</h2>
                <div className="flex flex-col gap-3">
                  <Button asChild size="lg" className="w-full">
                    <Link href={`/book?specialty=${detail.slug}`}>
                      {tSpec('bookThisSpecialty')}
                      <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </Link>
                  </Button>
                  <Button
                    asChild
                    variant="secondary"
                    size="default"
                    className="w-full whitespace-normal text-center"
                  >
                    <Link href={`/intake?specialty=${detail.slug}`}>
                      <ClipboardList className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{tSpec('intakeShortcut')}</span>
                    </Link>
                  </Button>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      {detail.relatedItems.length > 0 && (
        <section className="border-t border-hairline bg-surface-subtle py-14 lg:py-16">
          <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
            <h2 className="type-h2">{tSpec('relatedConditions')}</h2>
            <div
              className={
                detail.relatedItems.length <= 2
                  ? 'grid grid-cols-1 gap-4 md:grid-cols-2'
                  : 'grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'
              }
            >
              {detail.relatedItems.map((item) => (
                <div
                  key={item.id}
                  className="space-y-2.5 rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5"
                >
                  <Badge variant={item.kind === 'condition' ? 'neutral' : 'primary'}>
                    {item.kind === 'condition'
                      ? tAbout('badgeCondition')
                      : tAbout('badgeProcedure')}
                  </Badge>
                  <h3 className="text-base font-semibold text-ink">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">{item.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="border-t border-hairline bg-canvas py-14 lg:py-16">
        <div className="mx-auto w-full max-w-[1280px] space-y-12 px-4 sm:px-6 lg:px-8">
          {detail.faqs.length > 0 && (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <h2 className="type-h2">{tSpec('faqTitle')}</h2>
              </div>
              <div className="lg:col-span-8">
                <Accordion type="single" collapsible className="border-t border-hairline">
                  {detail.faqs.map((faq, idx) => (
                    <AccordionItem key={idx} value={`spec-faq-${idx}`}>
                      <AccordionTrigger>{faq.question}</AccordionTrigger>
                      <AccordionContent>{faq.answer}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </div>
            </div>
          )}

          <MedicalDisclaimer label={tDisclaimer('label')} text={detail.medicalDisclaimer} />
        </div>
      </section>
    </>
  );
}
