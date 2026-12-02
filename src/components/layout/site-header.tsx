'use client';

import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { LocaleSwitcher } from './locale-switcher';

interface SiteHeaderProps {
  doctorName: string;
  enableBeforeAfter: boolean;
}

export function SiteHeader({ doctorName, enableBeforeAfter }: SiteHeaderProps) {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const navItems = [
    { href: '/about', label: t('about') },
    { href: '/specialties', label: t('specialties') },
    ...(enableBeforeAfter ? [{ href: '/cases', label: t('cases') }] : []),
    { href: '/guides', label: t('guides') },
    { href: '/contact', label: t('contact') },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-canvas/95">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        {t('skipToContent')}
      </a>

      <div className="mx-auto flex h-14 w-full lg:h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="font-serif text-lg font-medium tracking-tight text-ink transition-colors hover:text-primary sm:text-xl"
        >
          {doctorName}
        </Link>

        <nav aria-label="Main navigation" className="hidden h-full items-stretch gap-7 lg:flex">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'inline-flex items-center border-b-2 text-sm font-medium outline-none transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-primary',
                  active
                    ? 'border-primary text-primary'
                    : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink'
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <LocaleSwitcher />
          <Button asChild size="sm">
            <Link href="/book">{t('book')}</Link>
          </Button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <LocaleSwitcher />
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? t('closeMenu') : t('openMenu')}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] border border-hairline bg-canvas text-ink transition-colors hover:bg-surface-subtle cursor-pointer"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div
          id="mobile-nav-drawer"
          className="border-t border-hairline bg-canvas px-4 pb-6 pt-3 lg:hidden"
        >
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={cn(
                    'flex min-h-[44px] items-center rounded-[var(--radius-md)] px-3 text-base font-medium transition-colors',
                    active ? 'bg-primary-subtle text-primary' : 'text-ink hover:bg-surface-subtle'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
            <Link
              href="/intake"
              onClick={() => setMobileOpen(false)}
              className="flex min-h-[44px] items-center rounded-[var(--radius-md)] px-3 text-base font-medium text-ink-secondary hover:bg-surface-subtle hover:text-ink"
            >
              {t('intake')}
            </Link>
            <div className="pt-3">
              <Button asChild className="w-full">
                <Link href="/book" onClick={() => setMobileOpen(false)}>
                  {t('book')}
                </Link>
              </Button>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
