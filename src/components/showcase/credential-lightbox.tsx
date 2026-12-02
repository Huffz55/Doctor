'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Award, Maximize2 } from 'lucide-react';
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
    <div className="space-y-6">
      {tabs.length > 2 && (
        <div className="flex flex-wrap gap-2">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              aria-pressed={filter === tab.id}
              className={cn(
                'inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border px-4 text-sm font-medium transition-colors cursor-pointer',
                filter === tab.id
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary hover:text-primary'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {visible.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveItem(item)}
            className="group flex flex-col overflow-hidden rounded-[var(--radius-lg)] border border-hairline bg-canvas text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/35 cursor-pointer"
          >
            <div className="flex items-center justify-between border-b border-hairline bg-surface-subtle px-5 py-2.5">
              <span className="type-eyebrow text-primary">{kindLabelMap[item.kind]}</span>
              <span className="font-mono text-xs font-medium text-ink-muted tabular-nums">
                {item.year}
              </span>
            </div>
            <div className="flex flex-1 items-start justify-between gap-4 p-5">
              <div className="space-y-1.5">
                <h3 className="font-serif text-lg font-medium leading-snug text-ink transition-colors group-hover:text-primary">
                  {item.title}
                </h3>
                <p className="text-sm text-ink-secondary">{item.institution}</p>
                {item.country && <p className="text-xs text-ink-muted">{item.country}</p>}
              </div>
              <span
                className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] border border-hairline text-ink-muted transition-colors group-hover:border-primary group-hover:text-primary"
                aria-hidden="true"
              >
                <Maximize2 className="h-4 w-4" />
              </span>
            </div>
          </button>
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
