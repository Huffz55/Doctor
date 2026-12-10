'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { motion, useInView, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { cn } from '@/lib/utils';

export const EDITORIAL_EASE = [0.22, 1, 0.36, 1] as const;

export type RevealDirection = 'fromLeft' | 'fromRight' | 'fromBottom' | 'none';

interface EditorialRevealProps {
  children: ReactNode;
  direction?: RevealDirection;
  delay?: number;
  duration?: number;
  distance?: number;
  immediate?: boolean;
  className?: string;
}

function getInitialOffset(direction: RevealDirection, distance: number) {
  switch (direction) {
    case 'fromLeft':
      return { x: -distance, y: 0 };
    case 'fromRight':
      return { x: distance, y: 0 };
    case 'fromBottom':
      return { x: 0, y: distance };
    case 'none':
    default:
      return { x: 0, y: 0 };
  }
}

/**
 * GPU-only directional entrance (transform + opacity) with luxury cubic-bezier easing.
 * Uses viewport={{ once: true, amount: 0.12 }} so tall sections never stall invisible.
 * Honors prefers-reduced-motion automatically.
 */
export function EditorialReveal({
  children,
  direction = 'fromBottom',
  delay = 0,
  duration = 0.65,
  distance = 28,
  immediate = false,
  className,
}: EditorialRevealProps) {
  const prefersReducedMotion = useReducedMotion();

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  const offset = getInitialOffset(direction, distance);
  const transition = {
    duration,
    delay,
    ease: EDITORIAL_EASE,
  };

  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, x: offset.x, y: offset.y }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={transition}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, x: offset.x, y: offset.y }}
      whileInView={{ opacity: 1, x: 0, y: 0 }}
      viewport={{ once: true, amount: 0.12 }}
      transition={transition}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface EditorialParallaxFrameProps {
  children: ReactNode;
  offsetY?: number;
  className?: string;
}

/**
 * Subtle scroll-linked parallax wrapper for editorial photo frames.
 * Uses GPU-only translateY and disables itself under prefers-reduced-motion.
 */
export function EditorialParallaxFrame({
  children,
  offsetY = 18,
  className,
}: EditorialParallaxFrameProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ['start end', 'end start'],
  });

  const y = useTransform(scrollYProgress, [0, 1], [offsetY, -offsetY]);

  if (prefersReducedMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <div ref={ref} className={cn('will-change-transform', className)}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

interface AnimatedMetricValueProps {
  target: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

/**
 * Smoothly animates a numeric metric when scrolled into view while rendering
 * the final value immediately on SSR and under prefers-reduced-motion.
 */
export function AnimatedMetricValue({
  target,
  prefix = '',
  suffix = '',
  className,
}: AnimatedMetricValueProps) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const isInView = useInView(ref, { once: true, amount: 0.25 });
  const prefersReducedMotion = useReducedMotion();
  const [displayValue, setDisplayValue] = useState<number>(target);
  const hasAnimatedRef = useRef(false);

  useEffect(() => {
    if (!isInView || prefersReducedMotion || hasAnimatedRef.current || target <= 0) {
      return;
    }
    hasAnimatedRef.current = true;
    const durationMs = 900;
    const startTime = performance.now();
    const startValue = Math.max(1, Math.floor(target * 0.25));
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Luxury ease-out cubic
      const eased = 1 - Math.pow(1 - t, 3);
      const current = Math.round(startValue + (target - startValue) * eased);
      setDisplayValue(current);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isInView, prefersReducedMotion, target]);

  return (
    <span ref={ref} className={cn('tabular-nums', className)}>
      {prefix}
      {displayValue}
      {suffix}
    </span>
  );
}
