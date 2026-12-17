'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

type MediaStage = '0' | '1' | '2';

interface ScrollRevealMediaProps {
  children: ReactNode;
  className?: string;
  testId?: string;
}

/**
 * Strict-CSP cinematic media reveal wrapper inspired by Neko Health's /health-scan split stage.
 * Drives `data-stage="0|1|2"` via IntersectionObserver thresholds and CSS rules in globals.css.
 * Never starts at opacity: 0 so above-the-fold LCP images remain immediately visible.
 */
export function ScrollRevealMedia({ children, className, testId }: ScrollRevealMediaProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState<MediaStage>('0');

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      const raf = window.requestAnimationFrame(() => setStage('2'));
      return () => window.cancelAnimationFrame(raf);
    }

    let settleRaf = 0;
    let settleTimer: number | undefined;

    const promoteToFull = () => {
      setStage((prev) => (prev === '0' ? '1' : prev));
      settleRaf = window.requestAnimationFrame(() => {
        settleTimer = window.setTimeout(() => {
          setStage('2');
        }, 90);
      });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || !entry.isIntersecting) return;

        if (entry.intersectionRatio >= 0.5) {
          promoteToFull();
          observer.disconnect();
        } else if (entry.intersectionRatio >= 0.15) {
          setStage((prev) => (prev === '0' ? '1' : prev));
        }
      },
      {
        threshold: [0.15, 0.5, 0.85],
      }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(settleRaf);
      if (settleTimer !== undefined) {
        window.clearTimeout(settleTimer);
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-stage={stage}
      data-testid={testId}
      className={cn('scroll-reveal-media', className)}
    >
      {children}
    </div>
  );
}

interface ScrollRevealEditorialProps {
  children: ReactNode;
  className?: string;
}

/**
 * Paired left-column staggered editorial text reveal (`data-revealed="true"`).
 * Starts already readable for instant LCP and settles smoothly without inline styles.
 */
export function ScrollRevealEditorial({ children, className }: ScrollRevealEditorialProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [revealed, setRevealed] = useState(false);

  useEffect(() => {
    const node = containerRef.current;
    if (!node || typeof window === 'undefined') return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion || !('IntersectionObserver' in window)) {
      const raf = window.requestAnimationFrame(() => setRevealed(true));
      return () => window.cancelAnimationFrame(raf);
    }

    let rafId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry || !entry.isIntersecting) return;
        rafId = window.requestAnimationFrame(() => setRevealed(true));
        observer.disconnect();
      },
      { threshold: 0.1 }
    );

    observer.observe(node);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      data-revealed={revealed ? 'true' : 'false'}
      className={cn('scroll-reveal-editorial', className)}
    >
      {children}
    </div>
  );
}
