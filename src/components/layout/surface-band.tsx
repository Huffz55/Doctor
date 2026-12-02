import type { ReactNode } from 'react';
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
        'border-t border-hairline',
        tone === 'canvas' ? 'bg-canvas' : 'bg-surface-subtle',
        compact ? 'py-12 md:py-16' : 'py-16 md:py-24',
        className
      )}
    >
      <div className="mx-auto w-full max-w-[1200px] px-4 sm:px-6 lg:px-8">{children}</div>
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
