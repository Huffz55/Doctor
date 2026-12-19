'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { InspectedAttachment } from '../../../scripts/lib/clinic-ops';

interface ClinicalImageLightboxProps {
  attachments: InspectedAttachment[];
  initialIndex: number;
  onClose: () => void;
}

export function ClinicalImageLightbox({
  attachments,
  initialIndex,
  onClose,
}: ClinicalImageLightboxProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoomed, setZoomed] = useState(false);

  const total = attachments.length;
  const current = attachments[currentIndex];

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight' && total > 1) {
        e.preventDefault();
        setZoomed(false);
        setCurrentIndex((prev) => (prev + 1) % total);
      } else if (e.key === 'ArrowLeft' && total > 1) {
        e.preventDefault();
        setZoomed(false);
        setCurrentIndex((prev) => (prev - 1 + total) % total);
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose, total]);

  if (!current) return null;

  const angleLabel = current.angleLabel === 'closeup' ? 'Yaxın çəkiliş' : 'Ümumi görünüş';

  const handlePrev = () => {
    setZoomed(false);
    setCurrentIndex((prev) => (prev - 1 + total) % total);
  };

  const handleNext = () => {
    setZoomed(false);
    setCurrentIndex((prev) => (prev + 1) % total);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Pasiyent klinik görüntüsü"
      data-testid="clinical-image-lightbox"
      data-nested-modal="true"
      className="studio-nested-modal fixed inset-0 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-hairline bg-canvas px-4 py-3">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-primary tabular-nums">
              {currentIndex + 1} / {total}
            </span>
            <span className="text-sm font-medium text-ink">{angleLabel}</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="lightbox-zoom-toggle"
              aria-pressed={zoomed}
              onClick={() => setZoomed((prev) => !prev)}
              className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-md)] border border-border-strong bg-canvas px-3 text-xs font-medium text-ink transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
            >
              {zoomed ? (
                <>
                  <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-mono tabular-nums">1×</span>
                </>
              ) : (
                <>
                  <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="font-mono tabular-nums">2×</span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="lightbox-close"
              aria-label="Bağla"
              onClick={onClose}
              className="inline-flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-border-strong bg-canvas text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Image Viewport */}
        <div className="relative flex min-h-[320px] flex-1 items-center justify-center overflow-auto bg-surface-subtle p-4">
          {total > 1 && (
            <button
              type="button"
              data-testid="lightbox-prev"
              aria-label="Əvvəlki şəkil"
              onClick={handlePrev}
              className="absolute left-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-hairline bg-canvas/95 text-ink shadow-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
          )}

          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/clinician/attachments/${current.id}`}
            alt={`Pasiyent klinik görüntüsü ${currentIndex + 1}`}
            data-testid="lightbox-image"
            data-zoom={zoomed ? '2x' : '1x'}
            onClick={() => setZoomed((prev) => !prev)}
            className={
              zoomed
                ? 'max-h-[76vh] max-w-none origin-center scale-[2] cursor-zoom-out rounded-[var(--radius-sm)] object-contain transition-transform duration-200'
                : 'max-h-[72vh] max-w-full cursor-zoom-in rounded-[var(--radius-sm)] object-contain transition-transform duration-200'
            }
          />

          {total > 1 && (
            <button
              type="button"
              data-testid="lightbox-next"
              aria-label="Növbəti şəkil"
              onClick={handleNext}
              className="absolute right-3 top-1/2 z-10 inline-flex h-10 w-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border border-hairline bg-canvas/95 text-ink shadow-sm transition-colors hover:border-primary hover:text-primary"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
