import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SurfaceBandStack, type BandDescriptor } from '@/components/layout/surface-band';
import { AiScanShowcase } from '@/components/showcase/ai-scan-showcase';
import { BeforeAfterShowcase } from '@/components/showcase/before-after-showcase';
import { ClinicPhotoGallery } from '@/components/showcase/clinic-photo-gallery';
import { ClinicalTrustMarquee } from '@/components/showcase/clinical-trust-marquee';
import { DeviceShowcase } from '@/components/showcase/device-showcase';
import { DoctorStoryBand } from '@/components/showcase/doctor-story-band';
import { FinalCtaBand } from '@/components/showcase/final-cta-band';
import { FeaturedGuides } from '@/components/showcase/featured-guides';
import { FirstVisitSteps } from '@/components/showcase/first-visit-steps';
import { HeroSection } from '@/components/showcase/hero-section';
import { PrepFaqSection } from '@/components/showcase/prep-faq-section';
import { RegionalScheduleSummary } from '@/components/showcase/regional-schedule-summary';
import { ReviewSummary } from '@/components/showcase/review-summary';
import { SpecialtyGrid } from '@/components/showcase/specialty-grid';
import { SymptomQuickNav } from '@/components/showcase/symptom-quick-nav';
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

  const [config, home, clinicMedia, tHero] = await Promise.all([
    getResolvedClinicConfig(),
    getHomeShowcaseData(locale),
    getPublishedClinicMedia(),
    getTranslations({ locale, namespace: 'hero' }),
  ]);
  const portraitSrc = resolveVerifiedPublicAsset(config.doctor.portraitUrl);
  const versionedMedia = clinicMedia.map((item) => ({
    ...item,
    imageUrl:
      item.imageUrl && !item.imageUrl.startsWith('/api/')
        ? (resolveVerifiedPublicAsset(item.imageUrl) ?? item.imageUrl)
        : item.imageUrl,
  }));
  const videoReels = versionedMedia.filter((item) => item.mediaType === 'video_reel');
  const galleryPhotos = versionedMedia.filter((item) => item.mediaType === 'photo');

  const bands: BandDescriptor[] = [
    {
      id: 'ai-showcase',
      enabled: true,
      tone: 'petrol',
      topCurve: 'wave',
      bottomCurve: 'arch',
      content: <AiScanShowcase />,
    },
    {
      id: 'specialties',
      enabled: home.specialties.length > 0,
      tone: 'canvas',
      content: (
        <div className="space-y-10">
          <SymptomQuickNav locale={locale} />
          <SpecialtyGrid locale={locale} specialties={home.specialties} />
        </div>
      ),
    },
    {
      id: 'doctor-story',
      enabled: true,
      tone: 'canvas',
      content: <DoctorStoryBand locale={locale} config={config} portraitSrc={portraitSrc} />,
    },
    {
      id: 'first-visit',
      enabled: true,
      tone: 'canvas',
      content: <FirstVisitSteps locale={locale} />,
    },
    {
      id: 'schedule',
      enabled: home.schedule.enabled,
      tone: 'canvas',
      content: <RegionalScheduleSummary locale={locale} config={config} schedule={home.schedule} />,
    },
    {
      id: 'devices',
      enabled: home.devices.enabled,
      tone: 'canvas',
      content: <DeviceShowcase locale={locale} devices={home.devices.items} />,
    },
    {
      id: 'video-reels',
      enabled: videoReels.length > 0,
      tone: 'petrol',
      topCurve: 'wave',
      bottomCurve: 'slant-soft',
      content: (
        <VideoReelsShowcase
          locale={locale}
          reels={videoReels}
          instagramProfileUrl={config.socials.instagram}
        />
      ),
    },
    {
      id: 'before-after',
      enabled: home.beforeAfter.enabled,
      tone: 'canvas',
      content: <BeforeAfterShowcase locale={locale} cases={home.beforeAfter.items} />,
    },
    {
      id: 'reviews',
      enabled: home.reviews.enabled,
      tone: 'canvas',
      content: <ReviewSummary locale={locale} reviews={home.reviews} />,
    },
    {
      id: 'guides',
      enabled: home.featuredArticles.length > 0,
      tone: 'canvas',
      content: <FeaturedGuides locale={locale} articles={home.featuredArticles} />,
    },
    {
      id: 'clinic-gallery',
      enabled: galleryPhotos.length > 0,
      tone: 'canvas',
      content: <ClinicPhotoGallery locale={locale} photos={galleryPhotos} />,
    },
    {
      id: 'faq',
      enabled: home.faqs.length > 0,
      tone: 'canvas',
      content: <PrepFaqSection locale={locale} faqs={home.faqs} config={config} />,
    },
  ];

  return (
    <>
      <HeroSection locale={locale} config={config} portraitSrc={portraitSrc} />
      <ClinicalTrustMarquee ariaLabel={tHero('trustStripLabel')} />
      <SurfaceBandStack bands={bands} startTone="canvas" />
      <FinalCtaBand locale={locale} />
    </>
  );
}
