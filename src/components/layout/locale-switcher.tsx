'use client';

import { useLocale } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { SUPPORTED_LOCALES, type Locale } from '@/lib/i18n/locales';
import { cn } from '@/lib/utils';

const LOCALE_LABELS: Record<Locale, string> = {
  az: 'AZ',
  ru: 'RU',
  en: 'EN',
};

export function LocaleSwitcher({ className }: { className?: string }) {
  const currentLocale = useLocale() as Locale;
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label="Language"
      className={cn(
        'inline-flex items-center rounded-[var(--radius-md)] border border-hairline bg-canvas p-0.5',
        className
      )}
    >
      {SUPPORTED_LOCALES.map((loc) => {
        const isActive = loc === currentLocale;
        return (
          <Link
            key={loc}
            href={pathname || '/'}
            locale={loc}
            hrefLang={loc}
            aria-current={isActive ? 'true' : undefined}
            className={cn(
              'inline-flex min-h-[36px] min-w-[30px] items-center justify-center rounded-[var(--radius-sm)] px-1.5 text-xs font-medium tracking-wide transition-colors min-[375px]:min-w-[34px] sm:min-w-[36px] sm:px-2',
              isActive
                ? 'bg-primary text-on-primary'
                : 'text-ink-secondary hover:bg-surface-subtle hover:text-ink'
            )}
          >
            {LOCALE_LABELS[loc]}
          </Link>
        );
      })}
    </div>
  );
}
