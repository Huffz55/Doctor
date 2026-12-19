import { ArrowUpRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import type { ConditionProcedureDTO } from '@/modules/clinical-cms';

interface ClinicalScopeTabsProps {
  items: ConditionProcedureDTO[];
}

function MarqueeTile({
  item,
  duplicate = false,
}: {
  item: ConditionProcedureDTO;
  duplicate?: boolean;
}) {
  return (
    <Link
      href={`/specialties/${item.specialtySlug}`}
      tabIndex={duplicate ? -1 : undefined}
      className="scope-marquee-tile group inline-flex min-h-[48px] shrink-0 items-center gap-2.5 px-5 py-3 text-[15px] text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <span className="whitespace-nowrap font-normal transition-colors duration-200 group-hover:text-primary">
        {item.title}
      </span>
      <ArrowUpRight
        className="h-3.5 w-3.5 shrink-0 text-primary/65 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
        aria-hidden="true"
      />
    </Link>
  );
}

function MarqueeRow({
  items,
  direction,
}: {
  items: ConditionProcedureDTO[];
  direction: 'left' | 'right';
}) {
  if (items.length === 0) return null;

  const trackClass =
    direction === 'left'
      ? 'scope-marquee-track scope-marquee-track-left'
      : 'scope-marquee-track scope-marquee-track-right';

  return (
    <div className="scope-marquee-row overflow-x-clip py-1">
      <div className={trackClass}>
        <div className="scope-marquee-group flex shrink-0 items-center gap-3 pr-3">
          {items.map((item) => (
            <MarqueeTile key={item.id} item={item} />
          ))}
        </div>
        <div
          aria-hidden="true"
          className="scope-marquee-group scope-marquee-duplicate flex shrink-0 items-center gap-3 pr-3"
        >
          {items.map((item) => (
            <MarqueeTile key={`${item.id}-dup`} item={item} duplicate />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ClinicalScopeTabs({ items }: ClinicalScopeTabsProps) {
  const rowOne = items.filter((_, index) => index % 2 === 0);
  const rowTwo = items.filter((_, index) => index % 2 === 1);

  return (
    <div data-testid="clinical-scope-list" className="scope-marquee-shell w-full space-y-2.5 py-1">
      <MarqueeRow items={rowOne} direction="left" />
      <MarqueeRow items={rowTwo} direction="right" />
    </div>
  );
}
