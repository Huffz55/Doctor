'use client';

import { useMemo, useState } from 'react';
import { ArrowUpRight, Check } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { ConditionProcedureDTO } from '@/modules/clinical-cms';
import { cn } from '@/lib/utils';

type ScopeTabId = 'conditions' | 'cosmetology' | 'laser_surgical';

interface ClinicalScopeTabsProps {
  items: ConditionProcedureDTO[];
  labels: {
    tabConditions: string;
    tabCosmetology: string;
    tabLaserSurgical: string;
  };
}

export function ClinicalScopeTabs({ items, labels }: ClinicalScopeTabsProps) {
  const [activeTab, setActiveTab] = useState<ScopeTabId>('conditions');

  const grouped = useMemo(() => {
    const conditions = items.filter((item) => item.kind === 'condition');
    const cosmetology = items.filter(
      (item) =>
        item.kind === 'procedure' &&
        (item.categoryKey === 'aesthetic' ||
          item.specialtySlug === 'kosmetologiya' ||
          item.slug === 'prp-plazmaterapiya')
    );
    const laserSurgical = items.filter(
      (item) =>
        item.kind === 'procedure' &&
        item.categoryKey !== 'aesthetic' &&
        item.specialtySlug !== 'kosmetologiya' &&
        item.slug !== 'prp-plazmaterapiya'
    );
    return {
      conditions,
      cosmetology,
      laser_surgical: laserSurgical,
    };
  }, [items]);

  const tabs: Array<{ id: ScopeTabId; label: string; count: number }> = [
    { id: 'conditions', label: labels.tabConditions, count: grouped.conditions.length },
    { id: 'cosmetology', label: labels.tabCosmetology, count: grouped.cosmetology.length },
    { id: 'laser_surgical', label: labels.tabLaserSurgical, count: grouped.laser_surgical.length },
  ];

  const activeItems = grouped[activeTab];

  return (
    <div className="space-y-6" data-testid="clinical-scope-tabs">
      <div role="tablist" className="flex flex-wrap gap-2 border-b border-hairline pb-4">
        {tabs.map((tab) => {
          const isSelected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              role="tab"
              type="button"
              aria-selected={isSelected}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'inline-flex min-h-[44px] items-center gap-2 rounded-[var(--radius-md)] border px-4 text-sm font-medium transition-colors cursor-pointer',
                isSelected
                  ? 'border-primary bg-primary text-on-primary'
                  : 'border-border-strong bg-canvas text-ink-secondary hover:border-primary hover:text-primary'
              )}
            >
              <span>{tab.label}</span>
              <span
                className={cn(
                  'font-mono text-xs tabular-nums',
                  isSelected ? 'text-on-anchor-muted' : 'text-ink-muted'
                )}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        className="rounded-[var(--radius-lg)] border border-hairline bg-canvas p-6"
      >
        <ul className="grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2">
          {activeItems.map((item) => (
            <li key={item.id}>
              <Link
                href={`/specialties/${item.specialtySlug}`}
                className="group flex min-h-[44px] items-center justify-between gap-3 border-b border-hairline/70 py-2.5 text-sm transition-colors hover:text-primary"
              >
                <span className="flex items-center gap-2.5">
                  <Check className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="font-medium text-ink transition-colors group-hover:text-primary">
                    {item.title}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-1 text-xs text-ink-muted transition-colors group-hover:text-primary">
                  <span className="hidden sm:inline">{item.specialtyTitle}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
