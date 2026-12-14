'use client';

import { useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronsLeftRight, Eye, EyeOff, ShieldCheck } from 'lucide-react';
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
      <div className="relative h-full w-full overflow-hidden bg-[var(--color-cinema)]">
        {/* Atmospheric blurred same-image backdrop eliminates solid letterbox bars */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt=""
          aria-hidden="true"
          loading="eager"
          draggable={false}
          className="pointer-events-none absolute inset-0 z-0 h-full w-full select-none object-cover scale-110 blur-xl opacity-45 brightness-75"
        />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          loading="eager"
          draggable={false}
          className="pointer-events-none relative z-10 h-full w-full select-none object-contain object-center"
        />
      </div>
    );
  }

  if (src) {
    return (
      <div className="relative h-full w-full overflow-hidden bg-[var(--color-cinema)]">
        {/* Atmospheric blurred same-image backdrop eliminates solid letterbox bars */}
        <Image
          src={src}
          alt=""
          aria-hidden="true"
          fill
          loading="eager"
          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
          draggable={false}
          className="pointer-events-none z-0 select-none object-cover scale-110 blur-xl opacity-45 brightness-75"
        />
        <Image
          src={src}
          alt={alt}
          fill
          loading="eager"
          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
          draggable={false}
          className="pointer-events-none z-10 select-none object-contain object-center"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'relative flex h-full w-full flex-col items-center justify-center p-6 text-center',
        variant === 'before' ? 'bg-[var(--color-cinema)]' : 'bg-primary-active'
      )}
    >
      <Image
        src={
          variant === 'before'
            ? '/media/pilot/device-dermoscopy.jpg'
            : '/images/showcase/clinic-room-real.jpg'
        }
        alt={alt}
        fill
        loading="eager"
        sizes="(max-width: 1024px) 100vw, 50vw"
        draggable={false}
        className="select-none object-cover opacity-55"
      />
      <div className="relative z-10 rounded-full border border-on-anchor/25 bg-cinema/75 px-3 py-1 backdrop-blur-xs">
        <span className="font-mono text-[11px] font-medium tracking-wider text-accent-warm-border uppercase">
          {plateLabel}
        </span>
      </div>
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
    labels.sliderAriaLabel ?? `${item.title}: ${labels.beforeLabel} / ${labels.afterLabel}`;

  return (
    <article className="space-y-4">
      <div
        ref={viewportRef}
        data-testid="before-after-visual"
        data-revealed={revealed ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerEnd}
        onPointerCancel={handlePointerEnd}
        className={cn(
          'relative aspect-[4/3] w-full overflow-hidden rounded-sm bg-surface-subtle',
          revealed && 'cursor-ew-resize touch-none select-none'
        )}
      >
        <div
          data-testid="before-after-frame-filter"
          className={cn(
            'relative z-0 h-full w-full transition-all duration-300 ease-out',
            revealed ? 'blur-none scale-100' : 'blur-[18px] scale-105 select-none'
          )}
        >
          {/* Base Layer: After (isolated stacking context at z-0 so its inner z-10 foreground never paints over Before) */}
          <div className="absolute inset-0 z-0 overflow-hidden bg-[var(--color-cinema)]">
            <CasePhotoLayer
              src={afterVerifiedSrc}
              alt={`${item.title} · ${labels.afterLabel}`}
              plateLabel={labels.afterLabel}
              variant="after"
            />
          </div>

          {/* Clipped Overlay Layer: Before (z-10 stacking context clipped cleanly at position%) */}
          <div
            className="absolute inset-0 z-10 overflow-hidden bg-[var(--color-cinema)]"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          >
            <CasePhotoLayer
              src={beforeVerifiedSrc}
              alt={`${item.title} · ${labels.beforeLabel}`}
              plateLabel={labels.beforeLabel}
              variant="before"
            />
          </div>

          {/* Labels */}
          <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-[var(--radius-sm)] border border-on-anchor/20 bg-cinema/82 px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-anchor backdrop-blur-xs">
            {labels.beforeLabel}
          </span>
          <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-[var(--radius-sm)] border border-on-anchor/20 bg-cinema/82 px-2.5 py-0.5 font-mono text-[11px] font-medium text-on-anchor backdrop-blur-xs">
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
              className="absolute inset-y-0 z-20 -translate-x-1/2 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-warm"
            >
              <div className="mx-auto h-full w-0.5 bg-canvas shadow-[0_0_6px_rgba(17,24,39,0.35)]" />
              <div className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-hairline bg-canvas text-primary shadow-[0_4px_14px_-4px_rgba(17,24,39,0.22)]">
                <ChevronsLeftRight className="h-4 w-4" aria-hidden="true" />
              </div>
            </div>
          )}
        </div>

        {/* Sleek Dark-Petrol Editorial Privacy Veil / Hide Control */}
        {!revealed ? (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-cinema/62 p-5 backdrop-blur-xs">
            <div className="flex max-w-xs flex-col items-center gap-3.5 text-center text-on-anchor">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-on-anchor/20 bg-cinema/75 px-3 py-1 text-xs font-medium text-on-anchor/90">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-accent-warm" aria-hidden="true" />
                <span>{labels.sensitivityNotice}</span>
              </div>
              <Button
                type="button"
                variant="inverse"
                size="sm"
                onClick={() => setRevealed(true)}
                className="border border-accent-warm-border/75 bg-canvas text-cinema hover:bg-accent-warm-subtle"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                {labels.revealButton}
              </Button>
            </div>
          </div>
        ) : (
          <div className="absolute bottom-3 right-3 z-30">
            <Button
              type="button"
              variant="inverse"
              size="sm"
              onClick={() => setRevealed(false)}
              className="min-h-[36px] border border-on-anchor/20 bg-cinema/88 px-3 text-xs text-on-anchor hover:bg-cinema"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              {labels.hideButton}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-1.5 border-t border-hairline pt-4">
        <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-accent-warm-ink">
          <span>{item.specialtyTitle}</span>
          {labels.sessionsLabel && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-ink-muted tabular-nums">{labels.sessionsLabel}</span>
            </>
          )}
        </div>
        <h3 className="font-serif text-xl font-medium leading-snug text-ink">{item.title}</h3>
        {item.clinicalContext && (
          <p className="text-sm leading-snug text-ink-secondary">{item.clinicalContext}</p>
        )}
      </div>
    </article>
  );
}
