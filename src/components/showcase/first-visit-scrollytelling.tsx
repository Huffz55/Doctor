'use client';

import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import Image from 'next/image';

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

export function FirstVisitScrollytelling({ title, steps }: FirstVisitScrollytellingProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const sentinelRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const manualLockScrollY = useRef<number | null>(null);
  const baseId = useId();

  useEffect(() => {
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) {
      return;
    }

    const mediaQuery = window.matchMedia('(min-width: 1024px)');
    let observer: IntersectionObserver | null = null;

    const handleScrollUnlock = () => {
      if (manualLockScrollY.current === null) return;
      if (Math.abs(window.scrollY - manualLockScrollY.current) > 28) {
        manualLockScrollY.current = null;
      }
    };

    const connectObserver = () => {
      observer?.disconnect();
      observer = null;

      if (!mediaQuery.matches) return;

      const nodes = sentinelRefs.current.filter((node): node is HTMLDivElement => node !== null);
      if (nodes.length === 0) return;

      observer = new IntersectionObserver(
        (entries) => {
          if (manualLockScrollY.current !== null) return;

          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            const rawIndex = (entry.target as HTMLElement).dataset.stepIndex;
            const parsed = rawIndex !== undefined ? Number.parseInt(rawIndex, 10) : Number.NaN;
            if (!Number.isNaN(parsed) && parsed >= 0 && parsed < steps.length) {
              setActiveIndex(parsed);
            }
          }
        },
        {
          rootMargin: '-42% 0px -42% 0px',
          threshold: 0,
        }
      );

      for (const node of nodes) {
        observer.observe(node);
      }
    };

    connectObserver();
    window.addEventListener('scroll', handleScrollUnlock, { passive: true });
    mediaQuery.addEventListener('change', connectObserver);

    return () => {
      observer?.disconnect();
      window.removeEventListener('scroll', handleScrollUnlock);
      mediaQuery.removeEventListener('change', connectObserver);
    };
  }, [steps.length]);

  const handleSelectStep = (index: number) => {
    setActiveIndex(index);
    if (typeof window !== 'undefined') {
      manualLockScrollY.current = window.scrollY;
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
      handleSelectStep(nextIndex);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      data-testid="first-visit-scrollytelling"
      data-active-step={String(activeIndex)}
      className="relative lg:min-h-[195vh]"
    >
      {/* Unobtrusive desktop scroll progression sentinels (never traps scrolling) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 hidden flex-col lg:flex"
      >
        {steps.map((step, index) => (
          <div
            key={step.num}
            ref={(el) => {
              sentinelRefs.current[index] = el;
            }}
            data-step-index={String(index)}
            className="flex-1"
          />
        ))}
      </div>

      {/* Sticky Split Clinical Scrollytelling Stage */}
      <div className="grid grid-cols-1 gap-7 lg:sticky lg:top-24 lg:grid-cols-12 lg:items-center lg:gap-12 xl:gap-16">
        {/* Left Column (~58%): Sculpted Tall Clinical Visual Frame */}
        <div className="lg:col-span-7">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-surface-subtle shadow-[0_24px_56px_-28px_rgba(9,34,53,0.22)] lg:aspect-auto lg:h-[min(64vh,520px)]">
            {steps.map((step, index) => {
              const isActive = index === activeIndex;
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

        {/* Right Column (~42%): Calm Sticky Editorial Heading, Tab Strip & Crossfading Copy */}
        <div className="space-y-6 lg:col-span-5 lg:py-4">
          <h2 className="type-h2">{title}</h2>

          {/* Sleek Uppercase Step Navigation Strip */}
          <div
            role="tablist"
            aria-label={title}
            className="flex flex-wrap items-center gap-x-5 gap-y-1 border-b border-[var(--border-subtle)] sm:gap-x-6"
          >
            {steps.map((step, index) => {
              const isActive = index === activeIndex;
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
                  onClick={() => handleSelectStep(index)}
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
              const isActive = index === activeIndex;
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
              data-active-step={String(activeIndex)}
              className="journey-progress-bar h-full bg-primary"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
