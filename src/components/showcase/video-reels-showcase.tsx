'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { Play, X } from 'lucide-react';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { PublishedClinicMediaItem } from '@/lib/cache/public-read-cache';
import type { Locale } from '@/lib/db/types';
import {
  buildYouTubeNoCookieEmbedUrl,
  extractYouTubeVideoId,
  isLocalMp4VideoUrl,
} from '@/lib/media/video-url';
import { cn } from '@/lib/utils';

interface VideoReelsShowcaseProps {
  locale: Locale;
  reels: PublishedClinicMediaItem[];
}

const COPY: Record<
  Locale,
  {
    title: string;
    closeModal: string;
    playVideo: string;
  }
> = {
  az: {
    title: 'Video bələdçilər',
    closeModal: 'Pəncərəni bağla',
    playVideo: 'Videonu aç',
  },
  ru: {
    title: 'Видеогиды',
    closeModal: 'Закрыть окно',
    playVideo: 'Открыть видео',
  },
  en: {
    title: 'Video Guides',
    closeModal: 'Close dialog',
    playVideo: 'Open video',
  },
};

function getLocalizedTitle(item: PublishedClinicMediaItem, locale: Locale): string {
  if (locale === 'ru') return item.titleRu || item.titleAz;
  if (locale === 'en') return item.titleEn || item.titleAz;
  return item.titleAz;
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

export function VideoReelsShowcase({ locale, reels }: VideoReelsShowcaseProps) {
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
    <div className="space-y-10 text-ink" data-testid="video-reels-showcase">
      <EditorialReveal direction="fromLeft" className="max-w-2xl">
        <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-ink">
          {t.title}
        </h2>
      </EditorialReveal>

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
                    'reel-editorial-card group relative flex aspect-[9/14] w-full cursor-pointer flex-col justify-end overflow-hidden rounded-3xl bg-cinema text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:aspect-auto',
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

      {/* Sleek Frameless Dark Cinema Lightbox */}
      {selectedReel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={getLocalizedTitle(selectedReel, locale)}
          data-lenis-prevent
          data-testid="video-reel-modal"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 backdrop-blur-md sm:p-8"
          onClick={() => setSelectedReel(null)}
        >
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              setSelectedReel(null);
            }}
            aria-label={t.closeModal}
            data-testid="video-reel-modal-close"
            className="video-lightbox-close fixed right-4 top-4 z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-on-anchor focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-on-anchor sm:right-6 sm:top-6"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>

          {activeYoutubeId ? (
            <div
              className="video-lightbox-frame relative aspect-video max-h-[86vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-black"
              onClick={(event) => event.stopPropagation()}
            >
              <iframe
                src={buildYouTubeNoCookieEmbedUrl(activeYoutubeId)}
                title={getLocalizedTitle(selectedReel, locale)}
                className="h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
          ) : activeIsMp4 && selectedReel.videoUrl ? (
            <div
              className="video-lightbox-frame relative aspect-[9/16] max-h-[86vh] w-[min(92vw,calc(86vh*9/16),428px)] overflow-hidden rounded-2xl bg-black"
              onClick={(event) => event.stopPropagation()}
            >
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
            <div
              className="video-lightbox-frame relative aspect-[9/16] max-h-[86vh] w-[min(92vw,calc(86vh*9/16),428px)] overflow-hidden rounded-2xl bg-black"
              onClick={(event) => event.stopPropagation()}
            >
              <Image
                src={selectedReel.imageUrl ?? '/images/dr-parviz/doctor-desk-consult.jpg'}
                alt={getLocalizedTitle(selectedReel, locale)}
                fill
                unoptimized={(selectedReel.imageUrl ?? '').startsWith('/api/')}
                sizes="(max-width: 768px) 92vw, 428px"
                className={
                  selectedReel.category === 'doctor' ? 'object-cover object-top' : 'object-cover'
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
