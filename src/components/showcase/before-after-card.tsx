'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronsLeftRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { BeforeAfterCaseDTO } from '@/modules/clinical-cms';

export interface BeforeAfterCardLabels {
  sensitivityNotice: string;
  revealButton: string;
  hideButton: string;
  beforeLabel: string;
  afterLabel: string;
  sliderAriaLabel?: string;
  sessionsLabel?: string;
}

interface BeforeAfterCardProps {
  item: BeforeAfterCaseDTO;
  beforeVerifiedSrc: string | null;
  afterVerifiedSrc: string | null;
  labels: BeforeAfterCardLabels;
}

function CasePhotoLayer({
  src,
  alt,
  plateLabel,
  variant,
}: {
  src: string | null;
  alt: string;
  plateLabel: string;
  variant: 'before' | 'after';
}) {
  if (src && src.startsWith('/api/media/cases/')) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={alt}
        draggable={false}
        className="h-full w-full select-none object-cover"
      />
    );
  }

  if (src) {
    return (
      <Image
        src={src}
        alt={alt}
        fill
        sizes="(max-width: 1024px) 100vw, 50vw"
        draggable={false}
        className="select-none object-cover"
      />
    );
  }

  return (
    <div
      className={cn(
        'flex h-full w-full flex-col items-center justify-center p-6 text-center',
        variant === 'before' ? 'bg-surface-subtle' : 'bg-primary-subtle'
      )}
    >
      <span className="font-mono text-xs font-medium tracking-wider text-ink-muted uppercase">
        {plateLabel}
      </span>
      <span className="mt-2 max-w-[26ch] font-serif text-sm text-ink-secondary">{alt}</span>
    </div>
  );
}

export function BeforeAfterCard({
  item,
  beforeVerifiedSrc,
  afterVerifiedSrc,
  labels,
}: BeforeAfterCardProps) {
  const [revealed, setRevealed] = useState(false);
  const [position, setPosition] = useState(50);
  const [dragging, setDragging] = useState(false);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const clampPercent = (value: number) => Math.max(0, Math.min(100, Math.round(value)));

  const updateFromClientX = (clientX: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const ratio = ((clientX - rect.left) / rect.width) * 100;
    setPosition(clampPercent(ratio));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!revealed) return;
    if ((e.target as HTMLElement).closest('button')) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDragging(true);
    updateFromClientX(e.clientX);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!revealed || !dragging) return;
    updateFromClientX(e.clientX);
  };

  const handlePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    try {
      e.currentTarget.releasePointerCapture?.(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!revealed) return;
    const step = e.shiftKey ? 15 : 5;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPosition((prev) => clampPercent(prev - step));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPosition((prev) => clampPercent(prev + step));
    } else if (e.key === 'Home') {
      e.preventDefault();
      setPosition(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      setPosition(100);
    }
  };

  const sliderAriaLabel =
    labels.sliderAriaLabel ?? `${item.title} — ${labels.beforeLabel} / ${labels.afterLabel}`;

  return (
    <article className="overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
      <div
        ref={viewportRef}
        data-testid="before-after-visual"
        data-revealed={revealed ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={cn(
          'relative aspect-[4/3] w-full overflow-hidden border-b border-hairline bg-surface-subtle',
          revealed && 'cursor-ew-resize touch-none select-none'
        )}
      >
        <div
          data-testid="before-after-frame-filter"
          className={cn(
            'relative h-full w-full transition-all duration-300 ease-out',
            revealed ? 'blur-none scale-100' : 'blur-[18px] scale-105 select-none'
          )}
        >
          {/* Base Layer: After */}
          <div className="absolute inset-0">
            <CasePhotoLayer
              src={afterVerifiedSrc}
              alt={`${item.title} · ${labels.afterLabel}`}
              plateLabel={labels.afterLabel}
              variant="after"
            />
          </div>

          {/* Clipped Overlay Layer: Before */}
          <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
            <CasePhotoLayer
              src={beforeVerifiedSrc}
              alt={`${item.title} · ${labels.beforeLabel}`}
              plateLabel={labels.beforeLabel}
              variant="before"
            />
          </div>

          {/* Labels */}
          <span className="pointer-events-none absolute left-3 top-3 rounded-[var(--radius-sm)] border border-hairline bg-canvas/95 px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink">
            {labels.beforeLabel}
          </span>
          <span className="pointer-events-none absolute right-3 top-3 rounded-[var(--radius-sm)] border border-hairline bg-canvas/95 px-2.5 py-0.5 font-mono text-[11px] font-medium text-ink">
            {labels.afterLabel}
          </span>

          {/* Draggable Comparison Divider & Handle */}
          {revealed && (
            <div
              role="slider"
              tabIndex={0}
              aria-label={sliderAriaLabel}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={position}
              data-testid="before-after-slider-handle"
              onKeyDown={handleSliderKeyDown}
              style={{ left: `${position}%` }}
              className="absolute inset-y-0 z-10 -translate-x-1/2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="mx-auto h-full w-0.5 bg-canvas shadow-[0_0_6px_rgba(17,24,39,0.35)]" />
              <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-hairline bg-canvas text-primary shadow-[0_4px_14px_-4px_rgba(17,24,39,0.22)]">
                <ChevronsLeftRight className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          )}
        </div>

        {/* Clinical Privacy Blur Veil / Hide Control */}
        {!revealed ? (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-canvas/35 p-4">
            <div className="flex max-w-xs flex-col items-center gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas p-4 text-center shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{labels.sensitivityNotice}</span>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRevealed(true)}>
                <Eye className="h-4 w-4" aria-hidden="true" />
                {labels.revealButton}
              </Button>
            </div>
          </div>
        ) : (
          <div className="absolute bottom-3 right-3 z-20">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setRevealed(false)}
              className="min-h-[36px] bg-canvas/95 px-3 text-xs"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              {labels.hideButton}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{item.specialtyTitle}</Badge>
          {labels.sessionsLabel && <Badge variant="neutral">{labels.sessionsLabel}</Badge>}
        </div>
        <h3 className="font-sans text-lg font-semibold leading-snug text-ink">{item.title}</h3>
        <p className="text-sm leading-relaxed text-ink-secondary">{item.clinicalContext}</p>
      </div>
    </article>
  );
}
