'use client';

import { type KeyboardEvent, type TouchEvent, useId, useRef, useState } from 'react';
import Image from 'next/image';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface FirstVisitStepItem {
  num: string;
  tabLabel: string;
  title: string;
  body: string;
  imageSrc: string;
  imageAlt: string;
  objectPosition: 'top' | 'center';
}

interface FirstVisitScrollytellingProps {
  title: string;
  steps: FirstVisitStepItem[];
}

const SWIPE_THRESHOLD_PX = 42;

export function FirstVisitScrollytelling({ title, steps }: FirstVisitScrollytellingProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const baseId = useId();

  if (steps.length === 0) return null;

  const safeIndex = Math.min(Math.max(activeIndex, 0), steps.length - 1);
  const canGoPrev = safeIndex > 0;
  const canGoNext = safeIndex < steps.length - 1;
  const prevStep = steps[Math.max(0, safeIndex - 1)]!;
  const nextStep = steps[Math.min(steps.length - 1, safeIndex + 1)]!;
  const currentCounter = String(safeIndex + 1).padStart(2, '0');
  const totalCounter = String(steps.length).padStart(2, '0');

  const selectStep = (nextIndex: number, focusTab = false) => {
    const clamped = Math.min(Math.max(nextIndex, 0), steps.length - 1);
    setActiveIndex(clamped);
    if (focusTab) {
      tabRefs.current[clamped]?.focus();
    }
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % steps.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + steps.length) % steps.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = steps.length - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      event.stopPropagation();
      selectStep(nextIndex, true);
    }
  };

  const handleStageKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowRight' && canGoNext) {
      event.preventDefault();
      selectStep(safeIndex + 1);
    } else if (event.key === 'ArrowLeft' && canGoPrev) {
      event.preventDefault();
      selectStep(safeIndex - 1);
    }
  };

  const handleTouchStart = (event: TouchEvent<HTMLDivElement>) => {
    const touch = event.touches[0];
    if (!touch) return;
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (event: TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    const touch = event.changedTouches[0];
    if (!start || !touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;

    if (Math.abs(dx) < SWIPE_THRESHOLD_PX || Math.abs(dx) <= Math.abs(dy) * 1.2) {
      return;
    }

    if (dx < 0 && canGoNext) {
      selectStep(safeIndex + 1);
    } else if (dx > 0 && canGoPrev) {
      selectStep(safeIndex - 1);
    }
  };

  return (
    <div
      data-testid="first-visit-scrollytelling"
      data-active-step={String(safeIndex)}
      onKeyDown={handleStageKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="grid grid-cols-1 gap-7 lg:grid-cols-12 lg:items-center lg:gap-12 xl:gap-16"
    >
      {/* Left Column (~58%): Sculpted Clinical Visual Frame */}
      <div className="lg:col-span-7">
        <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-surface-subtle shadow-[0_24px_56px_-28px_rgba(9,34,53,0.2)] lg:aspect-auto lg:h-[min(60vh,480px)]">
          {steps.map((step, index) => {
            const isActive = index === safeIndex;
            return (
              <div
                key={step.num}
                data-active={isActive ? 'true' : 'false'}
                aria-hidden={!isActive}
                className="journey-stage-media absolute inset-0"
              >
                <Image
                  src={step.imageSrc}
                  alt={step.imageAlt}
                  fill
                  loading={index === 0 ? 'eager' : 'lazy'}
                  sizes="(max-width: 1024px) 100vw, 56vw"
                  className={
                    step.objectPosition === 'top'
                      ? 'object-cover object-top'
                      : 'object-cover object-center'
                  }
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Column (~42%): Calm Editorial Heading, Step Tabs, Copy & Step Controls */}
      <div className="space-y-6 lg:col-span-5 lg:py-2">
        <h2 className="type-h2">{title}</h2>

        {/* Sleek Uppercase Step Navigation Strip */}
        <div
          role="tablist"
          aria-label={title}
          className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-[var(--border-subtle)] sm:gap-x-6"
        >
          {steps.map((step, index) => {
            const isActive = index === safeIndex;
            return (
              <button
                key={step.num}
                ref={(el) => {
                  tabRefs.current[index] = el;
                }}
                id={`${baseId}-tab-${index}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-controls={`${baseId}-panel-${index}`}
                tabIndex={isActive ? 0 : -1}
                data-active={isActive ? 'true' : 'false'}
                data-testid={`first-visit-tab-${index}`}
                onClick={() => selectStep(index)}
                onKeyDown={(e) => handleTabKeyDown(e, index)}
                className="journey-tab-btn relative inline-flex min-h-[44px] cursor-pointer items-center pb-2.5 text-[11px] font-medium tracking-[0.14em] uppercase sm:text-xs"
              >
                <span>{step.tabLabel}</span>
              </button>
            );
          })}
        </div>

        {/* Zero-CLS Stacked Crossfading Step Panels */}
        <div className="grid">
          {steps.map((step, index) => {
            const isActive = index === safeIndex;
            return (
              <div
                key={step.num}
                id={`${baseId}-panel-${index}`}
                role="tabpanel"
                aria-labelledby={`${baseId}-tab-${index}`}
                aria-hidden={!isActive}
                data-active={isActive ? 'true' : 'false'}
                className="journey-step-panel col-start-1 row-start-1 space-y-3 pt-1"
              >
                <h3 className="font-serif text-xl font-medium leading-snug text-cinema sm:text-2xl">
                  {step.title}
                </h3>
                <p className="max-w-[44ch] text-[15px] leading-relaxed text-ink-secondary sm:text-base">
                  {step.body}
                </p>
              </div>
            );
          })}
        </div>

        {/* Quiet Step Progress Hairline */}
        <div aria-hidden="true" className="h-px w-full overflow-hidden bg-[var(--border-subtle)]">
          <div
            data-active-step={String(safeIndex)}
            className="journey-progress-bar h-full bg-primary"
          />
        </div>

        {/* Minimal Step Arrow Controls & Quiet Counter */}
        <div className="flex items-center justify-between gap-4 pt-1">
          <span
            data-testid="first-visit-step-counter"
            className="font-mono text-xs font-medium tracking-[0.14em] text-ink-muted tabular-nums"
          >
            {currentCounter} / {totalCounter}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="first-visit-prev"
              disabled={!canGoPrev}
              onClick={() => selectStep(safeIndex - 1)}
              aria-label={`${prevStep.num} — ${prevStep.title}`}
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink transition-colors duration-200 hover:border-primary/45 hover:bg-surface-subtle hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-hairline disabled:hover:bg-surface-elevated disabled:hover:text-ink"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              data-testid="first-visit-next"
              disabled={!canGoNext}
              onClick={() => selectStep(safeIndex + 1)}
              aria-label={`${nextStep.num} — ${nextStep.title}`}
              className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink transition-colors duration-200 hover:border-primary/45 hover:bg-surface-subtle hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-hairline disabled:hover:bg-surface-elevated disabled:hover:text-ink"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
