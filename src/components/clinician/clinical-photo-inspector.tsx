'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Crosshair,
  Eye,
  EyeOff,
  Maximize2,
  Minus,
  Move,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import type { VisualFocusRegion } from '@/modules/ai-assist';
import { cn } from '@/lib/utils';
import type { InspectedAttachment } from '../../../scripts/lib/clinic-ops';

interface DoctorPin {
  id: string;
  photoIndex: number;
  x: number;
  y: number;
  label: string;
}

interface ClinicalPhotoInspectorProps {
  attachments: InspectedAttachment[];
  focusRegions?: VisualFocusRegion[] | null;
  onOpenLightbox: (index: number) => void;
}

const ZOOM_LEVELS = [1, 2, 3] as const;
type ZoomLevel = (typeof ZOOM_LEVELS)[number];

const SEVERITY_RING_CLASSES: Record<'low' | 'moderate' | 'priority', string> = {
  low: 'border-on-anchor bg-on-anchor/10',
  moderate: 'border-accent-warm bg-accent-warm/15',
  priority: 'border-danger-bg bg-danger-fg/20',
};

const SEVERITY_DOT_CLASSES: Record<'low' | 'moderate' | 'priority', string> = {
  low: 'bg-on-anchor',
  moderate: 'bg-accent-warm',
  priority: 'bg-danger-bg',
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
  const [pinMode, setPinMode] = useState(false);
  const [doctorPins, setDoctorPins] = useState<DoctorPin[]>([]);
  const [activeRegionIdx, setActiveRegionIdx] = useState<number | null>(null);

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
  const currentPins = doctorPins.filter((pin) => pin.photoIndex === safeIndex);

  const handleSelectPhoto = (idx: number) => {
    if (idx === safeIndex) {
      onOpenLightbox(idx);
      return;
    }
    setActiveIndex(idx);
    applyZoom(1);
    setActiveRegionIdx(null);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinMode || zoom <= 1) return;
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
    if (pinMode) return;
    applyZoom(zoom === 1 ? 2 : 1);
  };

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!pinMode || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const relX = ((e.clientX - rect.left) / rect.width) * 100;
    const relY = ((e.clientY - rect.top) / rect.height) * 100;
    const imgX = (relX - 50) / zoom + 50 - pan.x;
    const imgY = (relY - 50) / zoom + 50 - pan.y;

    const clampedX = Math.max(4, Math.min(96, Math.round(imgX * 10) / 10));
    const clampedY = Math.max(4, Math.min(96, Math.round(imgY * 10) / 10));

    setDoctorPins((prev) => [
      ...prev,
      {
        id: `pin-${Date.now()}-${prev.length + 1}`,
        photoIndex: safeIndex,
        x: clampedX,
        y: clampedY,
        label: `Həkim işarəsi #${prev.filter((p) => p.photoIndex === safeIndex).length + 1}`,
      },
    ]);
  };

  const handleClearCurrentPins = () => {
    setDoctorPins((prev) => prev.filter((p) => p.photoIndex !== safeIndex));
  };

  return (
    <div data-testid="clinician-photos-section" className="space-y-3">
      {/* Header Title Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Camera className="h-4 w-4 text-primary" aria-hidden="true" />
          <span className="text-sm font-semibold text-ink">Klinik görüntü inspektoru</span>
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {safeIndex + 1} / {attachments.length}
          </span>
        </div>
        <span className="text-xs text-ink-muted">
          {current.angleLabel === 'closeup' ? 'Yaxın kadr' : 'Ümumi görünüş'}
        </span>
      </div>

      {/* Dedicated Non-Overlapping External Toolbar (OUTSIDE the zoomed/pannable stage) */}
      <div
        data-testid="inspector-toolbar"
        className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-hairline bg-canvas px-2.5 py-2"
      >
        {/* Zoom Controls: -, 1x, 2x, 3x, +, Sıfırla */}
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
            disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
            onClick={() => applyZoom(1)}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1 rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sıfırla</span>
          </button>
        </div>

        {/* Stage Action Controls: AI overlay, Pin mode, Fullscreen */}
        <div className="flex flex-wrap items-center gap-1.5">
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
              <span>AI işarələməsi</span>
            </button>
          )}

          <button
            type="button"
            data-testid="toggle-doctor-pin-mode"
            aria-pressed={pinMode}
            onClick={() => setPinMode((prev) => !prev)}
            className={cn(
              'inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border px-2.5 text-xs font-medium transition-colors',
              pinMode
                ? 'border-accent-warm-ink bg-accent-warm-subtle text-accent-warm-ink'
                : 'border-hairline bg-surface-elevated text-ink-secondary hover:border-border-strong hover:text-ink'
            )}
          >
            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
            <span>İşarə əlavə et</span>
          </button>

          <button
            type="button"
            data-testid="inspector-fullscreen-btn"
            aria-label="Tam ekran"
            onClick={() => onOpenLightbox(safeIndex)}
            className="inline-flex min-h-[32px] cursor-pointer items-center gap-1.5 rounded-[var(--radius-sm)] border border-hairline bg-surface-elevated px-2.5 text-xs font-medium text-ink-secondary transition-colors hover:border-primary hover:bg-primary-subtle hover:text-primary"
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Tam ekran</span>
          </button>
        </div>
      </div>

      {/* Main Clinical Matte Stage (aspect 4/3 — clean & unobstructed, zero overlapping controls) */}
      <div
        ref={stageRef}
        data-testid="clinical-photo-stage"
        data-zoom={`${zoom}x`}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDoubleClick={handleStageDoubleClick}
        onClick={handleStageClick}
        className={cn(
          'relative aspect-[4/3] w-full overflow-hidden rounded-[var(--radius-lg)] border border-cinema/25 bg-cinema select-none',
          pinMode
            ? 'cursor-crosshair'
            : zoom > 1
              ? isDragging
                ? 'cursor-grabbing'
                : 'cursor-grab'
              : 'cursor-zoom-in'
        )}
      >
        {/* Zoomable & Pannable Layer */}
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

          {/* AI Focus Target Rings */}
          {showAiOverlay &&
            currentFocusRegions.map((region, idx) => {
              const severity = region.severity ?? 'moderate';
              const diameterPct = Math.max(12, Math.min(44, region.radius * 2));
              const isSelected = activeRegionIdx === idx;
              const labelAbove = region.y > 68;
              return (
                <div
                  key={`${region.label}-${idx}`}
                  data-testid={`ai-focus-region-${idx}`}
                  style={{
                    left: `${region.x}%`,
                    top: `${region.y}%`,
                    width: `${diameterPct}%`,
                    height: `${diameterPct}%`,
                  }}
                  onClick={(e) => {
                    if (pinMode) return;
                    e.stopPropagation();
                    setActiveRegionIdx(isSelected ? null : idx);
                  }}
                  className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'clinical-focus-ring-pulse absolute -inset-1.5 rounded-full border',
                      severity === 'priority'
                        ? 'border-danger-bg/80'
                        : severity === 'moderate'
                          ? 'border-accent-warm/80'
                          : 'border-on-anchor/70'
                    )}
                  />
                  <span
                    className={cn(
                      'absolute inset-0 rounded-full border-2 transition-transform',
                      SEVERITY_RING_CLASSES[severity],
                      isSelected && 'scale-105'
                    )}
                  />
                  <span
                    aria-hidden="true"
                    className={cn(
                      'absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full',
                      SEVERITY_DOT_CLASSES[severity]
                    )}
                  />
                  <div
                    className={cn(
                      'pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-[var(--radius-sm)] border border-on-anchor/25 bg-cinema/92 px-2 py-0.5 text-[10px] font-medium text-on-anchor shadow-sm',
                      labelAbove ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
                    )}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={cn('h-1.5 w-1.5 rounded-full', SEVERITY_DOT_CLASSES[severity])}
                        aria-hidden="true"
                      />
                      <span>{region.label}</span>
                    </span>
                  </div>
                </div>
              );
            })}

          {/* Doctor Quick-Pins */}
          {currentPins.map((pin, idx) => (
            <div
              key={pin.id}
              data-testid={`doctor-pin-${idx}`}
              style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
              onClick={(e) => e.stopPropagation()}
              className="absolute -translate-x-1/2 -translate-y-1/2"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border-2 border-on-anchor bg-accent-warm font-mono text-[10px] font-semibold text-cinema shadow-sm">
                H{idx + 1}
              </span>
            </div>
          ))}
        </div>

        {/* Non-Interactive Mode Hint Pill (pointer-events-none) */}
        {(pinMode || zoom > 1) && (
          <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
            {pinMode ? (
              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-accent-warm/60 bg-cinema/90 px-2.5 py-1 text-xs font-medium text-accent-warm-subtle">
                <Crosshair className="h-3 w-3" aria-hidden="true" />
                <span>İşarə qoymaq üçün klikləyin</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] border border-on-anchor/20 bg-cinema/85 px-2.5 py-1 text-xs text-on-anchor-muted">
                <Move className="h-3 w-3" aria-hidden="true" />
                <span>{zoom}× · Sürüşdürərək baxın</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Doctor Local Pins Legend Strip (only when pins added) */}
      {currentPins.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-sm)] border border-accent-warm-border bg-accent-warm-subtle px-3 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-1.5">
            {currentPins.map((pin, idx) => (
              <span
                key={pin.id}
                className="inline-flex items-center gap-1 rounded-[var(--radius-sm)] bg-surface-elevated px-2 py-0.5 font-mono text-[11px] font-medium text-ink"
              >
                <span className="font-semibold text-accent-warm-ink">H{idx + 1}</span>
                <span className="text-ink-muted tabular-nums">
                  {Math.round(pin.x)}%, {Math.round(pin.y)}%
                </span>
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={handleClearCurrentPins}
            className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-ink-secondary hover:text-danger-fg"
          >
            <Trash2 className="h-3 w-3" aria-hidden="true" />
            <span>Təmizlə</span>
          </button>
        </div>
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
