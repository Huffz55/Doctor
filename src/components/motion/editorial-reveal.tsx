'use client';

import { useRef, type ReactNode } from 'react';
import { motion, useReducedMotion, useScroll, useTransform } from 'framer-motion';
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
  if (direction === 'none') {
    return { x: 0, y: 0 };
  }
  const gentleY = Math.min(Math.max(distance, 0), 12);
  return { x: 0, y: gentleY };
}

/**
 * Quiet-luxury vertical reveal (opacity + gentle <=12px fade-up) with executive easing.
 * Uses viewport={{ once: true, amount: 0.04 }} so sections never stall invisible or fly sideways.
 * Honors prefers-reduced-motion automatically.
 */
export function EditorialReveal({
  children,
  direction = 'fromBottom',
  delay = 0,
  duration = 0.55,
  distance = 12,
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
      viewport={{ once: true, amount: 0.04 }}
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
 * Renders an exact tabular clinic metric immediately on frame 0 (no slot-machine count-up
 * that transiently displays misleading figures like "51% private" or "7+ years").
 */
export function AnimatedMetricValue({
  target,
  prefix = '',
  suffix = '',
  className,
}: AnimatedMetricValueProps) {
  return (
    <span className={cn('tabular-nums', className)}>
      {prefix}
      {target}
      {suffix}
    </span>
  );
}
