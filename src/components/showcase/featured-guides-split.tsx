'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ArrowUpRight, BookOpen } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils';

export interface FeaturedGuideSplitItem {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverSrc: string | null;
}

interface FeaturedGuidesSplitProps {
  items: FeaturedGuideSplitItem[];
}

export function FeaturedGuidesSplit({ items }: FeaturedGuidesSplitProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (items.length === 0) return null;

  return (
    <div
      data-testid="featured-guides-split"
      className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-14"
    >
      {/* Left Column (Desktop): Single Calm Crossfade Architectural Preview Frame */}
      <div className="hidden lg:block">
        <div
          data-testid="featured-guides-preview"
          className="grid aspect-[4/3] w-full grid-cols-1 grid-rows-1 overflow-hidden rounded-xl border border-hairline bg-surface-backdrop"
        >
          {items.map((item, index) => {
            const isActive = index === activeIndex;
            const isPortrait = Boolean(item.coverSrc?.includes('/dr-parviz/'));

            return (
              <div
                key={item.id}
                data-testid={`featured-guide-media-${index}`}
                data-active={isActive ? 'true' : 'false'}
                aria-hidden={!isActive}
                className="guides-preview-layer relative col-start-1 row-start-1 h-full w-full"
              >
                {item.coverSrc ? (
                  <Image
                    src={item.coverSrc}
                    alt={item.title}
                    fill
                    loading="eager"
                    sizes="(max-width: 1280px) 42vw, 520px"
                    className={cn('object-cover', isPortrait ? 'object-top' : 'object-[50%_20%]')}
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-ink-muted">
                    <BookOpen className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Right Column: 3 Breathable Hairline-Separated Editorial Rows */}
      <ol className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
        {items.map((item, index) => {
          const isActive = index === activeIndex;

          return (
            <li key={item.id}>
              <Link
                href={`/guides/${item.slug}`}
                onMouseEnter={() => setActiveIndex(index)}
                onFocus={() => setActiveIndex(index)}
                data-testid={`featured-guide-row-${index}`}
                data-active={isActive ? 'true' : 'false'}
                className="guides-editorial-row group flex items-start gap-5 py-6 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary sm:gap-6"
              >
                <span
                  className={cn(
                    'mt-1 shrink-0 font-mono text-xs font-medium tracking-wider tabular-nums transition-colors duration-200',
                    isActive ? 'text-primary' : 'text-ink-muted group-hover:text-primary'
                  )}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>

                <div className="min-w-0 flex-1 space-y-2">
                  <h3
                    className={cn(
                      'font-serif text-lg font-medium leading-snug tracking-[-0.01em] transition-colors duration-200 sm:text-xl',
                      isActive ? 'text-primary' : 'text-ink group-hover:text-primary'
                    )}
                  >
                    {item.title}
                  </h3>
                  <p className="line-clamp-2 text-sm leading-relaxed text-ink-muted">
                    {item.excerpt}
                  </p>
                </div>

                <ArrowUpRight
                  className={cn(
                    'guides-row-arrow mt-1 h-4 w-4 shrink-0',
                    isActive ? 'text-primary' : 'text-ink-muted'
                  )}
                  aria-hidden="true"
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
