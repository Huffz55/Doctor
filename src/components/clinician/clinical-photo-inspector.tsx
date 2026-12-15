'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Maximize2, Minus, Move, Plus, RotateCcw } from 'lucide-react';
import type { VisualFocusRegion } from '@/modules/ai-assist';
import { cn } from '@/lib/utils';
import type { InspectedAttachment } from '../../../scripts/lib/clinic-ops';

interface ClinicalPhotoInspectorProps {
  attachments: InspectedAttachment[];
  focusRegions?: VisualFocusRegion[] | null;
  onOpenLightbox: (index: number) => void;
}

const ZOOM_LEVELS = [1, 2, 3] as const;
type ZoomLevel = (typeof ZOOM_LEVELS)[number];

const SEVERITY_RING_CLASSES: Record<'low' | 'moderate' | 'priority', string> = {
  low: 'border-on-anchor/85 bg-on-anchor/5',
  moderate: 'border-accent-warm/90 bg-accent-warm/8',
  priority: 'border-danger-bg/95 bg-danger-fg/12',
};

const SEVERITY_BADGE_CLASSES: Record<'low' | 'moderate' | 'priority', string> = {
  low: 'border-on-anchor/80 bg-cinema/92 text-on-anchor',
  moderate: 'border-accent-warm bg-cinema/92 text-accent-warm-subtle',
  priority: 'border-danger-bg bg-danger-fg text-on-primary',
};

const SEVERITY_DOT_CLASSES: Record<'low' | 'moderate' | 'priority', string> = {
  low: 'bg-primary',
  moderate: 'bg-accent-warm-ink',
  priority: 'bg-danger-fg',
};

function clampPanValues(nextX: number, nextY: number, currentZoom: ZoomLevel) {
  if (currentZoom <= 1) return { x: 0, y: 0 };
  const maxOffset = ((currentZoom - 1) / currentZoom) * 46;
  return {
    x: Math.max(-maxOffset, Math.min(maxOffset, nextX)),
    y: Math.max(-maxOffset, Math.min(maxOffset, nextY)),
  };
}

