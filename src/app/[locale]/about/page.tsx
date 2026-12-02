import Image from 'next/image';
import { ArrowRight, Award, MapPin } from 'lucide-react';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { SurfaceBandStack, type BandDescriptor } from '@/components/layout/surface-band';
import { ConditionGuideSearch } from '@/components/showcase/condition-guide-search';
import { CredentialLightbox } from '@/components/showcase/credential-lightbox';
import { MedicalDisclaimer } from '@/components/showcase/medical-disclaimer';
import { Button } from '@/components/ui/button';
import { routing } from '@/i18n/routing';
import { resolveLocalized } from '@/lib/i18n/localize';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { getAboutProfileData } from '@/modules/clinical-cms';
import { getSiteConfig } from '@/modules/site-config';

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

  const config = getSiteConfig();
  const [about, tAbout, tNav, tDisclaimer, tHero, tMetrics] = await Promise.all([
    getAboutProfileData(locale),
    getTranslations({ locale, namespace: 'about' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
    getTranslations({ locale, namespace: 'hero' }),
    getTranslations({ locale, namespace: 'metrics' }),
  ]);

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const subtitle = resolveLocalized(config.doctor.subtitle, locale);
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
      id: 'timeline',
      enabled: about.milestones.length > 0,
      content: (
        <div className="space-y-8">
          <h2 className="type-h2">{tAbout('timelineTitle')}</h2>
          <ol className="relative ml-1.5 space-y-8 border-l border-border-strong">
            {about.milestones.map((item) => (
              <li key={item.id} className="relative pl-8">
                <span
                  className="absolute -left-[6px] top-1.5 h-[11px] w-[11px] rounded-full border-2 border-primary bg-canvas"
                  aria-hidden="true"
                />
                <div className="grid gap-1.5 md:grid-cols-12 md:gap-6">
                  <p className="font-mono text-sm font-medium text-primary tabular-nums md:col-span-3">
                    {item.yearStart} — {item.yearEnd ?? tAbout('present')}
                  </p>
                  <div className="space-y-1.5 md:col-span-9">
                    <h3 className="text-base font-semibold text-ink">{item.roleTitle}</h3>
                    <p className="text-sm font-medium text-ink-secondary">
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
              </li>
            ))}
          </ol>
        </div>
      ),
    },
    {
      id: 'credentials',
      enabled: about.credentials.enabled,
      content: (
        <div className="space-y-8">
          <h2 className="type-h2">{tAbout('credentialsTitle')}</h2>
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
      id: 'directory',
      enabled: about.directory.length > 0,
      content: (
        <div className="space-y-8">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="type-h2">{tAbout('directoryTitle')}</h2>
            <p className="text-base leading-relaxed text-ink-secondary">
              {tAbout('directorySubtitle')}
            </p>
          </div>
          <ConditionGuideSearch
            items={about.directory}
            labels={{
              searchPlaceholder: tAbout('searchPlaceholder'),
              filterAll: tAbout('filterAll'),
              filterCondition: tAbout('filterCondition'),
              filterProcedure: tAbout('filterProcedure'),
              badgeCondition: tAbout('badgeCondition'),
              badgeProcedure: tAbout('badgeProcedure'),
              noResults: tAbout('noResults'),
            }}
          />
          <MedicalDisclaimer
            label={tDisclaimer('label')}
            text={about.medicalDisclaimer}
            surface="canvas"
          />
        </div>
      ),
    },
  ];

  return (
    <>
      <section className="bg-canvas py-10 md:py-14 lg:py-16">
        <div className="mx-auto grid w-full max-w-[1280px] items-start gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-14 lg:px-8">
          <div className="space-y-6 lg:col-span-7 lg:pt-4">
            <div className="space-y-3">
              <p className="type-eyebrow text-primary">{tAbout('eyebrow')}</p>
              <h1 className="type-h1">{doctorName}</h1>
              <p className="text-lg font-medium text-primary">{doctorTitle}</p>
              <p className="max-w-prose text-base leading-relaxed text-ink-secondary">{subtitle}</p>
            </div>

            <dl className="grid gap-4 border-t border-hairline pt-5 text-sm sm:grid-cols-2">
              <div className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-ink">{clinicName}</dt>
                  <dd className="text-ink-secondary">{clinicCity}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Award className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <dt className="font-medium text-ink tabular-nums">
                    {tHero('factExperience', { years: config.doctor.experienceYears })}
                  </dt>
                  <dd className="text-ink-secondary">
                    {tMetrics('membershipValue')} · {tMetrics('membershipLabel')}
                  </dd>
                </div>
              </div>
            </dl>

            <Button asChild size="lg">
              <Link href="/book">
                {tNav('book')}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>

          <div className="space-y-6 pr-3 pb-3 lg:col-span-5 lg:pr-0 lg:pb-0">
            <div className="relative mx-auto w-full max-w-[340px] lg:ml-auto lg:mr-3">
              <div
                className="absolute inset-0 translate-x-3 translate-y-3 rounded-[var(--radius-lg)] bg-surface-backdrop"
                aria-hidden="true"
              />
              <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-backdrop">
                {portraitSrc ? (
                  <Image
                    src={portraitSrc}
                    alt={doctorName}
                    fill
                    priority
                    sizes="(max-width: 1024px) 340px, 340px"
                    className="object-cover object-top"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center p-8">
                    <span className="font-serif text-xl text-ink-muted">{doctorName}</span>
                  </div>
                )}
              </div>
            </div>

            {config.doctor.introVideoUrl && (
              <div className="space-y-2.5 lg:pl-6">
                <p className="type-eyebrow text-ink-muted">{tAbout('videoTitle')}</p>
                <div className="aspect-video w-full overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
                  <iframe
                    src={config.doctor.introVideoUrl}
                    title={tAbout('videoTitle')}
                    loading="lazy"
                    allow="accelerometer; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <SurfaceBandStack bands={bands} startTone="surface-subtle" />
    </>
  );
}
