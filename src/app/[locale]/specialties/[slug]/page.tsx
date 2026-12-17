import type { Metadata } from 'next';
import Image from 'next/image';
import { headers } from 'next/headers';
import {
  ArrowRight,
  CalendarRange,
  ClipboardList,
  Clock,
  HeartPulse,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { ScrollRevealEditorial, ScrollRevealMedia } from '@/components/motion/scroll-reveal-media';
import { MarkdownProse } from '@/components/showcase/markdown-prose';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/overlays';
import { routing } from '@/i18n/routing';
import { getProcedureOverview } from '@/lib/clinical/procedure-overview';
import type { Locale } from '@/lib/db/types';
import { resolveLocalized } from '@/lib/i18n/localize';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { resolveSpecialtyPhotoBySlug } from '@/lib/media/specialty-photos';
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
  const [detail, headerStore, tSpec, tAbout, tNav, tHome] = await Promise.all([
    getSpecialtyBySlug(slug, locale),
    headers(),
    getTranslations({ locale, namespace: 'specialty' }),
    getTranslations({ locale, namespace: 'about' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'home' }),
  ]);

  if (!detail) notFound();

  const nonce = headerStore.get('x-nonce') ?? undefined;
  const jsonLd = buildSpecialtyJsonLd(detail, locale, config);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const clinicCity = resolveLocalized(config.primaryClinic.city, locale);
  const overview = getProcedureOverview(detail.slug, locale);
  const rawHeroPhoto = resolveSpecialtyPhotoBySlug(detail.slug);
  const heroPhotoSrc = resolveVerifiedPublicAsset(rawHeroPhoto) ?? rawHeroPhoto;

  const overviewItems = [
    {
      key: 'duration',
      label: tSpec('overviewDuration'),
      value: overview.duration,
      icon: Clock,
    },
    {
      key: 'anesthesia',
      label: tSpec('overviewAnesthesia'),
      value: overview.anesthesia,
      icon: ShieldCheck,
    },
    {
      key: 'sessions',
      label: tSpec('overviewSessions'),
      value: overview.sessions,
      icon: CalendarRange,
    },
    {
      key: 'recovery',
      label: tSpec('overviewRecovery'),
      value: overview.recovery,
      icon: HeartPulse,
    },
  ];

  const breadcrumbs = [
    { label: tNav('home'), href: '/' },
    { label: tNav('specialties'), href: '/specialties' },
    { label: detail.title },
  ];

  return (
    <>
      <script
        type="application/ld+json"
        nonce={nonce}
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(jsonLd) }}
      />

      {/* Modern Sculpted Editorial Specialty Hero */}
      <section
        data-surface-tone="canvas"
        className="relative w-full border-b border-[var(--border-subtle)] bg-canvas text-ink"
      >
        <div className="mx-auto w-full max-w-[1280px] px-4 pt-6 pb-8 sm:px-6 sm:pt-8 sm:pb-10 lg:px-8 lg:pt-9 lg:pb-12">
          <nav
            aria-label="Breadcrumb"
            className="clinical-soft-reveal mb-5 flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink-muted sm:text-[13px]"
          >
            {breadcrumbs.map((crumb, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-1.5">
                  {index > 0 && (
                    <span aria-hidden="true" className="text-border-strong">
                      /
                    </span>
                  )}
                  {crumb.href && !isLast ? (
                    <Link
                      href={crumb.href}
                      className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors hover:text-primary"
                    >
                      {crumb.label}
                    </Link>
                  ) : (
                    <span
                      className="inline-flex min-h-[32px] items-center text-ink"
                      aria-current={isLast ? 'page' : undefined}
                    >
                      {crumb.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>

          <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-12">
            <ScrollRevealEditorial className="space-y-5 lg:col-span-6">
              <div className="space-y-3.5">
                <h1 className="font-serif text-3xl font-medium leading-[1.1] tracking-[-0.02em] text-cinema sm:text-4xl lg:text-[2.75rem]">
                  {detail.title}
                </h1>
                <p className="max-w-[56ch] text-[15px] leading-relaxed text-ink-secondary sm:text-base lg:text-[17px]">
                  {detail.shortSummary}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Button asChild size="lg" variant="primary">
                  <Link href={`/book?specialty=${detail.slug}`}>
                    <span>{tSpec('bookThisSpecialty')}</span>
                    <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Link>
                </Button>
                <Button asChild size="lg" variant="secondary">
                  <Link href={`/intake?specialty=${detail.slug}`}>
                    <ClipboardList className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{tSpec('intakeShortcut')}</span>
                  </Link>
                </Button>
              </div>
            </ScrollRevealEditorial>

            {/* Soft Sculpted Documentary Photo Frame */}
            <ScrollRevealMedia testId="specialty-hero-media" className="lg:col-span-6">
              <div className="scroll-reveal-media-frame group relative overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-surface-elevated p-2 ring-1 ring-ink/5 transition-[border-color,box-shadow] duration-500 hover:border-primary-border">
                <div className="relative aspect-[16/11] w-full overflow-hidden rounded-[1.15rem] bg-surface-muted">
                  <Image
                    src={heroPhotoSrc}
                    alt={detail.title}
                    fill
                    priority
                    loading="eager"
                    sizes="(max-width: 1024px) 100vw, 48vw"
                    className="clinical-media-settle object-cover object-center"
                  />
                </div>
              </div>
            </ScrollRevealMedia>
          </div>
        </div>

        {/* Calm Procedure Overview Strip */}
        <div className="w-full border-t border-[var(--border-subtle)] bg-surface-subtle/60">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-4 sm:px-6 lg:px-8">
            <dl
              data-testid="procedure-overview-pills"
              className="grid grid-cols-2 gap-y-3 lg:grid-cols-4"
            >
              {overviewItems.map((item, index) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.key}
                    className={[
                      'flex flex-col gap-1 px-3 py-1 lg:px-6 lg:py-0.5',
                      index % 2 === 1 ? 'border-l border-[var(--border-subtle)]' : '',
                      index >= 2
                        ? 'border-t border-[var(--border-subtle)] pt-3 lg:border-t-0 lg:pt-0.5'
                        : '',
                      index > 0 ? 'lg:border-l lg:border-[var(--border-subtle)]' : 'lg:pl-0',
                    ].join(' ')}
                  >
                    <dt className="flex items-center gap-1.5 text-xs font-medium text-ink-muted">
                      <Icon
                        className="h-3.5 w-3.5 shrink-0 text-accent-warm-ink"
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </dt>
                    <dd className="font-serif text-[15px] font-medium leading-snug text-cinema sm:text-base">
                      {item.value}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>
        </div>
      </section>

      {/* Main Clinical Overview + Sticky Consultation Card */}
      <section className="bg-canvas py-10 md:py-12 lg:py-14">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="space-y-8 lg:col-span-8">
              <EditorialReveal direction="fromBottom" duration={0.55} distance={14}>
                <div className="rounded-2xl border border-hairline bg-surface-elevated p-6 sm:p-8">
                  <MarkdownProse content={detail.bodyMarkdown} />
                </div>
              </EditorialReveal>

              {detail.preparationNotes && (
                <EditorialReveal direction="fromBottom" delay={0.06} distance={14}>
                  <div className="clinical-card-hover space-y-3 rounded-2xl border border-hairline bg-surface-subtle/75 p-6 sm:p-7">
                    <h2 className="font-serif text-xl font-medium leading-snug text-ink sm:text-2xl">
                      {tSpec('preparationTitle')}
                    </h2>
                    <p className="max-w-prose text-[15px] leading-relaxed text-ink-secondary sm:text-base">
                      {detail.preparationNotes}
                    </p>
                  </div>
                </EditorialReveal>
              )}
            </div>

            <aside className="lg:col-span-4">
              <EditorialReveal
                direction="fromRight"
                delay={0.08}
                distance={16}
                className="lg:sticky lg:top-20"
              >
                <div className="cinema-petrol-band space-y-5 rounded-2xl border border-accent-warm/25 p-6 text-on-anchor shadow-[0_22px_50px_-24px_rgba(9,34,53,0.44)]">
                  <div className="space-y-1.5">
                    <h2 className="font-serif text-xl font-medium leading-snug text-on-anchor sm:text-2xl">
                      {detail.title}
                    </h2>
                  </div>

                  <div className="flex flex-col gap-2.5">
                    <Button
                      asChild
                      size="lg"
                      variant="inverse"
                      className="w-full border border-accent-warm-border/70 bg-canvas text-cinema hover:bg-accent-warm-subtle"
                    >
                      <Link href={`/book?specialty=${detail.slug}`}>
                        <span>{tSpec('bookThisSpecialty')}</span>
                        <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                      </Link>
                    </Button>
                    <Button
                      asChild
                      variant="inverse-outline"
                      size="default"
                      className="w-full whitespace-normal border-on-anchor/30 bg-on-anchor/10 text-center text-on-anchor backdrop-blur-md hover:border-accent-warm/70 hover:bg-on-anchor/18"
                    >
                      <Link href={`/intake?specialty=${detail.slug}`}>
                        <ClipboardList
                          className="h-4 w-4 shrink-0 text-accent-warm"
                          aria-hidden="true"
                        />
                        <span>{tSpec('intakeShortcut')}</span>
                      </Link>
                    </Button>
                  </div>

                  <ul className="space-y-3 border-t border-on-anchor/15 pt-5 text-xs text-on-anchor-muted">
                    <li className="flex items-start gap-2.5">
                      <MapPin
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm"
                        aria-hidden="true"
                      />
                      <span className="font-medium text-on-anchor">
                        {clinicName} · {clinicCity}
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Clock className="h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                      <span className="tabular-nums">
                        {tHome('scheduleWeekdayRule')} ·{' '}
                        <strong className="font-mono font-medium text-on-anchor">
                          {config.primaryClinic.weekdayHours}
                        </strong>
                      </span>
                    </li>
                    <li className="flex items-center gap-2.5">
                      <Phone className="h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                      <a
                        href={config.primaryClinic.phoneHref}
                        className="font-mono text-sm font-medium text-on-anchor transition-colors hover:text-accent-warm-border tabular-nums"
                      >
                        {config.primaryClinic.phoneDisplay}
                      </a>
                    </li>
                  </ul>
                </div>
              </EditorialReveal>
            </aside>
          </div>
        </div>
      </section>

      {/* Clean Scannable Related Conditions & Procedures Cards */}
      {detail.relatedItems.length > 0 && (
        <section className="border-t border-[var(--border-subtle)]/80 bg-surface-subtle/40 py-12 lg:py-16">
          <div className="mx-auto w-full max-w-[1280px] space-y-8 px-4 sm:px-6 lg:px-8">
            <EditorialReveal direction="fromLeft">
              <h2 className="type-h2">{tSpec('relatedConditions')}</h2>
            </EditorialReveal>
            <div
              className={
                detail.relatedItems.length <= 2
                  ? 'grid grid-cols-1 gap-5 md:grid-cols-2'
                  : 'grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3'
              }
            >
              {detail.relatedItems.map((item, idx) => (
                <EditorialReveal
                  key={item.id}
                  direction="fromBottom"
                  delay={Math.min(idx * 0.05, 0.2)}
                  distance={14}
                  className="clinical-card-hover flex h-full flex-col justify-between space-y-3 rounded-2xl border border-hairline bg-surface-elevated p-6"
                >
                  <div className="space-y-3">
                    <Badge variant={item.kind === 'condition' ? 'neutral' : 'primary'}>
                      {item.kind === 'condition'
                        ? tAbout('badgeCondition')
                        : tAbout('badgeProcedure')}
                    </Badge>
                    <h3 className="font-serif text-xl font-medium leading-snug text-ink">
                      {item.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-ink-secondary">{item.summary}</p>
                  </div>
                </EditorialReveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {detail.faqs.length > 0 && (
        <section className="border-t border-[var(--border-subtle)]/80 bg-canvas py-12 lg:py-16">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              <EditorialReveal direction="fromLeft" className="lg:col-span-4">
                <h2 className="type-h2">{tSpec('faqTitle')}</h2>
              </EditorialReveal>
              <EditorialReveal direction="fromBottom" delay={0.06} className="lg:col-span-8">
                <Accordion type="single" collapsible className="border-t border-hairline">
                  {detail.faqs.map((faq, idx) => (
                    <AccordionItem key={idx} value={`spec-faq-${idx}`}>
                      <AccordionTrigger>{faq.question}</AccordionTrigger>
                      <AccordionContent>{faq.answer}</AccordionContent>
                    </AccordionItem>
                  ))}
                </Accordion>
              </EditorialReveal>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
