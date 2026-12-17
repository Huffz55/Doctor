'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ExternalLink, Play, X } from 'lucide-react';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Button } from '@/components/ui/button';
import type { PublishedClinicMediaItem } from '@/lib/cache/public-read-cache';
import type { Locale } from '@/lib/db/types';
import {
  buildYouTubeNoCookieEmbedUrl,
  extractYouTubeVideoId,
  isLocalMp4VideoUrl,
} from '@/lib/media/video-url';
import { cn } from '@/lib/utils';

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

interface VideoReelsShowcaseProps {
  locale: Locale;
  reels: PublishedClinicMediaItem[];
  instagramProfileUrl: string;
}

const COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    instagramProfileCta: string;
    watchOnInstagram: string;
    closeModal: string;
    playVideo: string;
    topics: {
      acne: string;
      dermoscopy: string;
      hair: string;
      laser: string;
    };
    categories: Record<PublishedClinicMediaItem['category'], string>;
  }
> = {
  az: {
    title: 'Video bələdçilər',
    subtitle:
      'Dr. Pərviz Dadaşovun dəri, saç və lazer müalicələri üzrə qısa maarifləndirici video izahları.',
    instagramProfileCta: '@dermatoloq_dr.parvizdadashov',
    watchOnInstagram: 'Instagramda izlə',
    closeModal: 'Pəncərəni bağla',
    playVideo: 'Videonu aç',
    topics: {
      acne: 'Akne müalicəsi',
      dermoscopy: 'Dermatoskopiya',
      hair: 'Saç tökülməsi',
      laser: 'Lazer prosedurları',
    },
    categories: {
      doctor: 'Həkim',
      hospital: 'Klinika',
      procedure: 'Prosedurlar',
      education: 'Maarifləndirmə',
    },
  },
  ru: {
    title: 'Видеогиды',
    subtitle:
      'Короткие образовательные видео д-ра Парвиза Дадашова о лечении кожи, волос и лазерных процедурах.',
    instagramProfileCta: '@dermatoloq_dr.parvizdadashov',
    watchOnInstagram: 'Смотреть в Instagram',
    closeModal: 'Закрыть окно',
    playVideo: 'Открыть видео',
    topics: {
      acne: 'Лечение акне',
      dermoscopy: 'Дерматоскопия',
      hair: 'Выпадение волос',
      laser: 'Лазерные процедуры',
    },
    categories: {
      doctor: 'Врач',
      hospital: 'Клиника',
      procedure: 'Процедуры',
      education: 'Обучение',
    },
  },
  en: {
    title: 'Video Guides',
    subtitle:
      'Short clinical explanations by Dr. Parviz Dadashov covering skin health, hair loss, and laser care.',
    instagramProfileCta: '@dermatoloq_dr.parvizdadashov',
    watchOnInstagram: 'Watch on Instagram',
    closeModal: 'Close dialog',
    playVideo: 'Open video',
    topics: {
      acne: 'Acne care',
      dermoscopy: 'Dermoscopy',
      hair: 'Hair loss',
      laser: 'Laser procedures',
    },
    categories: {
      doctor: 'Doctor',
      hospital: 'Clinic',
      procedure: 'Procedures',
      education: 'Education',
    },
  },
};

function getLocalizedTitle(item: PublishedClinicMediaItem, locale: Locale): string {
  if (locale === 'ru') return item.titleRu || item.titleAz;
  if (locale === 'en') return item.titleEn || item.titleAz;
  return item.titleAz;
}

function getLocalizedCaption(item: PublishedClinicMediaItem, locale: Locale): string {
  if (locale === 'ru') return item.captionRu || item.captionAz;
  if (locale === 'en') return item.captionEn || item.captionAz;
  return item.captionAz;
}

function resolveReelCategoryTag(item: PublishedClinicMediaItem, locale: Locale): string {
  const t = COPY[locale];
  const haystack = `${item.titleAz} ${item.captionAz}`.toLowerCase();
  if (haystack.includes('akne') || haystack.includes('sızanaq')) return t.topics.acne;
  if (haystack.includes('dermatoskop') || haystack.includes('xal')) return t.topics.dermoscopy;
  if (haystack.includes('saç') || haystack.includes('trixo')) return t.topics.hair;
  if (haystack.includes('lazer')) return t.topics.laser;
  return t.categories[item.category];
}

