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

type FilterCategory = 'all' | 'doctor' | 'hospital' | 'procedure';

const COPY: Record<
  Locale,
  {
    title: string;
    subtitle: string;
    filters: Record<FilterCategory, string>;
    categories: Record<PublishedClinicMediaItem['category'], string>;
    closeLightbox: string;
    prevPhoto: string;
    nextPhoto: string;
    openPhoto: string;
  }
> = {
  az: {
    title: 'Klinika Atmosferi və Həkim Fəaliyyəti',
    subtitle:
      'Məlhəm Beynəlxalq Hospitalda müayinə otaqları, dermatoskopik diaqnostika və Dr. Pərviz Dadaşovun gündəlik klinik fəaliyyəti.',
    filters: {
      all: 'Hamısı',
      doctor: 'Həkim',
      hospital: 'Klinika',
      procedure: 'Prosedurlar',
    },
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
    subtitle:
      'Кабинеты приёма в Məlhəm Beynəlxalq Hospital, дерматоскопическая диагностика и клиническая практика д-ра Парвиза Дадашова.',
    filters: {
      all: 'Все',
      doctor: 'Врач',
      hospital: 'Клиника',
      procedure: 'Процедуры',
    },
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
    subtitle:
      'Consultation suites at Malham International Hospital, dermoscopy diagnostics, and Dr. Parviz Dadashov in clinical practice.',
    filters: {
      all: 'All',
      doctor: 'Doctor',
      hospital: 'Clinic',
      procedure: 'Procedures',
    },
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

function getLocalizedCaption(item: PublishedClinicMediaItem, locale: Locale): string {
  if (locale === 'ru') return item.captionRu || item.captionAz;
  if (locale === 'en') return item.captionEn || item.captionAz;
  return item.captionAz;
}

export function ClinicPhotoGallery({ locale, photos }: ClinicPhotoGalleryProps) {
  const t = COPY[locale];
  const [activeFilter, setActiveFilter] = useState<FilterCategory>('all');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredPhotos = useMemo(() => {
    if (activeFilter === 'all') return photos;
    return photos.filter((photo) => photo.category === activeFilter);
  }, [activeFilter, photos]);

  const leftColumn = useMemo(
    () => filteredPhotos.map((item, idx) => ({ item, idx })).filter(({ idx }) => idx % 2 === 0),
    [filteredPhotos]
  );

  const rightColumn = useMemo(
    () => filteredPhotos.map((item, idx) => ({ item, idx })).filter(({ idx }) => idx % 2 === 1),
    [filteredPhotos]
  );

  const handlePrev = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return null;
      return (prev - 1 + filteredPhotos.length) % filteredPhotos.length;
    });
  }, [filteredPhotos.length]);

  const handleNext = useCallback(() => {
    setLightboxIndex((prev) => {
      if (prev === null || filteredPhotos.length === 0) return null;
      return (prev + 1) % filteredPhotos.length;
    });
  }, [filteredPhotos.length]);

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

  if (photos.length === 0) return null;

  const filterKeys: FilterCategory[] = ['all', 'doctor', 'hospital', 'procedure'];
  const activePhoto = lightboxIndex !== null ? (filteredPhotos[lightboxIndex] ?? null) : null;

  const renderPhotoCard = (
    photo: PublishedClinicMediaItem,
    globalIndex: number,
    columnSide: 'left' | 'right',
    rowInColumn: number
  ) => {
    const title = getLocalizedTitle(photo, locale);
    const caption = getLocalizedCaption(photo, locale);
    const imageSrc = photo.imageUrl ?? '/images/showcase/clinic-reception.jpg';
    const isTallFrame =
      (columnSide === 'left' && rowInColumn % 2 === 0) ||
      (columnSide === 'right' && rowInColumn % 2 === 1);

    return (
      <EditorialReveal
        key={photo.id}
        direction={columnSide === 'left' ? 'fromLeft' : 'fromRight'}
        delay={rowInColumn * 0.08}
      >
        <button
          type="button"
          data-testid="clinic-gallery-photo"
          data-category={photo.category}
          onClick={() => setLightboxIndex(globalIndex)}
          aria-label={`${t.openPhoto}: ${title}`}
          className={`group relative block w-full cursor-pointer overflow-hidden rounded-2xl border border-hairline bg-surface-backdrop text-left transition-all duration-300 hover:border-primary/40 hover:shadow-[0_18px_36px_-18px_rgba(8,34,54,0.22)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
            isTallFrame ? 'aspect-[4/5]' : 'aspect-[4/3]'
          }`}
        >
          <Image
            src={imageSrc}
            alt={title}
            fill
            loading="eager"
            unoptimized={imageSrc.startsWith('/api/')}
            sizes="(max-width: 768px) 100vw, 50vw"
            className={
              photo.category === 'doctor'
                ? 'object-cover object-top transition-transform duration-700 group-hover:scale-[1.03]'
                : 'object-cover transition-transform duration-700 group-hover:scale-[1.03]'
            }
          />

          <div
            className="pointer-events-none absolute inset-0 bg-linear-to-t from-ink/80 via-ink/15 to-transparent opacity-80 transition-opacity duration-300 group-hover:opacity-100"
            aria-hidden="true"
          />

          <div className="absolute inset-x-0 bottom-0 z-10 p-5 text-canvas">
            <span className="inline-block rounded-full bg-canvas/90 px-2.5 py-0.5 text-xs font-medium text-ink">
              {t.categories[photo.category]}
            </span>
            <h3 className="mt-2 font-serif text-lg font-medium leading-snug text-canvas">
              {title}
            </h3>
            {caption && (
              <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-canvas/90 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                {caption}
              </p>
            )}
          </div>
        </button>
      </EditorialReveal>
    );
  };

  return (
    <div className="space-y-10" data-testid="clinic-photo-gallery">
      <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
        <EditorialReveal direction="fromLeft" className="max-w-2xl space-y-3">
          <h2 className="type-h2">{t.title}</h2>
          <p className="text-base leading-relaxed text-ink-secondary">{t.subtitle}</p>
        </EditorialReveal>

        <EditorialReveal direction="fromRight" delay={0.06}>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t.title}>
            {filterKeys.map((cat) => {
              const isSelected = activeFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  data-testid={`gallery-filter-${cat}`}
                  aria-pressed={isSelected}
                  onClick={() => {
                    setActiveFilter(cat);
                    setLightboxIndex(null);
                  }}
                  className={
                    isSelected
                      ? 'inline-flex min-h-[44px] cursor-pointer items-center rounded-full bg-primary px-4 text-sm font-medium text-on-primary transition-colors'
                      : 'inline-flex min-h-[44px] cursor-pointer items-center rounded-full border border-hairline bg-canvas px-4 text-sm font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink'
                  }
                >
                  {t.filters[cat]}
                </button>
              );
            })}
          </div>
        </EditorialReveal>
      </div>

      {/* Asymmetric Two-Column Cadogan Editorial Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:gap-8">
        <div className="space-y-6 lg:space-y-8">
          {leftColumn.map(({ item, idx }, rowIdx) => renderPhotoCard(item, idx, 'left', rowIdx))}
        </div>
        <div className="space-y-6 md:pt-10 lg:space-y-8">
          {rightColumn.map(({ item, idx }, rowIdx) => renderPhotoCard(item, idx, 'right', rowIdx))}
        </div>
      </div>

      {/* Full-Screen Photo Lightbox */}
      {activePhoto && lightboxIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={getLocalizedTitle(activePhoto, locale)}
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
                  {lightboxIndex + 1} / {filteredPhotos.length}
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
                src={activePhoto.imageUrl ?? '/images/showcase/clinic-reception.jpg'}
                alt={getLocalizedTitle(activePhoto, locale)}
                fill
                unoptimized={(activePhoto.imageUrl ?? '').startsWith('/api/')}
                sizes="(max-width: 1024px) 100vw, 896px"
                className={
                  activePhoto.category === 'doctor'
                    ? 'object-contain bg-surface-subtle'
                    : 'object-contain bg-surface-subtle'
                }
              />

              {filteredPhotos.length > 1 && (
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

            <div className="space-y-1.5 px-5 py-4">
              <h3 className="font-serif text-lg font-medium text-ink">
                {getLocalizedTitle(activePhoto, locale)}
              </h3>
              {getLocalizedCaption(activePhoto, locale) && (
                <p className="text-sm leading-relaxed text-ink-secondary">
                  {getLocalizedCaption(activePhoto, locale)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
