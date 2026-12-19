import { hasLocale } from 'next-intl';
import { setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { SurfaceBandStack, type BandDescriptor } from '@/components/layout/surface-band';
import { AiScanShowcase } from '@/components/showcase/ai-scan-showcase';
import { BeforeAfterShowcase } from '@/components/showcase/before-after-showcase';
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

  const [config, home, clinicMedia] = await Promise.all([
    getResolvedClinicConfig(),
    getHomeShowcaseData(locale),
    getPublishedClinicMedia(),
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

  const bands: BandDescriptor[] = [
    {
      id: 'ai-showcase',
      enabled: true,
      tone: 'petrol',
      topCurve: false,
      bottomCurve: 'arch',
      className:
        'hero-curtain-surface relative z-10 md:rounded-t-[36px] motion-reduce:rounded-t-none',
      content: <AiScanShowcase />,
    },
    {
      id: 'specialties',
      enabled: home.specialties.length > 0,
      tone: 'surface-subtle',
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
      fullBleed: true,
      content: <DeviceShowcase locale={locale} devices={home.devices.items} />,
    },
    {
      id: 'video-reels',
      enabled: videoReels.length > 0,
      tone: 'surface-subtle',
      content: <VideoReelsShowcase locale={locale} reels={videoReels} />,
    },
    {
      id: 'before-after',
      enabled: home.beforeAfter.enabled,
      tone: 'canvas',
      content: (
        <BeforeAfterShowcase locale={locale} cases={home.beforeAfter.items} showFilters={false} />
      ),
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
      id: 'faq',
      enabled: home.faqs.length > 0,
      tone: 'surface-subtle',
      content: <PrepFaqSection locale={locale} faqs={home.faqs} config={config} />,
    },
  ];

  return (
    <div className="relative">
      <HeroSection locale={locale} config={config} portraitSrc={portraitSrc} />
      <div className="relative z-10">
        <SurfaceBandStack bands={bands} startTone="canvas" />
        <FinalCtaBand locale={locale} />
      </div>
    </div>
  );
}
