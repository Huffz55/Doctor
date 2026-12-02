'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { BeforeAfterCaseDTO } from '@/modules/clinical-cms';
import { cn } from '@/lib/utils';

export interface BeforeAfterCardLabels {
  sensitivityNotice: string;
  revealButton: string;
  hideButton: string;
  beforeLabel: string;
  afterLabel: string;
  sessionsLabel?: string;
}

interface BeforeAfterCardProps {
  item: BeforeAfterCaseDTO;
  beforeVerifiedSrc: string | null;
  afterVerifiedSrc: string | null;
  labels: BeforeAfterCardLabels;
}

function ClinicalFrame({
  src,
  alt,
  plateLabel,
  revealed,
}: {
  src: string | null;
  alt: string;
  plateLabel: string;
  revealed: boolean;
}) {
  return (
    <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
      <div
        data-testid="before-after-frame-filter"
        className={cn(
          'h-full w-full transition-all duration-300 ease-out',
          revealed ? 'blur-none scale-100' : 'blur-[18px] scale-105 select-none'
        )}
      >
        {src ? (
          <Image
            src={src}
            alt={alt}
            fill
            sizes="(max-width: 768px) 50vw, 25vw"
            className="object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center border-r border-hairline bg-surface-subtle p-6 text-center">
            <span className="font-mono text-xs font-medium tracking-wider text-ink-muted uppercase">
              {plateLabel}
            </span>
            <span className="mt-2 font-serif text-sm text-ink-secondary">{alt}</span>
          </div>
        )}
      </div>
      <span className="absolute left-3 top-3 rounded-[var(--radius-sm)] border border-hairline bg-canvas/95 px-2 py-0.5 font-mono text-[11px] font-medium text-ink">
        {plateLabel}
      </span>
    </div>
  );
}

export function BeforeAfterCard({
  item,
  beforeVerifiedSrc,
  afterVerifiedSrc,
  labels,
}: BeforeAfterCardProps) {
  const [revealed, setRevealed] = useState(false);

  return (
    <article className="overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas">
      <div
        data-testid="before-after-visual"
        data-revealed={revealed ? 'true' : 'false'}
        className="relative border-b border-hairline"
      >
        <div className="grid grid-cols-2 divide-x divide-hairline">
          <ClinicalFrame
            src={beforeVerifiedSrc}
            alt={`${item.title} (${labels.beforeLabel})`}
            plateLabel={labels.beforeLabel}
            revealed={revealed}
          />
          <ClinicalFrame
            src={afterVerifiedSrc}
            alt={`${item.title} (${labels.afterLabel})`}
            plateLabel={labels.afterLabel}
            revealed={revealed}
          />
        </div>

        {!revealed ? (
          <div className="absolute inset-0 flex items-center justify-center bg-canvas/35 p-4">
            <div className="flex max-w-xs flex-col items-center gap-3 rounded-[var(--radius-md)] border border-hairline bg-canvas p-4 text-center shadow-sm">
              <div className="flex items-center gap-1.5 text-xs font-medium text-ink-secondary">
                <ShieldCheck className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>{labels.sensitivityNotice}</span>
              </div>
              <Button type="button" variant="secondary" size="sm" onClick={() => setRevealed(true)}>
                <Eye className="h-4 w-4" aria-hidden="true" />
                {labels.revealButton}
              </Button>
            </div>
          </div>
        ) : (
          <div className="absolute right-3 top-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setRevealed(false)}
              className="min-h-[36px] bg-canvas/95 px-3 text-xs"
            >
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              {labels.hideButton}
            </Button>
          </div>
        )}
      </div>

      <div className="space-y-3 p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">{item.specialtyTitle}</Badge>
          {labels.sessionsLabel && <Badge variant="neutral">{labels.sessionsLabel}</Badge>}
        </div>
        <h3 className="font-sans text-lg font-semibold leading-snug text-ink">{item.title}</h3>
        <p className="text-sm leading-relaxed text-ink-secondary">{item.clinicalContext}</p>
      </div>
    </article>
  );
}
