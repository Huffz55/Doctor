import Image from 'next/image';
import { ArrowRight, Award, MapPin } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { SurfaceBandStack, type BandDescriptor } from '@/components/layout/surface-band';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { ScrollRevealMedia } from '@/components/motion/scroll-reveal-media';
import { ClinicalScopeTabs } from '@/components/showcase/clinical-scope-tabs';
import { CredentialLightbox } from '@/components/showcase/credential-lightbox';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import { resolveLocalized } from '@/lib/i18n/localize';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { getAboutProfileData } from '@/modules/clinical-cms';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

const COUNTRY_LABELS: Record<string, { az: string; ru: string; en: string }> = {
  Europe: { az: 'Avropa', ru: 'Европа', en: 'Europe' },
  Austria: { az: 'Avstriya', ru: 'Австрия', en: 'Austria' },
  Germany: { az: 'Almaniya', ru: 'Германия', en: 'Germany' },
  France: { az: 'Fransa', ru: 'Франция', en: 'France' },
  Azerbaijan: { az: 'Azərbaycan', ru: 'Азербайджан', en: 'Azerbaijan' },
  Turkey: { az: 'Türkiyə', ru: 'Турция', en: 'Türkiye' },
  Türkiye: { az: 'Türkiyə', ru: 'Турция', en: 'Türkiye' },
};

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const [config, about, tAbout, tNav, tHero, tMetrics] = await Promise.all([
    getResolvedClinicConfig(),
    getAboutProfileData(locale),
    getTranslations({ locale, namespace: 'about' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'hero' }),
    getTranslations({ locale, namespace: 'metrics' }),
  ]);

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const subtitle = resolveLocalized(config.doctor.subtitle, locale);
  const mission = resolveLocalized(config.doctor.mission, locale);
  const clinicName = resolveLocalized(config.primaryClinic.name, locale);
  const clinicCity = resolveLocalized(config.primaryClinic.city, locale);
  const portraitSrc = resolveVerifiedPublicAsset(config.doctor.portraitUrl);
  const preVisitSteps = [
    { num: '01', title: tAbout('preVisit.step1') },
    { num: '02', title: tAbout('preVisit.step2') },
    { num: '03', title: tAbout('preVisit.step3') },
  ];

  const credentialsWithAssets = about.credentials.items.map((item) => {
    const localizedCountry =
      item.country && COUNTRY_LABELS[item.country]
        ? resolveLocalized(COUNTRY_LABELS[item.country]!, locale)
        : item.country;
    return {
      ...item,
      country: localizedCountry,
      verifiedImageSrc: resolveVerifiedPublicAsset(item.imageUrl),
    };
  });

  const bands: BandDescriptor[] = [
    {
      id: 'mission',
      enabled: Boolean(mission),
      tone: 'petrol',
      compact: true,
      topCurve: 'wave',
      bottomCurve: 'slant-soft',
      content: (
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
          <EditorialReveal direction="fromLeft" className="space-y-2.5 lg:col-span-4">
            <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.09em] text-accent-warm-border uppercase">
              <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
              <span>{tAbout('missionEyebrow')}</span>
            </div>
            <h2
              id="about-mission-heading"
              className="font-serif text-[clamp(1.5rem,2.2vw,2rem)] font-medium leading-[1.18] tracking-[-0.015em] text-on-anchor"
            >
              {tAbout('missionTitle')}
            </h2>
          </EditorialReveal>

          <EditorialReveal direction="fromBottom" delay={0.08} className="relative lg:col-span-8">
            <span
              aria-hidden="true"
              className="pointer-events-none block select-none font-serif text-6xl leading-[0.55] text-accent-warm/45"
            >
              “
            </span>
            <blockquote aria-labelledby="about-mission-heading" className="mt-2.5">
              <p className="max-w-[56ch] font-serif text-lg leading-[1.52] text-on-anchor sm:text-xl lg:text-[1.45rem]">
                {mission}
              </p>
            </blockquote>
          </EditorialReveal>
        </div>
      ),
    },
    {
      id: 'timeline',
      enabled: about.milestones.length > 0,
      tone: 'canvas',
      content: (
        <div className="space-y-7">
          <EditorialReveal direction="fromLeft">
            <h2 className="type-h2">{tAbout('timelineTitle')}</h2>
          </EditorialReveal>

          <ol className="relative ml-2 space-y-5 border-l border-[var(--border-subtle)]">
            {about.milestones.map((item, index) => {
              const yearLabel =
                item.yearEnd === null
                  ? `${item.yearStart}–${tAbout('present')}`
                  : item.yearEnd === item.yearStart
                    ? `${item.yearStart}`
                    : `${item.yearStart}–${item.yearEnd}`;

              return (
                <li key={item.id} className="relative pl-7 sm:pl-9">
                  <span
                    className="absolute -left-[6.5px] top-1.5 h-3 w-3 rounded-full border-2 border-accent-warm bg-canvas ring-4 ring-canvas"
                    aria-hidden="true"
                  />
                  <EditorialReveal
                    direction={index % 2 === 0 ? 'fromBottom' : 'fromLeft'}
                    delay={Math.min(index * 0.05, 0.24)}
                    distance={16}
                  >
                    <div className="grid gap-1 border-b border-[var(--border-subtle)]/70 pb-5 md:grid-cols-12 md:gap-6">
                      <p className="font-mono text-sm font-medium tracking-wide text-accent-warm-ink tabular-nums md:col-span-3">
                        {yearLabel}
                      </p>
                      <div className="space-y-1 md:col-span-9">
                        <h3 className="font-serif text-lg font-medium leading-snug text-ink sm:text-[1.15rem]">
                          {item.roleTitle}
                        </h3>
                        <p className="text-sm font-medium text-primary">
                          {item.organization}
                          {item.location ? ` · ${item.location}` : ''}
                        </p>
                        {item.description && (
                          <p className="max-w-prose text-sm leading-relaxed text-ink-secondary">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>
                  </EditorialReveal>
                </li>
              );
            })}
          </ol>
        </div>
      ),
    },
    {
      id: 'credentials',
      enabled: about.credentials.enabled,
      tone: 'canvas',
      content: (
        <div className="space-y-6">
          <EditorialReveal direction="fromLeft">
            <h2 className="type-h2">{tAbout('credentialsTitle')}</h2>
          </EditorialReveal>
          <CredentialLightbox
            items={credentialsWithAssets}
            labels={{
              all: tAbout('credentialKinds.all'),
              education: tAbout('credentialKinds.education'),
              membership: tAbout('credentialKinds.membership'),
              congress: tAbout('credentialKinds.congress'),
              certificate: tAbout('credentialKinds.certificate'),
              viewCertificate: tAbout('viewCertificate'),
            }}
          />
        </div>
      ),
    },
    {
      id: 'ai-workflow',
      enabled: true,
      tone: 'petrol',
      compact: true,
      topCurve: 'arch',
      bottomCurve: 'wave',
      content: (
        <div
          data-testid="about-ai-workflow"
          className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12"
        >
          <EditorialReveal direction="fromLeft" className="space-y-5 lg:col-span-6">
            <h2 className="font-serif text-[clamp(1.6rem,2.4vw,2.2rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
              {tAbout('preVisit.title')}
            </h2>
            <p className="max-w-[44ch] text-sm leading-relaxed text-on-anchor-muted sm:text-base">
              {tAbout('preVisit.body')}
            </p>
            <div className="pt-1">
              <Button
                asChild
                size="lg"
                variant="inverse"
                className="group w-full border border-accent-warm-border/75 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.45)] transition-[transform,background-color,border-color] duration-300 ease-out hover:-translate-y-0.5 hover:border-accent-warm hover:bg-accent-warm-subtle active:translate-y-0 sm:w-auto"
              >
                <Link href="/book">
                  {tAbout('preVisit.cta')}
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-300 ease-out group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </Link>
              </Button>
            </div>
          </EditorialReveal>

          <EditorialReveal direction="fromRight" delay={0.08} className="lg:col-span-6">
            <ol className="divide-y divide-on-anchor/15 border-y border-on-anchor/15">
              {preVisitSteps.map((step) => (
                <li key={step.num} className="flex items-baseline gap-5 py-5 sm:gap-6 sm:py-6">
                  <span className="font-mono text-xs font-medium tracking-[0.12em] text-accent-warm-border tabular-nums">
                    {step.num}
                  </span>
                  <p className="font-serif text-lg font-medium leading-snug text-on-anchor sm:text-xl">
                    {step.title}
                  </p>
                </li>
              ))}
            </ol>
          </EditorialReveal>
        </div>
      ),
    },
    {
      id: 'scope',
      enabled: about.directory.length > 0,
      tone: 'canvas',
      content: (
        <div className="space-y-6">
          <EditorialReveal direction="fromLeft" className="max-w-2xl space-y-2">
            <h2 className="type-h2">{tAbout('scopeTitle')}</h2>
            <p className="text-[15px] leading-relaxed text-ink-secondary sm:text-base">
              {tAbout('scopeSubtitle')}
            </p>
          </EditorialReveal>
          <EditorialReveal direction="fromBottom" delay={0.08}>
            <ClinicalScopeTabs items={about.directory} />
          </EditorialReveal>
        </div>
      ),
    },
  ];

  return (
    <>
      <EditorialPageHero
        variant="editorial"
        cinematicReveal
        eyebrow={tAbout('eyebrow')}
        title={doctorName}
        lead={doctorTitle}
        subtitle={subtitle}
        actionsSlot={
          <div className="space-y-5 pt-1">
            <dl className="grid gap-3.5 border-t border-[var(--border-subtle)] pt-4 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm-ink"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-medium text-ink">{clinicName}</dt>
                  <dd className="text-ink-muted">{clinicCity}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Award
                  className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm-ink"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-medium text-ink tabular-nums">
                    {tHero('factExperience', { years: config.doctor.experienceYears })}
                  </dt>
                  <dd className="text-ink-muted">
                    {tMetrics('membershipValue')} · {tMetrics('membershipLabel')}
                  </dd>
                </div>
              </div>
            </dl>

            <Button asChild size="lg" variant="primary">
              <Link href="/book">
                {tNav('book')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        }
        rightSlot={
          <ScrollRevealMedia
            testId="about-hero-media"
            className="mx-auto w-full max-w-[310px] lg:ml-auto lg:mr-0 lg:max-w-[330px]"
          >
            <div className="scroll-reveal-media-frame group overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-surface-elevated p-2 ring-1 ring-ink/5 transition-[border-color,box-shadow] duration-500 hover:border-primary-border">
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[1.15rem] bg-surface-muted">
                {portraitSrc ? (
                  <Image
                    src={portraitSrc}
                    alt={doctorName}
                    fill
                    priority
                    loading="eager"
                    sizes="(max-width: 1024px) 300px, 320px"
                    className="clinical-media-settle object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-8">
                    <span className="font-serif text-xl text-ink-muted">{doctorName}</span>
                  </div>
                )}
              </div>
            </div>
          </ScrollRevealMedia>
        }
      />

      <SurfaceBandStack bands={bands} startTone="canvas" />
    </>
  );
}