export function ClinicalPhotoInspector({
  attachments,
  focusRegions,
  onOpenLightbox,
}: ClinicalPhotoInspectorProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [zoom, setZoom] = useState<ZoomLevel>(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [showAiOverlay, setShowAiOverlay] = useState(true);
  const [activeRegionIdx, setActiveRegionIdx] = useState<number | null>(null);
  const [hoveredRegionIdx, setHoveredRegionIdx] = useState<number | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const lastWheelAtRef = useRef<number>(0);
  const dragOriginRef = useRef<{
    clientX: number;
    clientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  const safeIndex = Math.min(activeIndex, Math.max(0, attachments.length - 1));
  const current = attachments[safeIndex];

  const applyZoom = useCallback((nextZoom: ZoomLevel) => {
    setZoom(nextZoom);
    setIsDragging(false);
    dragOriginRef.current = null;
    if (nextZoom === 1) {
      setPan({ x: 0, y: 0 });
    } else {
      setPan((prev) => clampPanValues(prev.x, prev.y, nextZoom));
    }
  }, []);

  const stepZoom = useCallback((delta: -1 | 1) => {
    setZoom((prev) => {
      const idx = ZOOM_LEVELS.indexOf(prev);
      const nextIdx = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, idx + delta));
      const nextZoom = ZOOM_LEVELS[nextIdx] ?? 1;
      setIsDragging(false);
      dragOriginRef.current = null;
      if (nextZoom === 1) {
        setPan({ x: 0, y: 0 });
      } else {
        setPan((currPan) => clampPanValues(currPan.x, currPan.y, nextZoom));
      }
      return nextZoom;
    });
  }, []);

  // Smooth mouse-wheel zoom in/out over the image stage
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 4) return;
      e.preventDefault();
      const now = Date.now();
      if (now - lastWheelAtRef.current < 160) return;
      lastWheelAtRef.current = now;
      stepZoom(e.deltaY < 0 ? 1 : -1);
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => {
      el.removeEventListener('wheel', handleWheel);
    };
  }, [stepZoom]);

  // Keyboard Escape or 0 resets zoom back to 1x when zoomed in
  useEffect(() => {
    if (zoom <= 1) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape' || e.key === '0') {
        e.preventDefault();
        applyZoom(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoom, applyZoom]);

  if (!current) return null;

  const currentFocusRegions = (focusRegions ?? []).filter((region) =>
    region.photoIndex !== undefined ? region.photoIndex === safeIndex : safeIndex === 0
  );
  const highlightedIdx = hoveredRegionIdx ?? activeRegionIdx;

  const handleSelectPhoto = (idx: number) => {
    if (idx === safeIndex) {
      onOpenLightbox(idx);
      return;
    }
    setActiveIndex(idx);
    applyZoom(1);
    setActiveRegionIdx(null);
    setHoveredRegionIdx(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (zoom <= 1) return;
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragOriginRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      startX: pan.x,
      startY: pan.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDragging || !dragOriginRef.current || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dxPct = ((e.clientX - dragOriginRef.current.clientX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragOriginRef.current.clientY) / rect.height) * 100;
    setPan(
      clampPanValues(
        dragOriginRef.current.startX + dxPct / zoom,
        dragOriginRef.current.startY + dyPct / zoom,
        zoom
      )
    );
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDragging(false);
    dragOriginRef.current = null;
  };

  const handleStageDoubleClick = () => {
    applyZoom(zoom === 1 ? 2 : 1);
  };

  return (
    <div data-testid="clinician-photos-section" className="space-y-3">
      {/* Minimal External Photo Toolbar: −, 1×, 2×, 3×, +, Reset, AI, Tam ekran */}
      <div
        data-testid="inspector-toolbar"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-hairline bg-canvas px-2 py-1.5"
      >
        <div
          role="group"
          aria-label="Böyütmə nəzarəti"
          className="flex flex-wrap items-center gap-1"
        >
          <button
            type="button"
            data-testid="inspector-zoom-out"
            aria-label="Kiçilt"
            disabled={zoom <= 1}
            onClick={() => stepZoom(-1)}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated text-ink-secondary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          {ZOOM_LEVELS.map((level) => {
            const active = zoom === level;
            return (
              <button
                key={level}
                type="button"
                data-testid={`inspector-zoom-${level}x`}
                aria-pressed={active}
                onClick={() => applyZoom(level)}
                className={cn(
                  'min-h-[32px] min-w-[34px] cursor-pointer rounded-[var(--radius-sm)] border px-2 font-mono text-xs font-semibold tabular-nums transition-colors',
                  active
                    ? 'border-primary bg-primary text-on-primary'
                    : 'border-hairline bg-surface-elevated text-ink-secondary hover:border-primary hover:text-primary'
                )}
              >
                {level}×
              </button>
            );
          })}

          <button
            type="button"
            data-testid="inspector-zoom-in"
            aria-label="Böyüt"
            disabled={zoom >= 3}
            onClick={() => stepZoom(1)}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated text-ink-secondary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            data-testid="inspector-zoom-reset"
            aria-label="Sıfırla"
            title="Sıfırla"
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
            onClick={() => applyZoom(1)}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated text-ink-secondary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          {currentFocusRegions.length > 0 && (
            <button
              type="button"
              data-testid="toggle-ai-focus-overlay"
              aria-pressed={showAiOverlay}
              onClick={() => setShowAiOverlay((prev) => !prev)}
              className={cn(
                'inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium transition-colors',
                showAiOverlay
                  ? 'border-primary bg-primary-subtle text-primary'
                  : 'border-hairline bg-surface-elevated text-ink-secondary hover:border-border-strong hover:text-ink'
              )}
            >
              {showAiOverlay ? (
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>AI</span>
            </button>
          )}

          <button
            type="button"
            data-testid="inspector-fullscreen-btn"
            aria-label="Tam ekran"
            onClick={() => onOpenLightbox(safeIndex)}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tam ekran</span>
          </button>
        </div>
      </div>

      {/* Main Clinical Matte Stage (clean skin view, minimal numbered rings only) */}
      <div
        ref={stageRef}
        data-testid="clinical-photo-stage"
        data-zoom={`${zoom}x`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleStageDoubleClick}
        className={cn(
          'relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-cinema/20 bg-cinema select-none',
          zoom > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        )}
      >
        <div
          data-testid="inspector-zoom-layer"
          data-zoom={`${zoom}x`}
          className={cn(
            'relative h-full w-full origin-center',
            !isDragging && 'transition-transform duration-200 ease-out'
          )}
          style={{
            transform: `scale(${zoom}) translate3d(${pan.x}%, ${pan.y}%, 0)`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`/api/clinician/attachments/${current.id}`}
            alt={`Pasiyent klinik görüntüsü ${safeIndex + 1}`}
            draggable={false}
            data-testid="inspector-stage-image"
            className="h-full w-full object-contain"
          />

          {/* Sleek Minimal Numbered Focus Rings (1, 2, 3) — Zero Overlapping Face Text Pills */}
          {showAiOverlay &&
            currentFocusRegions.map((region, idx) => {
              const severity = region.severity ?? 'moderate';
              const diameterPct = Math.max(11, Math.min(36, region.radius * 1.85));
              const isHighlighted = highlightedIdx === idx;
              const tooltipAbove = region.y > 65;

              return (
                <button
                  key={`${region.label}-${idx}`}
                  type="button"
                  data-testid={`ai-focus-region-${idx}`}
                  aria-label={`${idx + 1}. ${region.label}`}
                  aria-pressed={activeRegionIdx === idx}
                  style={{
                    left: `${region.x}%`,
                    top: `${region.y}%`,
                    width: `${diameterPct}%`,
                    height: `${diameterPct}%`,
                  }}
                  onMouseEnter={() => setHoveredRegionIdx(idx)}
                  onMouseLeave={() => setHoveredRegionIdx((cur) => (cur === idx ? null : cur))}
                  onFocus={() => setHoveredRegionIdx(idx)}
                  onBlur={() => setHoveredRegionIdx((cur) => (cur === idx ? null : cur))}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveRegionIdx((cur) => (cur === idx ? null : idx));
                  }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer rounded-full focus-visible:outline-none"
                >
                  <span
                    className={cn(
                      'absolute inset-0 rounded-full border-2 transition-[transform,opacity] duration-200',
                      SEVERITY_RING_CLASSES[severity],
                      isHighlighted ? 'scale-105 opacity-100' : 'opacity-85 hover:opacity-100'
                    )}
                  />
                  <span
                    className={cn(
                      'absolute -right-2 -top-2 inline-flex h-5 w-5 items-center justify-center rounded-full border font-mono text-[10px] font-semibold tabular-nums shadow-sm transition-transform duration-200',
                      SEVERITY_BADGE_CLASSES[severity],
                      isHighlighted && 'scale-110'
                    )}
                  >
                    {idx + 1}
                  </span>

                  {/* Hover / Selected Short Tooltip ONLY for the single focused ring */}
                  {isHighlighted && (
                    <span
                      role="tooltip"
                      className={cn(
                        'pointer-events-none absolute left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-[var(--radius-sm)] border border-on-anchor/20 bg-cinema/95 px-2.5 py-1 text-[11px] font-medium text-on-anchor shadow-md',
                        tooltipAbove ? 'bottom-full mb-2' : 'top-full mt-2'
                      )}
                    >
                      {idx + 1}. {region.label}
                    </span>
                  )}
                </button>
              );
            })}
        </div>

        {/* Non-Interactive Zoom Hint Pill */}
        {zoom > 1 && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5">
            <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-on-anchor/20 bg-cinema/85 px-2.5 py-1 text-xs text-on-anchor-muted">
              <Move className="h-3 w-3" aria-hidden="true" />
              <span>{zoom}× · Sürüşdürərək baxın</span>
            </span>
          </div>
        )}
      </div>

      {/* Clean Numbered Legend List BELOW the Photo */}
      {showAiOverlay && currentFocusRegions.length > 0 && (
        <ul
          data-testid="ai-focus-legend"
          className="divide-y divide-hairline rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 py-1"
        >
          {currentFocusRegions.map((region, idx) => {
            const severity = region.severity ?? 'moderate';
            const isHighlighted = highlightedIdx === idx;
            return (
              <li key={`${region.label}-${idx}`}>
                <button
                  type="button"
                  onMouseEnter={() => setHoveredRegionIdx(idx)}
                  onMouseLeave={() => setHoveredRegionIdx((cur) => (cur === idx ? null : cur))}
                  onClick={() => setActiveRegionIdx((cur) => (cur === idx ? null : idx))}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-2.5 py-1.5 text-left text-xs transition-colors',
                    isHighlighted ? 'text-primary' : 'text-ink-secondary hover:text-ink'
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px] font-semibold text-on-primary tabular-nums',
                      SEVERITY_DOT_CLASSES[severity]
                    )}
                  >
                    {idx + 1}
                  </span>
                  <span className={cn('truncate', isHighlighted && 'font-semibold')}>
                    {region.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {/* Filmstrip Switcher (preserves clinician-photo-thumb-0 lightbox click contract) */}
      <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
        {attachments.map((att, idx) => {
          const isCurrent = idx === safeIndex;
          return (
            <button
              key={att.id}
              type="button"
              data-testid={`clinician-photo-thumb-${idx}`}
              onClick={() => handleSelectPhoto(idx)}
              title={isCurrent ? 'Tam ekran açmaq üçün klikləyin' : `Görüntü ${idx + 1} seç`}
              className={cn(
                'group relative flex shrink-0 cursor-pointer items-center gap-2 overflow-hidden rounded-[var(--radius-md)] border p-1 pr-3 text-left transition-colors',
                isCurrent
                  ? 'border-primary bg-primary-subtle/70'
                  : 'border-hairline bg-canvas hover:border-border-strong'
              )}
            >
              <div className="h-11 w-14 overflow-hidden rounded-[var(--radius-sm)] bg-cinema">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/clinician/attachments/${att.id}`}
                  alt={`Pasiyent fotosu ${idx + 1}`}
                  className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.04]"
                />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-ink">
                  {att.angleLabel === 'closeup' ? 'Yaxın' : 'Ümumi'} · #{idx + 1}
                </p>
                <p className="text-[11px] text-ink-muted">{isCurrent ? 'Tam ekran' : 'Bax'}</p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
