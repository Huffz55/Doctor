import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SurfaceBandStack, type BandDescriptor } from '@/components/layout/surface-band';
import { AiScanShowcase } from '@/components/showcase/ai-scan-showcase';
import { BeforeAfterShowcase } from '@/components/showcase/before-after-showcase';
import { ClinicPhotoGallery } from '@/components/showcase/clinic-photo-gallery';
import { DeviceShowcase } from '@/components/showcase/device-showcase';
import { DoctorStoryBand } from '@/components/showcase/doctor-story-band';
import { FinalCtaBand } from '@/components/showcase/final-cta-band';
import { FeaturedGuides } from '@/components/showcase/featured-guides';
import { FirstVisitSteps } from '@/components/showcase/first-visit-steps';
import { HeroSection } from '@/components/showcase/hero-section';
import { MetricsStrip } from '@/components/showcase/metrics-strip';
import { PrepFaqSection } from '@/components/showcase/prep-faq-section';
import { RegionalScheduleSummary } from '@/components/showcase/regional-schedule-summary';
import { ReviewSummary } from '@/components/showcase/review-summary';
import { SpecialtyGrid } from '@/components/showcase/specialty-grid';
import { VideoReelsShowcase } from '@/components/showcase/video-reels-showcase';
import { routing } from '@/i18n/routing';
import { getPublishedClinicMedia } from '@/lib/cache/public-read-cache';
import { resolveVerifiedPublicAsset } from '@/lib/media/resolve-asset';
import { getHomeShowcaseData } from '@/modules/clinical-cms';
import { getResolvedClinicConfig } from '@/modules/site-config';

export const dynamic = 'force-dynamic';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }
  setRequestLocale(locale);

  const [config, home, clinicMedia] = await Promise.all([
    getResolvedClinicConfig(),
    getHomeShowcaseData(locale),
    getPublishedClinicMedia(),
  ]);
  const portraitSrc = resolveVerifiedPublicAsset(config.doctor.portraitUrl);
  const videoReels = clinicMedia.filter((item) => item.mediaType === 'video_reel');
  const galleryPhotos = clinicMedia.filter((item) => item.mediaType === 'photo');

  const bands: BandDescriptor[] = [
    {
      id: 'ai-showcase',
      enabled: true,
      content: <AiScanShowcase />,
    },
    {
      id: 'specialties',
      enabled: home.specialties.length > 0,
      content: <SpecialtyGrid locale={locale} specialties={home.specialties} />,
    },
    {
      id: 'doctor-story',
      enabled: true,
      content: <DoctorStoryBand locale={locale} config={config} portraitSrc={portraitSrc} />,
    },
    {
      id: 'video-reels',
      enabled: videoReels.length > 0,
      content: (
        <VideoReelsShowcase
          locale={locale}
          reels={videoReels}
          instagramProfileUrl={config.socials.instagram}
        />
      ),
    },
    {
      id: 'clinic-gallery',
      enabled: galleryPhotos.length > 0,
      content: <ClinicPhotoGallery locale={locale} photos={galleryPhotos} />,
    },
    {
      id: 'first-visit',
      enabled: true,
      content: <FirstVisitSteps locale={locale} />,
    },
    {
      id: 'schedule',
      enabled: home.schedule.enabled,
      content: <RegionalScheduleSummary locale={locale} config={config} schedule={home.schedule} />,
    },
    {
      id: 'devices',
      enabled: home.devices.enabled,
      content: <DeviceShowcase locale={locale} devices={home.devices.items} />,
    },
    {
      id: 'before-after',
      enabled: home.beforeAfter.enabled,
      content: <BeforeAfterShowcase locale={locale} cases={home.beforeAfter.items} />,
    },
    {
      id: 'reviews',
      enabled: home.reviews.enabled,
      content: <ReviewSummary locale={locale} reviews={home.reviews} />,
    },
    {
      id: 'guides',
      enabled: home.featuredArticles.length > 0,
      content: <FeaturedGuides locale={locale} articles={home.featuredArticles} />,
    },
    {
      id: 'faq',
      enabled: home.faqs.length > 0,
      content: <PrepFaqSection locale={locale} faqs={home.faqs} config={config} />,
    },
  ];

  return (
    <>
      <div className="lg:flex lg:min-h-[calc(100svh-65px)] lg:flex-col">
        <HeroSection locale={locale} config={config} portraitSrc={portraitSrc} />
        <MetricsStrip
          locale={locale}
          experienceYears={config.doctor.experienceYears}
          specialtyCount={home.specialties.length}
        />
      </div>
      <SurfaceBandStack bands={bands} startTone="surface-subtle" />
      <FinalCtaBand locale={locale} />
    </>
  );
}