const REEL_STAGGER_CLASSES = [
  'reel-stagger-0',
  'reel-stagger-1',
  'reel-stagger-2',
  'reel-stagger-3',
] as const;

const REEL_FRAME_CLASSES = [
  'reel-frame-0',
  'reel-frame-1',
  'reel-frame-2',
  'reel-frame-3',
] as const;

const REEL_REVEAL_DELAY_CLASSES = [
  'reel-reveal-delay-0',
  'reel-reveal-delay-1',
  'reel-reveal-delay-2',
  'reel-reveal-delay-3',
] as const;

export function VideoReelsShowcase({
  locale,
  reels,
  instagramProfileUrl,
}: VideoReelsShowcaseProps) {
  const t = COPY[locale];
  const [selectedReel, setSelectedReel] = useState<PublishedClinicMediaItem | null>(null);
  const [isRevealed, setIsRevealed] = useState(false);
  const galleryRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = galleryRef.current;
    if (!node) return;

    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const raf = window.requestAnimationFrame(() => setIsRevealed(true));
      return () => window.cancelAnimationFrame(raf);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.08, rootMargin: '0px 0px -24px 0px' }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!selectedReel) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSelectedReel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedReel]);

  if (reels.length === 0) return null;

  const activeYoutubeId = selectedReel?.videoUrl
    ? extractYouTubeVideoId(selectedReel.videoUrl)
    : null;
  const activeIsMp4 = selectedReel?.videoUrl ? isLocalMp4VideoUrl(selectedReel.videoUrl) : false;

  return (
    <div className="space-y-10 text-on-anchor" data-testid="video-reels-showcase">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <EditorialReveal direction="fromLeft" className="max-w-2xl">
          <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
            {t.title}
          </h2>
        </EditorialReveal>

        <EditorialReveal direction="fromRight" delay={0.08} className="shrink-0">
          <Button
            asChild
            variant="inverse-outline"
            size="default"
            className="border-on-anchor/30 bg-on-anchor/8 text-on-anchor hover:border-accent-warm/70 hover:bg-on-anchor/15"
          >
            <a href={instagramProfileUrl} target="_blank" rel="noopener noreferrer">
              <InstagramIcon className="h-4 w-4 text-accent-warm" />
              <span>{t.instagramProfileCta}</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </Button>
        </EditorialReveal>
      </div>

      <div
        ref={galleryRef}
        data-revealed={isRevealed ? 'true' : 'false'}
        className="overflow-x-clip py-1"
      >
        <div className="reel-mobile-strip reel-asymmetric-grid flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-2 md:items-start md:gap-6 md:overflow-visible md:pb-0 lg:gap-7">
          {reels.map((reel, index) => {
            const title = getLocalizedTitle(reel, locale);
            const imageSrc = reel.imageUrl ?? '/images/dr-parviz/doctor-desk-consult.jpg';
            const slot = index % 4;

            return (
              <div
                key={reel.id}
                className={cn(
                  'reel-reveal-item w-[78vw] max-w-[290px] shrink-0 snap-center md:w-auto md:max-w-none',
                  REEL_REVEAL_DELAY_CLASSES[slot],
                  REEL_STAGGER_CLASSES[slot]
                )}
              >
                <button
                  type="button"
                  data-testid="video-reel-card"
                  onClick={() => setSelectedReel(reel)}
                  aria-label={`${t.playVideo}: ${title}`}
                  className={cn(
                    'reel-editorial-card group relative flex aspect-[9/14] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-3xl bg-primary-active text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm lg:aspect-auto',
                    REEL_FRAME_CLASSES[slot]
                  )}
                >
                  <Image
                    src={imageSrc}
                    alt={title}
                    fill
                    loading="eager"
                    unoptimized={imageSrc.startsWith('/api/')}
                    sizes="(max-width: 768px) 78vw, (max-width: 1024px) 48vw, 26vw"
                    className={
                      reel.category === 'doctor'
                        ? 'object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.035]'
                        : 'object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]'
                    }
                  />

                  {/* Subtle bottom contrast scrim for AA legibility */}
                  <div
                    className="reel-card-scrim pointer-events-none absolute inset-0"
                    aria-hidden="true"
                  />

                  {/* Whisper-minimal centered frosted-glass play button */}
                  <div
                    className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
                    aria-hidden="true"
                  >
                    <span className="reel-play-glass inline-flex h-11 w-11 items-center justify-center rounded-full text-on-anchor">
                      <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
                    </span>
                  </div>

                  {/* Clean minimal bottom-left title */}
                  <div className="relative z-10 p-5 pt-10">
                    <h3 className="line-clamp-2 font-serif text-base font-medium leading-snug text-on-anchor lg:text-[1.0625rem]">
                      {title}
                    </h3>
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Video Preview Modal */}
      {selectedReel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={getLocalizedTitle(selectedReel, locale)}
          data-lenis-prevent
          data-testid="video-reel-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 p-4 backdrop-blur-xs"
          onClick={() => setSelectedReel(null)}
        >
          <div
            className="relative flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-4">
              <div className="min-w-0">
                <p className="text-xs font-medium text-primary">
                  {resolveReelCategoryTag(selectedReel, locale)}
                  {selectedReel.durationLabel ? ` · ${selectedReel.durationLabel}` : ''}
                </p>
                <h3 className="truncate font-serif text-lg font-medium text-ink">
                  {getLocalizedTitle(selectedReel, locale)}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReel(null)}
                aria-label={t.closeModal}
                data-testid="video-reel-modal-close"
                className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div data-lenis-prevent className="overflow-y-auto p-5">
              {activeYoutubeId ? (
                <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-hairline bg-ink">
                  <iframe
                    src={buildYouTubeNoCookieEmbedUrl(activeYoutubeId)}
                    title={getLocalizedTitle(selectedReel, locale)}
                    className="h-full w-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                </div>
              ) : activeIsMp4 && selectedReel.videoUrl ? (
                <div className="relative mx-auto aspect-[9/16] max-h-[65vh] w-full max-w-[340px] overflow-hidden rounded-xl border border-hairline bg-ink">
                  <video
                    controls
                    playsInline
                    preload="metadata"
                    poster={selectedReel.imageUrl ?? undefined}
                    className="h-full w-full object-contain"
                  >
                    <source src={selectedReel.videoUrl} type="video/mp4" />
                  </video>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-12 sm:items-center">
                  <div className="relative mx-auto aspect-[9/16] w-full max-w-[240px] overflow-hidden rounded-xl border border-hairline bg-surface-backdrop sm:col-span-5">
                    <Image
                      src={selectedReel.imageUrl ?? '/images/dr-parviz/doctor-desk-consult.jpg'}
                      alt={getLocalizedTitle(selectedReel, locale)}
                      fill
                      unoptimized={(selectedReel.imageUrl ?? '').startsWith('/api/')}
                      sizes="240px"
                      className={
                        selectedReel.category === 'doctor'
                          ? 'object-cover object-top'
                          : 'object-cover'
                      }
                    />
                  </div>
                  <div className="space-y-4 sm:col-span-7">
                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {getLocalizedCaption(selectedReel, locale) || t.subtitle}
                    </p>
                    <Button asChild variant="primary" size="default">
                      <a
                        href={selectedReel.videoUrl || instagramProfileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        data-testid="watch-on-instagram-link"
                      >
                        <InstagramIcon className="h-4 w-4" />
                        <span>{t.watchOnInstagram}</span>
                        <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      </a>
                    </Button>
                  </div>
                </div>
              )}

              {(activeYoutubeId || activeIsMp4) && (
                <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {getLocalizedCaption(selectedReel, locale) && (
                    <p className="text-sm leading-relaxed text-ink-secondary">
                      {getLocalizedCaption(selectedReel, locale)}
                    </p>
                  )}
                  <Button asChild variant="secondary" size="sm" className="shrink-0">
                    <a
                      href={instagramProfileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid="watch-on-instagram-link"
                    >
                      <InstagramIcon className="h-4 w-4" />
                      <span>{t.watchOnInstagram}</span>
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
