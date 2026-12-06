import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export type SurfaceTone = 'canvas' | 'surface-subtle';

export interface BandDescriptor {
  id: string;
  enabled: boolean;
  content: ReactNode;
  compact?: boolean;
}

export interface ActiveBandPlanItem {
  id: string;
  tone: SurfaceTone;
  content: ReactNode;
  compact?: boolean;
}

export function buildActiveBandPlan(
  bands: BandDescriptor[],
  startTone: SurfaceTone = 'surface-subtle'
): ActiveBandPlanItem[] {
  const active = bands.filter((band) => band.enabled);
  const alternateTone: SurfaceTone = startTone === 'canvas' ? 'surface-subtle' : 'canvas';

  return active.map((band, index) => ({
    id: band.id,
    tone: index % 2 === 0 ? startTone : alternateTone,
    content: band.content,
    compact: band.compact,
  }));
}

export function SurfaceBand({
  id,
  tone,
  compact = false,
  className,
  children,
}: {
  id: string;
  tone: SurfaceTone;
  compact?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      data-band-id={id}
      data-surface-tone={tone}
      className={cn(
        'scroll-mt-16 border-t border-hairline',
        tone === 'canvas' ? 'bg-canvas' : 'bg-surface-subtle',
        compact ? 'py-8 lg:py-10 xl:py-12' : 'py-10 lg:py-14 xl:py-16',
        className
      )}
    >
      <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8">{children}</div>
    </section>
  );
}

/** Deep petrol-navy anchor band; sits outside the white/stone alternation rhythm. */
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
        'bg-anchor text-on-anchor',
        compact ? 'py-7 lg:py-8 xl:py-9' : 'py-10 lg:py-14 xl:py-16',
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
  startTone = 'surface-subtle',
}: {
  bands: BandDescriptor[];
  startTone?: SurfaceTone;
}) {
  const plan = buildActiveBandPlan(bands, startTone);
  if (plan.length === 0) return null;

  return (
    <>
      {plan.map((item) => (
        <SurfaceBand key={item.id} id={item.id} tone={item.tone} compact={item.compact}>
          {item.content}
        </SurfaceBand>
      ))}
    </>
  );
}
