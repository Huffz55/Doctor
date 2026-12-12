'use client';

import { useEffect, useState } from 'react';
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
    communityLine: string;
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
    communityLine: '21K+ izləyici · @dermatoloq_dr.parvizdadashov',
    instagramProfileCta: 'Instagram səhifəsi',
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
    communityLine: '21K+ подписчиков · @dermatoloq_dr.parvizdadashov',
    instagramProfileCta: 'Страница Instagram',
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
    title: 'Video guides',
    subtitle:
      'Short clinical explanations by Dr. Parviz Dadashov covering skin health, hair loss, and laser care.',
    communityLine: '21K+ followers · @dermatoloq_dr.parvizdadashov',
    instagramProfileCta: 'Instagram page',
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

export function VideoReelsShowcase({
  locale,
  reels,
  instagramProfileUrl,
}: VideoReelsShowcaseProps) {
  const t = COPY[locale];
  const [selectedReel, setSelectedReel] = useState<PublishedClinicMediaItem | null>(null);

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
        <EditorialReveal direction="fromLeft" className="max-w-2xl space-y-3">
          <h2 className="font-serif text-[clamp(1.65rem,2.5vw,2.25rem)] font-medium leading-[1.16] tracking-[-0.015em] text-on-anchor">
            {t.title}
          </h2>
          <p className="text-base leading-relaxed text-on-anchor-muted">{t.subtitle}</p>
          <p className="inline-flex items-center gap-2 text-sm font-medium text-accent-warm-border">
            <InstagramIcon className="h-4 w-4 shrink-0 text-accent-warm" />
            <span>{t.communityLine}</span>
          </p>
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

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {reels.map((reel, index) => {
          const title = getLocalizedTitle(reel, locale);
          const tag = resolveReelCategoryTag(reel, locale);
          const imageSrc = reel.imageUrl ?? '/images/showcase/acne-skincare.jpg';
          const direction = index < 2 ? 'fromLeft' : 'fromRight';

          return (
            <EditorialReveal
              key={reel.id}
              direction={direction}
              delay={index * 0.07}
              className="h-full"
            >
              <button
                type="button"
                data-testid="video-reel-card"
                onClick={() => setSelectedReel(reel)}
                aria-label={`${t.playVideo}: ${title}`}
                className="group relative flex aspect-[9/16] w-full cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-on-anchor/18 bg-primary-active text-left transition-all duration-300 hover:-translate-y-1 hover:border-accent-warm/75 hover:shadow-[0_24px_48px_-18px_rgba(0,0,0,0.6)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm"
              >
                <Image
                  src={imageSrc}
                  alt={title}
                  fill
                  loading="eager"
                  unoptimized={imageSrc.startsWith('/api/')}
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                  className={
                    reel.category === 'doctor'
                      ? 'object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]'
                      : 'object-cover transition-transform duration-500 group-hover:scale-[1.04]'
                  }
                />

                {/* Subtle bottom contrast scrim */}
                <div
                  className="reel-card-scrim pointer-events-none absolute inset-0"
                  aria-hidden="true"
                />

                {/* Top row: Category Tag & Duration Badge */}
                <div className="relative z-10 flex items-start justify-between gap-2 p-4">
                  <span className="rounded-full bg-surface-elevated/92 px-3 py-1 text-xs font-medium text-ink shadow-xs">
                    {tag}
                  </span>
                  {reel.durationLabel && (
                    <span className="rounded-full border border-on-anchor/20 bg-cinema/80 px-2.5 py-1 font-mono text-xs font-medium text-on-anchor tabular-nums backdrop-blur-xs">
                      {reel.durationLabel}
                    </span>
                  )}
                </div>

                {/* Center Frosted Play Button */}
                <div className="relative z-10 flex items-center justify-center">
                  <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-on-anchor/60 bg-canvas/92 text-cinema shadow-md backdrop-blur-xs transition-transform duration-200 group-hover:scale-105">
                    <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden="true" />
                  </span>
                </div>

                {/* Bottom Title */}
                <div className="relative z-10 space-y-1.5 p-4 pt-6">
                  <h3 className="line-clamp-2 font-serif text-lg font-medium leading-snug text-on-anchor">
                    {title}
                  </h3>
                </div>
              </button>
            </EditorialReveal>
          );
        })}
      </div>

      {/* Video Preview Modal */}
      {selectedReel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={getLocalizedTitle(selectedReel, locale)}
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

            <div className="overflow-y-auto p-5">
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
                      src={selectedReel.imageUrl ?? '/images/showcase/acne-skincare.jpg'}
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
