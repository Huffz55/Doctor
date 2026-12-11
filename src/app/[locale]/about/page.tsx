import Image from 'next/image';
import { ArrowRight, Award, MapPin } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { EditorialPageHero } from '@/components/layout/editorial-page-hero';
import { SurfaceBandStack, type BandDescriptor } from '@/components/layout/surface-band';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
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
      content: (
        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12 lg:gap-12">
          <EditorialReveal direction="fromLeft" className="space-y-3 lg:col-span-4">
            <div className="flex items-center gap-2.5 text-xs font-medium tracking-[0.09em] text-accent-warm-border uppercase">
              <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
              <span>{tAbout('eyebrow')}</span>
            </div>
            <h2
              id="about-mission-heading"
              className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor"
            >
              {tAbout('missionTitle')}
            </h2>
          </EditorialReveal>

          <EditorialReveal direction="fromBottom" delay={0.08} className="relative lg:col-span-8">
            <span
              aria-hidden="true"
              className="pointer-events-none block select-none font-serif text-7xl leading-[0.6] text-accent-warm/45"
            >
              “
            </span>
            <blockquote aria-labelledby="about-mission-heading" className="mt-3">
              <p className="max-w-[54ch] font-serif text-xl leading-[1.5] text-on-anchor sm:text-2xl lg:text-[1.65rem]">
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
        <div className="space-y-10">
          <EditorialReveal direction="fromLeft">
            <h2 className="type-h2">{tAbout('timelineTitle')}</h2>
          </EditorialReveal>

          <ol className="relative ml-2 space-y-9 border-l border-[var(--border-subtle)]">
            {about.milestones.map((item, index) => {
              const yearLabel =
                item.yearEnd === null
                  ? `${item.yearStart}–${tAbout('present')}`
                  : item.yearEnd === item.yearStart
                    ? `${item.yearStart}`
                    : `${item.yearStart}–${item.yearEnd}`;

              return (
                <li key={item.id} className="relative pl-8 sm:pl-10">
                  <span
                    className="absolute -left-[6.5px] top-1.5 h-3 w-3 rounded-full border-2 border-accent-warm bg-canvas ring-4 ring-canvas"
                    aria-hidden="true"
                  />
                  <EditorialReveal
                    direction={index % 2 === 0 ? 'fromBottom' : 'fromLeft'}
                    delay={Math.min(index * 0.06, 0.28)}
                    distance={18}
                  >
                    <div className="grid gap-1.5 border-b border-[var(--border-subtle)]/70 pb-7 md:grid-cols-12 md:gap-6">
                      <p className="font-mono text-sm font-medium tracking-wide text-accent-warm-ink tabular-nums md:col-span-3">
                        {yearLabel}
                      </p>
                      <div className="space-y-1.5 md:col-span-9">
                        <h3 className="font-serif text-xl font-medium leading-snug text-ink">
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
        <div className="space-y-8">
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
      id: 'scope',
      enabled: about.directory.length > 0,
      tone: 'canvas',
      content: (
        <div className="space-y-8">
          <EditorialReveal direction="fromLeft" className="max-w-2xl space-y-2.5">
            <h2 className="type-h2">{tAbout('scopeTitle')}</h2>
            <p className="text-base leading-relaxed text-ink-secondary">
              {tAbout('scopeSubtitle')}
            </p>
          </EditorialReveal>
          <EditorialReveal direction="fromBottom" delay={0.08}>
            <ClinicalScopeTabs
              items={about.directory}
              labels={{
                tabConditions: tAbout('scopeTabs.conditions'),
                tabCosmetology: tAbout('scopeTabs.cosmetology'),
                tabLaserSurgical: tAbout('scopeTabs.laserSurgical'),
              }}
            />
          </EditorialReveal>
        </div>
      ),
    },
  ];

  return (
    <>
      <EditorialPageHero
        eyebrow={tAbout('eyebrow')}
        title={doctorName}
        lead={doctorTitle}
        subtitle={subtitle}
        backgroundImageSrc="/images/showcase/hero-backdrop.jpg"
        backgroundImageAlt={clinicName}
        actionsSlot={
          <div className="space-y-6 pt-1">
            <dl className="grid gap-4 border-t border-on-anchor/18 pt-5 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-on-anchor">{clinicName}</dt>
                  <dd className="text-on-anchor-muted">{clinicCity}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Award className="mt-0.5 h-4 w-4 shrink-0 text-accent-warm" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-on-anchor tabular-nums">
                    {tHero('factExperience', { years: config.doctor.experienceYears })}
                  </dt>
                  <dd className="text-on-anchor-muted">
                    {tMetrics('membershipValue')} · {tMetrics('membershipLabel')}
                  </dd>
                </div>
              </div>
            </dl>

            <Button
              asChild
              size="lg"
              variant="inverse"
              className="border border-accent-warm-border/70 bg-canvas text-cinema shadow-[0_14px_34px_-14px_rgba(0,0,0,0.5)] hover:bg-accent-warm-subtle"
            >
              <Link href="/book">
                {tNav('book')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        }
        rightSlot={
          <div className="mx-auto w-full max-w-[350px] overflow-hidden rounded-2xl border border-accent-warm/35 bg-cinema/70 p-2 shadow-[0_28px_64px_-24px_rgba(0,0,0,0.65)] backdrop-blur-sm lg:ml-auto lg:mr-0">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl bg-cinema">
              {portraitSrc ? (
                <Image
                  src={portraitSrc}
                  alt={doctorName}
                  fill
                  priority
                  sizes="(max-width: 1024px) 350px, 350px"
                  className="object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-8">
                  <span className="font-serif text-xl text-on-anchor-muted">{doctorName}</span>
                </div>
              )}
            </div>
          </div>
        }
      />

      <SurfaceBandStack bands={bands} startTone="canvas" />
    </>
  );
}
