import { Fragment, type HTMLAttributes, type ReactNode } from 'react';
import {
  OrganicDivider,
  type OrganicDividerSurface,
  type OrganicDividerVariant,
} from '@/components/layout/organic-divider';
import { cn } from '@/lib/utils';

export type SurfaceTone = 'canvas' | 'surface-subtle' | 'petrol' | 'photo';

export interface BandDescriptor {
  id: string;
  enabled: boolean;
  content: ReactNode;
  compact?: boolean;
  tone?: SurfaceTone;
  fullBleed?: boolean;
  topCurve?: OrganicDividerVariant | false;
  bottomCurve?: OrganicDividerVariant | false;
  className?: string;
}

export interface ActiveBandPlanItem {
  id: string;
  tone: SurfaceTone;
  content: ReactNode;
  compact?: boolean;
  fullBleed?: boolean;
  topCurve?: OrganicDividerVariant | false;
  bottomCurve?: OrganicDividerVariant | false;
  className?: string;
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
      topCurve: band.topCurve,
      bottomCurve: band.bottomCurve,
      className: band.className,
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
    petrol: 'cinema-petrol-band text-on-anchor',
    photo: 'relative overflow-hidden bg-cinema text-on-anchor',
  };

  const spacingClasses = fullBleed
    ? ''
    : compact
      ? 'py-8 md:py-10 lg:py-12'
      : 'py-10 md:py-14 lg:py-16';

  return (
    <section
      id={id}
      data-band-id={id}
      data-surface-tone={tone}
      className={cn('scroll-mt-20', toneClasses[tone], spacingClasses, className)}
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
        compact ? 'py-6 lg:py-7' : 'py-10 md:py-12 lg:py-14',
        className
      )}
      {...rest}
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">{children}</div>
    </section>
  );
}

function toDividerSurface(tone: SurfaceTone): OrganicDividerSurface | null {
  if (tone === 'canvas' || tone === 'surface-subtle' || tone === 'petrol') {
    return tone;
  }
  return null;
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
      {plan.map((item, index) => {
        const prevTone = index === 0 ? startTone : plan[index - 1]!.tone;
        const nextTone = index < plan.length - 1 ? plan[index + 1]!.tone : null;

        const currSurface = toDividerSurface(item.tone);
        const prevSurface = toDividerSurface(prevTone);
        const nextSurface = nextTone ? toDividerSurface(nextTone) : null;

        // Automatically melt canvas/surface-subtle <-> petrol transitions with organic curves
        const resolvedTopCurve: OrganicDividerVariant | false =
          item.topCurve !== undefined
            ? item.topCurve
            : currSurface === 'petrol' && prevSurface && prevSurface !== 'petrol'
              ? 'wave'
              : false;

        const resolvedBottomCurve: OrganicDividerVariant | false =
          item.bottomCurve !== undefined
            ? item.bottomCurve
            : currSurface === 'petrol' && nextSurface && nextSurface !== 'petrol'
              ? index % 2 === 0
                ? 'arch'
                : 'slant-soft'
              : false;

        const suppressTopBorder = currSurface !== 'petrol' && prevSurface === 'petrol' && index > 0;
        const followsPetrol = currSurface !== 'petrol' && prevSurface === 'petrol' && index > 0;
        const precedesPetrol = currSurface !== 'petrol' && nextSurface === 'petrol';

        return (
          <Fragment key={item.id}>
            {resolvedTopCurve && currSurface && prevSurface && (
              <OrganicDivider
                variant={resolvedTopCurve}
                from={prevSurface}
                to={currSurface}
                flip={index % 2 === 1}
              />
            )}
            <SurfaceBand
              id={item.id}
              tone={item.tone}
              compact={item.compact}
              fullBleed={item.fullBleed}
              className={cn(
                suppressTopBorder && 'border-t-0',
                followsPetrol && 'band-after-petrol',
                precedesPetrol && 'band-before-petrol',
                item.className
              )}
            >
              {item.content}
            </SurfaceBand>
            {resolvedBottomCurve && currSurface && nextSurface && (
              <OrganicDivider
                variant={resolvedBottomCurve}
                from={currSurface}
                to={nextSurface}
                flip={index % 2 === 0}
              />
            )}
          </Fragment>
        );
      })}
    </>
  );
}
