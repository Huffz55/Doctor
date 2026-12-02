import Image from 'next/image';
import { ArrowRight } from 'lucide-react';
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

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  const config = getSiteConfig();
  const [about, tAbout, tNav, tDisclaimer] = await Promise.all([
    getAboutProfileData(locale, { config }),
    getTranslations({ locale, namespace: 'about' }),
    getTranslations({ locale, namespace: 'nav' }),
    getTranslations({ locale, namespace: 'disclaimer' }),
  ]);

  const doctorName = resolveLocalized(config.doctor.fullName, locale);
  const doctorTitle = resolveLocalized(config.doctor.title, locale);
  const subtitle = resolveLocalized(config.doctor.subtitle, locale);
  const portraitSrc = resolveVerifiedPublicAsset(config.doctor.portraitUrl);

  const credentialsWithAssets = about.credentials.items.map((item) => ({
    ...item,
    verifiedImageSrc: resolveVerifiedPublicAsset(item.imageUrl),
  }));

  const bands: BandDescriptor[] = [
    {
      id: 'timeline',
      enabled: about.milestones.length > 0,
      content: (
        <div className="space-y-8">
          <h2 className="font-serif text-[1.625rem] font-medium leading-tight text-ink md:text-[2.125rem]">
            {tAbout('timelineTitle')}
          </h2>
          <ol className="divide-y divide-hairline border-y border-hairline bg-canvas">
            {about.milestones.map((item) => (
              <li
                key={item.id}
                className="grid grid-cols-1 gap-3 px-5 py-6 md:grid-cols-12 md:gap-6"
              >
                <div className="font-mono text-sm font-medium text-primary tabular-nums md:col-span-3">
                  {item.yearStart} — {item.yearEnd ?? tAbout('present')}
                </div>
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
          <h2 className="font-serif text-[1.625rem] font-medium leading-tight text-ink md:text-[2.125rem]">
            {tAbout('credentialsTitle')}
          </h2>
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
      id: 'intro-video',
      enabled: Boolean(config.doctor.introVideoUrl),
      content: config.doctor.introVideoUrl ? (
        <div className="space-y-6">
          <h2 className="font-serif text-[1.625rem] font-medium leading-tight text-ink md:text-[2.125rem]">
            {tAbout('videoTitle')}
          </h2>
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
      ) : null,
    },
    {
      id: 'directory',
      enabled: about.directory.length > 0,
      content: (
        <div className="space-y-8">
          <div className="max-w-2xl space-y-2.5">
            <h2 className="font-serif text-[1.625rem] font-medium leading-tight text-ink md:text-[2.125rem]">
              {tAbout('directoryTitle')}
            </h2>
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
              noResults: tAbout('noResults'),
            }}
          />
          <MedicalDisclaimer label={tDisclaimer('label')} text={about.medicalDisclaimer} />
        </div>
      ),
    },
  ];

  return (
    <>
      <section className="bg-canvas py-12 md:py-20">
        <div className="mx-auto grid w-full max-w-[1200px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-5 lg:col-span-7">
            <h1 className="font-serif text-[2rem] font-medium leading-tight tracking-[-0.02em] text-ink md:text-[2.75rem]">
              {doctorName}
            </h1>
            <p className="text-lg font-medium text-primary">{doctorTitle}</p>
            <p className="max-w-prose text-base leading-relaxed text-ink-secondary">{subtitle}</p>
            <div className="pt-2">
              <Button asChild size="lg">
                <Link href="/book">
                  {tNav('book')}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative aspect-[3/4] w-full max-w-md overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-surface-subtle lg:ml-auto">
              {portraitSrc ? (
                <Image
                  src={portraitSrc}
                  alt={doctorName}
                  fill
                  sizes="(max-width: 1024px) 100vw, 380px"
                  className="object-cover object-top"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center p-8">
                  <span className="font-serif text-xl text-ink-muted">{doctorName}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      <SurfaceBandStack bands={bands} startTone="surface-subtle" />
    </>
  );
}
