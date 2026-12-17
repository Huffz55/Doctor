'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import type { PublishedClinicMediaItem } from '@/lib/cache/public-read-cache';
import type { Locale } from '@/lib/db/types';

interface ClinicPhotoGalleryProps {
  locale: Locale;
  photos: PublishedClinicMediaItem[];
}

const MAX_COMPACT_GALLERY_PHOTOS = 4;

const COPY: Record<
  Locale,
  {
    title: string;
    categories: Record<PublishedClinicMediaItem['category'], string>;
    closeLightbox: string;
    prevPhoto: string;
    nextPhoto: string;
    openPhoto: string;
  }
> = {
  az: {
    title: 'Klinika Atmosferi və Həkim Fəaliyyəti',
    categories: {
      doctor: 'Həkim',
      hospital: 'Klinika',
      procedure: 'Prosedurlar',
      education: 'Maarifləndirmə',
    },
    closeLightbox: 'Şəkli bağla',
    prevPhoto: 'Əvvəlki şəkil',
    nextPhoto: 'Növbəti şəkil',
    openPhoto: 'Şəkli böyüt',
  },
  ru: {
    title: 'Атмосфера клиники и работа врача',
    categories: {
      doctor: 'Врач',
      hospital: 'Клиника',
      procedure: 'Процедуры',
      education: 'Обучение',
    },
    closeLightbox: 'Закрыть фото',
    prevPhoto: 'Предыдущее фото',
    nextPhoto: 'Следующее фото',
    openPhoto: 'Увеличить фото',
  },
  en: {
    title: 'Clinic Atmosphere and Medical Practice',
    categories: {
      doctor: 'Doctor',
      hospital: 'Clinic',
      procedure: 'Procedures',
      education: 'Education',
    },
    closeLightbox: 'Close photo',
    prevPhoto: 'Previous photo',
    nextPhoto: 'Next photo',
    openPhoto: 'Enlarge photo',
  },
};

function getLocalizedTitle(item: PublishedClinicMediaItem, locale: Locale): string {
  if (locale === 'ru') return item.titleRu || item.titleAz;
  if (locale === 'en') return item.titleEn || item.titleAz;
  return item.titleAz;
}

export function ClinicPhotoGallery({ locale, photos }: ClinicPhotoGalleryProps) {
  const t = COPY[locale];
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const curatedPhotos = useMemo(() => photos.slice(0, MAX_COMPACT_GALLERY_PHOTOS), [photos]);

  const handlePrev = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || curatedPhotos.length === 0) return null;
      return (prev - 1 + curatedPhotos.length) % curatedPhotos.length;
    });
  }, [curatedPhotos.length]);

  const handleNext = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || curatedPhotos.length === 0) return null;
      return (prev + 1) % curatedPhotos.length;
    });
  }, [curatedPhotos.length]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setLightboxIndex(null);
      if (event.key === 'ArrowLeft') handlePrev();
      if (event.key === 'ArrowRight') handleNext();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleNext, handlePrev, lightboxIndex]);

  if (curatedPhotos.length === 0) return null;

  const activePhoto = lightboxIndex !== null ? (curatedPhotos[lightboxIndex] ?? null) : null;

  return (
    <div className="space-y-8" data-testid="clinic-photo-gallery">
      <EditorialReveal direction="fromLeft" className="max-w-2xl">
        <h2 className="type-h2">{t.title}</h2>
      </EditorialReveal>

      {/* Compact Single-Row 4-Column Curated Gallery */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
        {curatedPhotos.map((photo, index) => {
          const title = getLocalizedTitle(photo, locale);
          const imageSrc = photo.imageUrl ?? '/images/showcase/clinic-room-real.jpg';

          return (
            <button
              key={photo.id}
              type="button"
              data-testid="clinic-gallery-photo"
              data-category={photo.category}
              onClick={() => setLightboxIndex(index)}
              aria-label={`${t.openPhoto}: ${title}`}
              className="group relative block aspect-[4/3] w-full cursor-pointer overflow-hidden rounded-xl border border-hairline bg-surface-backdrop text-left transition-all duration-300 hover:-translate-y-0.5 hover:border-accent-warm-border hover:shadow-[0_18px_36px_-18px_rgba(8,34,54,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Image
                src={imageSrc}
                alt={title}
                fill
                loading="eager"
                unoptimized={imageSrc.startsWith('/api/')}
                sizes="(max-width: 1024px) 50vw, 25vw"
                className={
                  photo.category === 'doctor' || imageSrc.includes('/dr-parviz/')
                    ? 'object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]'
                    : 'object-cover object-center transition-transform duration-700 group-hover:scale-[1.03]'
                }
              />

              <div
                className="photo-editorial-scrim pointer-events-none absolute inset-0 opacity-85 transition-opacity duration-300 group-hover:opacity-100"
                aria-hidden="true"
              />

              <div className="absolute inset-x-0 bottom-0 z-10 p-3.5 text-on-anchor sm:p-4">
                <h3 className="line-clamp-2 font-serif text-sm font-medium leading-snug text-on-anchor sm:text-base">
                  {title}
                </h3>
              </div>
            </button>
          );
        })}
      </div>

      {/* Full-Screen Photo Lightbox */}
      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={getLocalizedTitle(activePhoto, locale)}
          data-lenis-prevent
          data-testid="clinic-photo-lightbox"
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/85 p-4 backdrop-blur-xs"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-hairline bg-canvas shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-4 border-b border-hairline px-5 py-3.5">
              <div className="flex items-center gap-3">
                <span className="rounded-full bg-primary-subtle px-2.5 py-0.5 text-xs font-medium text-primary">
                  {t.categories[activePhoto.category]}
                </span>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {lightboxIndex + 1} / {curatedPhotos.length}
                </span>
              </div>

              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label={t.closeLightbox}
                data-testid="lightbox-close-button"
                className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-hairline bg-canvas text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <div className="relative aspect-[16/10] w-full bg-surface-backdrop">
              <Image
                src={activePhoto.imageUrl ?? '/images/showcase/clinic-room-real.jpg'}
                alt={getLocalizedTitle(activePhoto, locale)}
                fill
                unoptimized={(activePhoto.imageUrl ?? '').startsWith('/api/')}
                sizes="(max-width: 1024px) 100vw, 896px"
                className="bg-surface-subtle object-contain"
              />

              {curatedPhotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label={t.prevPhoto}
                    data-testid="lightbox-prev-button"
                    className="absolute top-1/2 left-3 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-hairline bg-canvas/92 text-ink shadow-md transition-colors hover:bg-canvas"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label={t.nextPhoto}
                    data-testid="lightbox-next-button"
                    className="absolute top-1/2 right-3 inline-flex h-11 w-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-hairline bg-canvas/92 text-ink shadow-md transition-colors hover:bg-canvas"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <div className="px-5 py-4">
              <h3 className="font-serif text-lg font-medium text-ink">
                {getLocalizedTitle(activePhoto, locale)}
              </h3>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
