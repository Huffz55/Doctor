'use client';

import { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import type { ConditionProcedureDTO } from '@/modules/clinical-cms';
import { cn } from '@/lib/utils';

interface ConditionGuideSearchProps {
  items: ConditionProcedureDTO[];
  labels: {
    searchPlaceholder: string;
    filterAll: string;
    filterCondition: string;
    filterProcedure: string;
    badgeCondition?: string;
    badgeProcedure?: string;
    noResults: string;
  };
}

export function ConditionGuideSearch({ items, labels }: ConditionGuideSearchProps) {
  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | 'condition' | 'procedure'>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    return items.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!q) return true;
      const haystack = [item.title, item.summary, item.specialtyTitle, ...item.searchKeywords]
        .join(' ')
        .toLocaleLowerCase();
      return haystack.includes(q);
    });
  }, [items, query, kindFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="relative w-full md:max-w-md">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={labels.searchPlaceholder}
            aria-label={labels.searchPlaceholder}
            className="pl-10"
          />
        </div>

        <div role="group" className="inline-flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: labels.filterAll },
              { id: 'condition', label: labels.filterCondition },
              { id: 'procedure', label: labels.filterProcedure },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setKindFilter(tab.id)}
              aria-pressed={kindFilter === tab.id}
              className={cn(
                'inline-flex min-h-[44px] items-center rounded-[var(--radius-md)] border px-4 text-sm font-medium transition-colors cursor-pointer',
                kindFilter === tab.id
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary hover:text-primary'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-8 text-center text-sm text-ink-secondary">
          {labels.noResults}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((item) => (
            <Link
              key={item.id}
              href={`/specialties/${item.specialtySlug}`}
              className="group flex flex-col justify-between rounded-[var(--radius-lg)] border border-hairline bg-canvas p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-primary/40"
            >
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant={item.kind === 'condition' ? 'neutral' : 'primary'}>
                    {item.kind === 'condition'
                      ? (labels.badgeCondition ?? labels.filterCondition)
                      : (labels.badgeProcedure ?? labels.filterProcedure)}
                  </Badge>
                  <span className="text-xs text-ink-muted">{item.specialtyTitle}</span>
                </div>
                <h3 className="text-base font-semibold leading-snug text-ink transition-colors group-hover:text-primary">
                  {item.title}
                </h3>
                <p className="text-sm leading-relaxed text-ink-secondary">{item.summary}</p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
