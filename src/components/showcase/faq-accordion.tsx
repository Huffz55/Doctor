'use client';

import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Plus } from 'lucide-react';
import type { FaqDTO } from '@/modules/clinical-cms';
import { cn } from '@/lib/utils';

interface FaqAccordionProps {
  items: FaqDTO[];
  defaultOpenIndex?: number | null;
  className?: string;
}

export function FaqAccordion({ items, defaultOpenIndex = null, className }: FaqAccordionProps) {
  const baseId = useId();
  const [openIndex, setOpenIndex] = useState<number | null>(defaultOpenIndex);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const handleToggle = (index: number) => {
    setOpenIndex((prev) => (prev === index ? null : index));
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const count = items.length;
    if (count === 0) return;

    let nextIndex: number | null = null;
    if (event.key === 'ArrowDown') {
      nextIndex = (index + 1) % count;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (index - 1 + count) % count;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = count - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      triggerRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      data-testid="home-faq-accordion"
      className={cn('divide-y divide-hairline border-y border-hairline', className)}
    >
      {items.map((faq, index) => {
        const isOpen = openIndex === index;
        const num = String(index + 1).padStart(2, '0');
        const triggerId = `${baseId}-trigger-${index}`;
        const panelId = `${baseId}-panel-${index}`;

        return (
          <div
            key={`${faq.question}-${index}`}
            data-testid={`faq-item-${index}`}
            data-open={isOpen ? 'true' : 'false'}
            className="faq-accordion-item"
          >
            <h3>
              <button
                ref={(el) => {
                  triggerRefs.current[index] = el;
                }}
                id={triggerId}
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => handleToggle(index)}
                onKeyDown={(e) => handleKeyDown(e, index)}
                className="faq-accordion-trigger group flex min-h-[56px] w-full cursor-pointer items-center justify-between gap-4 py-4 text-left text-base font-medium leading-snug text-ink transition-colors duration-200 hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
              >
                <span className="flex min-w-0 items-baseline gap-3.5">
                  <span className="shrink-0 font-mono text-xs font-medium text-primary/80 tabular-nums">
                    {num}
                  </span>
                  <span className="min-w-0">{faq.question}</span>
                </span>
                <span
                  aria-hidden="true"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-hairline bg-surface-elevated text-ink-muted transition-colors duration-200 group-hover:border-primary-border group-hover:text-primary"
                >
                  <Plus className="faq-accordion-icon h-4 w-4" />
                </span>
              </button>
            </h3>

            <div
              id={panelId}
              role="region"
              aria-labelledby={triggerId}
              aria-hidden={!isOpen}
              inert={!isOpen}
              data-open={isOpen ? 'true' : 'false'}
              data-testid={`faq-panel-${index}`}
              className="faq-accordion-panel"
            >
              <div className="faq-accordion-inner">
                <p className="max-w-[65ch] pb-5 pl-8 pr-2 text-sm leading-relaxed text-ink-secondary sm:text-[0.9375rem]">
                  {faq.answer}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
