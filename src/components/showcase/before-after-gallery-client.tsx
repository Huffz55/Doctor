'use client';

import { useMemo, useState } from 'react';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { cn } from '@/lib/utils';
import type { BeforeAfterCaseDTO } from '@/modules/clinical-cms';
import { BeforeAfterCard, type BeforeAfterCardLabels } from './before-after-card';

export interface ResolvedCaseItem {
  item: BeforeAfterCaseDTO;
  beforeVerifiedSrc: string | null;
  afterVerifiedSrc: string | null;
  labels: BeforeAfterCardLabels;
}

interface BeforeAfterGalleryClientProps {
  items: ResolvedCaseItem[];
  allCategoriesLabel: string;
  showFilters?: boolean;
}

export function BeforeAfterGalleryClient({
  items,
  allCategoriesLabel,
  showFilters = true,
}: BeforeAfterGalleryClientProps) {
  const [selectedSlug, setSelectedSlug] = useState<string>('all');

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of items) {
      if (entry.item.specialtySlug && entry.item.specialtyTitle) {
        map.set(entry.item.specialtySlug, entry.item.specialtyTitle);
      }
    }
    return Array.from(map.entries()).map(([slug, title]) => ({ slug, title }));
  }, [items]);

  const filtered = useMemo(() => {
    if (selectedSlug === 'all') return items;
    return items.filter((entry) => entry.item.specialtySlug === selectedSlug);
  }, [items, selectedSlug]);

  return (
    <div className="space-y-6">
      {showFilters && categories.length >= 2 && (
        <div
          role="group"
          aria-label={allCategoriesLabel}
          className="flex flex-wrap items-center gap-2"
        >
          <button
            type="button"
            aria-pressed={selectedSlug === 'all'}
            onClick={() => setSelectedSlug('all')}
            className={cn(
              'inline-flex min-h-[40px] cursor-pointer items-center rounded-[var(--radius-md)] border px-3.5 text-sm font-medium transition-colors',
              selectedSlug === 'all'
                ? 'border-primary bg-primary-subtle text-primary'
                : 'border-hairline bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink'
            )}
          >
            {allCategoriesLabel}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.slug}
              type="button"
              aria-pressed={selectedSlug === cat.slug}
              onClick={() => setSelectedSlug(cat.slug)}
              className={cn(
                'inline-flex min-h-[40px] cursor-pointer items-center rounded-[var(--radius-md)] border px-3.5 text-sm font-medium transition-colors',
                selectedSlug === cat.slug
                  ? 'border-primary bg-primary-subtle text-primary'
                  : 'border-hairline bg-canvas text-ink-secondary hover:border-border-strong hover:text-ink'
              )}
            >
              {cat.title}
            </button>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((entry, index) => (
          <EditorialReveal
            key={entry.item.id}
            direction={index % 2 === 0 ? 'fromLeft' : 'fromRight'}
            delay={Math.min(index * 0.08, 0.24)}
            className="h-full"
          >
            <BeforeAfterCard
              item={entry.item}
              beforeVerifiedSrc={entry.beforeVerifiedSrc}
              afterVerifiedSrc={entry.afterVerifiedSrc}
              labels={entry.labels}
            />
          </EditorialReveal>
        ))}
      </div>
    </div>
  );
}
