'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useLocale } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/i18n/locales';
import { cn } from '@/lib/utils';

const LOCALE_META: Record<Locale, { code: string; nativeName: string }> = {
  az: { code: 'AZ', nativeName: 'Azərbaycan' },
  ru: { code: 'RU', nativeName: 'Русский' },
  en: { code: 'EN', nativeName: 'English' },
};

export function LocaleSwitcher({
  className,
  inverse = false,
}: {
  className?: string;
  inverse?: boolean;
}) {
  const currentLocale = useLocale() as Locale;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [prevKey, setPrevKey] = useState(`${currentLocale}:${pathname}`);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  const currentKey = `${currentLocale}:${pathname}`;
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const items = Array.from(
          containerRef.current?.querySelectorAll<HTMLAnchorElement>('[role="menuitemradio"]') ?? []
        );
        if (items.length === 0) return;
        e.preventDefault();
        const currentIndex = items.indexOf(document.activeElement as HTMLAnchorElement);
        const delta = e.key === 'ArrowDown' ? 1 : -1;
        const nextIndex =
          currentIndex === -1
            ? e.key === 'ArrowDown'
              ? 0
              : items.length - 1
            : (currentIndex + delta + items.length) % items.length;
        items[nextIndex]?.focus();
      }
    };

    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [open]);

  const activeMeta = LOCALE_META[currentLocale];

  return (
    <div ref={containerRef} className={cn('relative inline-flex', className)}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Language: ${activeMeta.nativeName}`}
        data-testid="locale-switcher-trigger"
        onClick={() => setOpen((prev) => !prev)}
        className={cn(
          'inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 text-xs font-medium transition-colors cursor-pointer',
          inverse
            ? 'border-on-anchor/25 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:border-accent-warm/65 hover:bg-on-anchor/18'
            : 'border-hairline bg-canvas text-ink-secondary hover:border-primary/40 hover:bg-surface-subtle hover:text-primary'
        )}
      >
        <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span className={cn('font-mono tracking-wide', inverse ? 'text-on-anchor' : 'text-ink')}>
          {activeMeta.code}
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 transition-transform duration-150',
            inverse ? 'text-on-anchor/80' : 'text-ink-muted',
            open && (inverse ? 'rotate-180 text-accent-warm-border' : 'rotate-180 text-primary')
          )}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Language"
          className="clinical-popover-enter absolute right-0 top-full z-40 mt-1.5 w-40 rounded-xl border border-hairline bg-canvas p-1.5 shadow-[0_16px_40px_-12px_rgba(17,24,39,0.14)]"
        >
          {SUPPORTED_LOCALES.map((loc) => {
            const isActive = loc === currentLocale;
            const meta = LOCALE_META[loc];
            return (
              <Link
                key={loc}
                href={pathname || '/'}
                locale={loc}
                hrefLang={loc}
                role="menuitemradio"
                aria-checked={isActive}
                onClick={() => setOpen(false)}
                className={cn(
                  'flex min-h-[36px] items-center justify-between gap-2 rounded-[var(--radius-lg)] px-2.5 py-1.5 text-sm transition-colors',
                  isActive
                    ? 'bg-primary-subtle font-medium text-primary'
                    : 'text-ink hover:bg-surface-subtle hover:text-primary'
                )}
              >
                <span className="flex items-center gap-2">
                  <span>{meta.nativeName}</span>
                  <span className="font-mono text-[11px] text-ink-muted">{meta.code}</span>
                </span>
                {isActive && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
