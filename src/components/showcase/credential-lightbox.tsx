'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, Award } from 'lucide-react';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/overlays';
import type { CredentialDTO } from '@/modules/clinical-cms';
import { cn } from '@/lib/utils';

export interface CredentialWithAsset extends CredentialDTO {
  verifiedImageSrc: string | null;
}

interface CredentialLightboxProps {
  items: CredentialWithAsset[];
  labels: {
    all: string;
    education: string;
    membership: string;
    congress: string;
    certificate: string;
    viewCertificate: string;
  };
}

export function CredentialLightbox({ items, labels }: CredentialLightboxProps) {
  const [filter, setFilter] = useState<'all' | CredentialDTO['kind']>('all');
  const [activeItem, setActiveItem] = useState<CredentialWithAsset | null>(null);

  const kindLabelMap: Record<CredentialDTO['kind'], string> = {
    education: labels.education,
    membership: labels.membership,
    congress: labels.congress,
    certificate: labels.certificate,
  };

  const visible = filter === 'all' ? items : items.filter((i) => i.kind === filter);
  const availableKinds = new Set(items.map((i) => i.kind));
  const tabs = (
    [
      { id: 'all', label: labels.all },
      { id: 'membership', label: labels.membership },
      { id: 'certificate', label: labels.certificate },
      { id: 'congress', label: labels.congress },
      { id: 'education', label: labels.education },
    ] as const
  ).filter((tab) => tab.id === 'all' || availableKinds.has(tab.id));

  return (
    <div className="space-y-8">
      {tabs.length > 2 && (
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={filter === tab.id}
              className={cn(
                'inline-flex min-h-[44px] items-center rounded-full border px-4 text-sm font-medium transition-colors cursor-pointer',
                filter === tab.id
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-[var(--border-subtle)] bg-canvas text-ink-secondary hover:border-primary/50 hover:text-primary'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-x-12 border-b border-[var(--border-subtle)] md:grid-cols-2">
        {visible.map((item, index) => (
          <EditorialReveal
            key={item.id}
            direction="fromBottom"
            delay={Math.min(index * 0.06, 0.24)}
            distance={18}
          >
            <button
              type="button"
              onClick={() => setActiveItem(item)}
              className="group flex h-full w-full cursor-pointer flex-col justify-between gap-4 border-t border-[var(--border-subtle)] py-6 text-left transition-colors duration-200 hover:border-accent-warm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary"
            >
              <div className="flex items-center justify-between gap-4">
                <span className="type-eyebrow text-accent-warm-ink">{kindLabelMap[item.kind]}</span>
                <span className="font-mono text-xs font-medium text-ink-muted tabular-nums">
                  {item.year}
                </span>
              </div>

              <div className="flex items-start justify-between gap-5">
                <div className="space-y-1.5">
                  <h3 className="font-serif text-xl font-medium leading-snug text-ink transition-colors group-hover:text-primary">
                    {item.title}
                  </h3>
                  <p className="text-sm text-ink-secondary">
                    {item.institution}
                    {item.country ? ` · ${item.country}` : ''}
                  </p>
                </div>

                <span
                  className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--border-subtle)] text-ink-muted transition-all duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:border-accent-warm group-hover:bg-accent-warm-subtle group-hover:text-primary"
                  aria-hidden="true"
                >
                  <ArrowUpRight className="h-4 w-4" />
                </span>
              </div>
            </button>
          </EditorialReveal>
        ))}
      </div>

      <Dialog open={Boolean(activeItem)} onOpenChange={(open) => !open && setActiveItem(null)}>
        <DialogContent>
          {activeItem && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Badge variant="primary">{kindLabelMap[activeItem.kind]}</Badge>
                <span className="font-mono text-xs text-ink-muted tabular-nums">
                  {activeItem.year}
                </span>
              </div>
              <DialogTitle>{activeItem.title}</DialogTitle>
              <DialogDescription>
                {activeItem.institution}
                {activeItem.country ? ` · ${activeItem.country}` : ''}
              </DialogDescription>
              <div className="relative aspect-[16/10] w-full overflow-hidden rounded-[var(--radius-md)] border border-hairline bg-surface-subtle">
                {activeItem.verifiedImageSrc ? (
                  <Image
                    src={activeItem.verifiedImageSrc}
                    alt={activeItem.title}
                    fill
                    sizes="(max-width: 768px) 90vw, 640px"
                    className="object-contain p-2"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center">
                    <Award className="h-8 w-8 text-primary" aria-hidden="true" />
                    <p className="font-serif text-lg text-ink">{activeItem.title}</p>
                    <p className="font-mono text-xs text-ink-muted tabular-nums">
                      {activeItem.institution} · {activeItem.year}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
