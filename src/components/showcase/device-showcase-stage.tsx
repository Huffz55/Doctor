'use client';

import { type KeyboardEvent, type TouchEvent, useRef, useState } from 'react';
import Image from 'next/image';
import { cn } from '@/lib/utils';

export interface ResolvedDeviceItem {
  id: string;
  name: string;
  shortLabel: string;
  category: string;
  summary: string;
  imageSrc: string | null;
}

interface DeviceShowcaseStageProps {
  devices: ResolvedDeviceItem[];
  tablistLabel: string;
}

const SWIPE_THRESHOLD_PX = 42;

export function DeviceShowcaseStage({ devices, tablistLabel }: DeviceShowcaseStageProps) {
  const initialIndex = devices.length >= 3 ? 1 : 0;
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

  if (devices.length === 0) return null;

  const safeIndex = Math.min(Math.max(activeIndex, 0), devices.length - 1);
  const activeDevice = devices[safeIndex]!;

  function selectIndex(nextIndex: number, focusTab = false) {
    const clamped = Math.min(Math.max(nextIndex, 0), devices.length - 1);
    setActiveIndex(clamped);
    if (focusTab) {
      tabRefs.current[clamped]?.focus();
    }
  }

  function handleTabKeyDown(event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectIndex((currentIndex + 1) % devices.length, true);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectIndex((currentIndex - 1 + devices.length) % devices.length, true);
    } else if (event.key === 'Home') {
      event.preventDefault();
      selectIndex(0, true);
    } else if (event.key === 'End') {
      event.preventDefault();
      selectIndex(devices.length - 1, true);
    }
  }

  function handleStageKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      selectIndex((safeIndex + 1) % devices.length);
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      selectIndex((safeIndex - 1 + devices.length) % devices.length);
    }
  }

  function handleTouchStart(event: TouchEvent<HTMLDivElement>) {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy) * 1.2) {
      return;
    }

    if (dx < 0 && safeIndex < devices.length - 1) {
      selectIndex(safeIndex + 1);
    } else if (dx > 0 && safeIndex > 0) {
      selectIndex(safeIndex - 1);
    }
  }

  return (
    <div className="w-full">
      {/* Peeking Horizontal Stage */}
      <div
        className="device-stage-viewport relative w-full py-2"
        onKeyDown={handleStageKeyDown}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        <div className="device-stage-track" data-active-index={String(safeIndex)}>
          {devices.map((device, index) => {
            const isActive = index === safeIndex;
            const isPortraitAsset = device.imageSrc?.includes('/dr-parviz/') ?? false;

            return (
              <div key={device.id} className="device-stage-slide">
                <button
                  type="button"
                  data-testid="device-stage-card"
                  data-active={isActive ? 'true' : 'false'}
                  onClick={() => selectIndex(index)}
                  aria-label={device.name}
                  aria-pressed={isActive}
                  className={cn(
                    'device-card-frame group relative block aspect-[4/3] w-full overflow-hidden rounded-3xl border border-hairline/80 bg-surface-subtle text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:aspect-[16/10]',
                    isActive ? 'cursor-default' : 'cursor-pointer'
                  )}
                >
                  {device.imageSrc ? (
                    <Image
                      src={device.imageSrc}
                      alt={device.name}
                      fill
                      loading="eager"
                      sizes="(max-width: 640px) 84vw, (max-width: 1024px) 66vw, 60vw"
                      className={cn(
                        'object-cover transition-transform duration-700 ease-out',
                        isPortraitAsset ? 'object-top' : 'object-center',
                        isActive ? 'group-hover:scale-[1.015]' : 'group-hover:scale-[1.025]'
                      )}
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center p-8 text-center">
                      <span className="font-serif text-xl text-ink-muted">{device.name}</span>
                    </div>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Silky Bottom Segmented Pill Switcher */}
      <div className="mx-auto mt-7 flex w-full max-w-[1280px] justify-center px-4 sm:mt-9 sm:px-6 lg:px-8">
        <div className="device-pill-shell inline-flex w-full max-w-[460px] rounded-full p-1.5">
          <div
            role="tablist"
            aria-label={tablistLabel}
            data-testid="device-pill-switcher"
            data-pill-count={String(devices.length)}
            data-active-index={String(safeIndex)}
            className="device-pill-track w-full"
          >
            <span aria-hidden="true" className="device-pill-indicator" />
            {devices.map((device, index) => {
              const isActive = index === safeIndex;
              return (
                <button
                  key={device.id}
                  ref={(element) => {
                    tabRefs.current[index] = element;
                  }}
                  id={`device-tab-${device.id}`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  aria-controls={`device-panel-${device.id}`}
                  tabIndex={isActive ? 0 : -1}
                  title={device.name}
                  onClick={() => selectIndex(index)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={cn(
                    'relative z-10 flex min-h-[40px] cursor-pointer items-center justify-center rounded-full px-2.5 py-2 text-center text-[11px] font-medium tracking-[0.01em] transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-warm sm:min-h-[44px] sm:px-4 sm:text-sm',
                    isActive ? 'text-cinema' : 'text-on-anchor/80 hover:text-on-anchor'
                  )}
                >
                  <span className="truncate">{device.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Centered Editorial Caption */}
      <div className="mx-auto mt-6 w-full max-w-[1280px] px-4 text-center sm:mt-7 sm:px-6 lg:px-8">
        <div
          key={activeDevice.id}
          id={`device-panel-${activeDevice.id}`}
          role="tabpanel"
          aria-labelledby={`device-tab-${activeDevice.id}`}
          className="device-caption-fade mx-auto min-h-[5.75rem] max-w-xl space-y-1.5"
        >
          {activeDevice.category && (
            <p className="type-eyebrow text-accent-warm-ink">{activeDevice.category}</p>
          )}
          <h3 className="font-serif text-xl font-medium leading-snug tracking-[-0.01em] text-ink sm:text-2xl">
            {activeDevice.name}
          </h3>
          {activeDevice.summary && (
            <p className="mx-auto max-w-lg text-sm leading-relaxed text-ink-secondary sm:text-[0.95rem]">
              {activeDevice.summary}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
