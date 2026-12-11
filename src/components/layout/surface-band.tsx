import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type SurfaceTone = 'canvas' | 'surface-subtle' | 'petrol' | 'photo';

export interface BandDescriptor {
  id: string;
  enabled: boolean;
  content: ReactNode;
  compact?: boolean;
  tone?: SurfaceTone;
  fullBleed?: boolean;
}

export interface ActiveBandPlanItem {
  id: string;
  tone: SurfaceTone;
  content: ReactNode;
  compact?: boolean;
  fullBleed?: boolean;
}

/**
 * Resolves enabled bands onto one continuous architectural warm porcelain canvas
 * (`canvas`) punctuated only by explicit deep petrol cinema (`petrol`) or full-bleed
 * photographic (`photo`) bands — eliminating repetitive white/cream zebra striping.
 */
export function buildActiveBandPlan(
  bands: BandDescriptor[],
  defaultTone: SurfaceTone = 'canvas'
): ActiveBandPlanItem[] {
  return bands
    .filter((band) => band.enabled)
    .map((band) => ({
      id: band.id,
      tone: band.tone ?? defaultTone,
      content: band.content,
      compact: band.compact,
      fullBleed: band.fullBleed,
    }));
}

export function SurfaceBand({
  id,
  tone,
  compact = false,
  fullBleed = false,
  className,
  children,
}: {
  id: string;
  tone: SurfaceTone;
  compact?: boolean;
  fullBleed?: boolean;
  className?: string;
  children: ReactNode;
}) {
  const toneClasses: Record<SurfaceTone, string> = {
    canvas: 'border-t border-[var(--border-subtle)]/70 bg-canvas text-ink',
    'surface-subtle': 'border-t border-[var(--border-subtle)]/70 bg-surface-subtle text-ink',
    petrol: 'cinema-petrol-band border-t border-accent-warm/20 text-on-anchor',
    photo: 'relative overflow-hidden bg-cinema text-on-anchor',
  };

  const spacingClasses = fullBleed
    ? ''
    : compact
      ? 'py-10 lg:py-12 xl:py-14'
      : 'py-14 lg:py-20 xl:py-24';

  return (
    <section
      id={id}
      data-band-id={id}
      data-surface-tone={tone}
      className={cn('scroll-mt-24', toneClasses[tone], spacingClasses, className)}
    >
      {fullBleed ? (
        children
      ) : (
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">{children}</div>
      )}
    </section>
  );
}

/** Deep petrol-navy anchor band; sits outside the continuous porcelain canvas. */
export function AnchorBand({
  id,
  compact = false,
  className,
  children,
  ...rest
}: {
  id: string;
  compact?: boolean;
  className?: string;
  children: ReactNode;
} & Omit<HTMLAttributes<HTMLElement>, 'id' | 'className' | 'children'>) {
  return (
    <section
      id={id}
      data-band-id={id}
      data-surface-tone="anchor"
      className={cn(
        'bg-cinema text-on-anchor',
        compact ? 'py-7 lg:py-8 xl:py-9' : 'py-12 lg:py-16 xl:py-20',
        className
      )}
      {...rest}
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">{children}</div>
    </section>
  );
}

export function SurfaceBandStack({
  bands,
  startTone = 'canvas',
}: {
  bands: BandDescriptor[];
  startTone?: SurfaceTone;
}) {
  const plan = buildActiveBandPlan(bands, startTone);
  if (plan.length === 0) return null;

  return (
    <>
      {plan.map((item) => (
        <SurfaceBand
          key={item.id}
          id={item.id}
          tone={item.tone}
          compact={item.compact}
          fullBleed={item.fullBleed}
        >
          {item.content}
        </SurfaceBand>
      ))}
    </>
  );
}
