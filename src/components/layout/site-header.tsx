'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, Menu, Search, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { GlobalSearchIndexDTO, SpecialtySummaryDTO } from '@/modules/clinical-cms';
import { HeaderSearchModal } from './header-search-modal';
import { LocaleSwitcher } from './locale-switcher';

interface NavSubItem {
  href: string;
  label: string;
}

interface NavItemConfig {
  key: string;
  href: string;
  label: string;
  children?: NavSubItem[];
}

interface SiteHeaderProps {
  doctorName: string;
  enableBeforeAfter: boolean;
  enableSelfCheckTools: boolean;
  specialties: SpecialtySummaryDTO[];
  searchIndex: GlobalSearchIndexDTO;
}

function hasDarkHeroRoute(pathname: string): boolean {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  if (
    normalized === '/' ||
    normalized === '' ||
    normalized === '/about' ||
    normalized === '/specialties' ||
    normalized === '/guides' ||
    normalized === '/cases' ||
    normalized === '/contact' ||
    normalized === '/tools' ||
    normalized === '/book' ||
    normalized === '/intake' ||
    normalized === '/status'
  ) {
    return true;
  }
  return normalized.startsWith('/specialties/');
}

export function SiteHeader({
  doctorName,
  enableBeforeAfter,
  enableSelfCheckTools,
  specialties,
  searchIndex,
}: SiteHeaderProps) {
  const t = useTranslations('nav');
  const tSearch = useTranslations('search');
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const hasDarkHero = hasDarkHeroRoute(pathname);
  const [scrolled, setScrolled] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const navRef = useRef<HTMLElement | null>(null);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpenDropdown(null);
    setMobileOpen(false);
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setOpenDropdown(null);
      }
    };
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenDropdown(null);
      }
    };
    onScroll();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  const navItems: NavItemConfig[] = [
    {
      key: 'about',
      href: '/about',
      label: t('about'),
      children: [
        { href: '/about#timeline', label: t('aboutTimeline') },
        { href: '/about#mission', label: t('aboutMission') },
        { href: '/about#credentials', label: t('aboutCredentials') },
      ],
    },
    {
      key: 'specialties',
      href: '/specialties',
      label: t('specialties'),
      children: [
        ...specialties.map((s) => ({
          href: `/specialties/${s.slug}`,
          label: s.title,
        })),
        ...(enableBeforeAfter ? [{ href: '/cases', label: t('cases') }] : []),
      ],
    },
    {
      key: 'guides',
      href: '/guides',
      label: t('guides'),
      children: [
        { href: '/guides#articles', label: t('guidesArticles') },
        { href: '/guides#media', label: t('guidesMedia') },
        ...(enableSelfCheckTools ? [{ href: '/tools', label: t('guidesTools') }] : []),
      ],
    },
    { key: 'contact', href: '/contact', label: t('contact') },
  ];

  const isTransparent = hasDarkHero && !scrolled && !mobileOpen;

  return (
    <header
      data-header-tone={isTransparent ? 'transparent' : 'solid'}
      className={cn(
        'z-30 border-b transition-[background-color,border-color,box-shadow,color] duration-300',
        hasDarkHero ? 'fixed inset-x-0 top-0' : 'sticky top-0',
        isTransparent
          ? 'border-on-anchor/12 bg-transparent text-on-anchor'
          : 'border-hairline bg-canvas/98 text-ink backdrop-blur-md',
        !isTransparent && scrolled && 'shadow-[0_6px_24px_-12px_rgba(9,34,53,0.14)]'
      )}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
      >
        {t('skipToContent')}
      </a>

      <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between gap-2 px-4 sm:gap-4 sm:px-6 lg:h-16 lg:px-8">
        <Link
          href="/"
          className={cn(
            'whitespace-nowrap rounded-[var(--radius-sm)] font-serif text-base font-medium tracking-tight transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 min-[375px]:text-lg sm:text-xl',
            isTransparent
              ? 'text-on-anchor hover:text-accent-warm-border focus-visible:outline-accent-warm'
              : 'text-ink hover:text-primary focus-visible:outline-primary'
          )}
        >
          {doctorName}
        </Link>

        <nav
          ref={navRef}
          aria-label="Main navigation"
          className="hidden h-full items-stretch gap-6 lg:flex"
        >
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isOpen = openDropdown === item.key;

            if (!hasChildren) {
              return (
                <Link
                  key={item.key}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'inline-flex items-center border-b-2 text-sm font-medium outline-none transition-colors focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[-6px]',
                    isTransparent
                      ? active
                        ? 'border-accent-warm text-on-anchor focus-visible:outline-accent-warm'
                        : 'border-transparent text-on-anchor/88 hover:border-accent-warm/60 hover:text-on-anchor focus-visible:outline-accent-warm'
                      : active
                        ? 'border-primary text-primary focus-visible:outline-primary'
                        : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink focus-visible:outline-primary'
                  )}
                >
                  {item.label}
                </Link>
              );
            }

            return (
              <div
                key={item.key}
                className="relative flex h-full items-stretch"
                onMouseEnter={() => setOpenDropdown(item.key)}
                onMouseLeave={() => setOpenDropdown((prev) => (prev === item.key ? null : prev))}
              >
                <div
                  className={cn(
                    'inline-flex items-center gap-1 border-b-2 transition-colors',
                    isTransparent
                      ? active
                        ? 'border-accent-warm text-on-anchor'
                        : 'border-transparent text-on-anchor/88 hover:border-accent-warm/60 hover:text-on-anchor'
                      : active
                        ? 'border-primary text-primary'
                        : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink'
                  )}
                >
                  <Link
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setOpenDropdown(null)}
                    className={cn(
                      'inline-flex h-full items-center text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-[-6px]',
                      isTransparent
                        ? 'focus-visible:outline-accent-warm'
                        : 'focus-visible:outline-primary'
                    )}
                  >
                    {item.label}
                  </Link>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    aria-label={`${item.label} — ${t('openSubmenu')}`}
                    onClick={() => setOpenDropdown((prev) => (prev === item.key ? null : item.key))}
                    className={cn(
                      'inline-flex h-7 w-6 items-center justify-center rounded-[var(--radius-sm)] transition-colors cursor-pointer',
                      isTransparent
                        ? 'text-on-anchor/75 hover:text-accent-warm-border'
                        : 'text-ink-muted hover:text-primary'
                    )}
                  >
                    <ChevronDown
                      className={cn(
                        'h-3.5 w-3.5 transition-transform duration-150',
                        isOpen &&
                          (isTransparent
                            ? 'rotate-180 text-accent-warm-border'
                            : 'rotate-180 text-primary')
                      )}
                      aria-hidden="true"
                    />
                  </button>
                </div>

                {isOpen && item.children && (
                  <div
                    role="menu"
                    aria-label={item.label}
                    className="clinical-popover-enter absolute left-0 top-full z-40 w-60 pt-1.5"
                  >
                    <div className="rounded-xl border border-hairline bg-canvas p-1.5 shadow-[0_16px_40px_-12px_rgba(17,24,39,0.14)]">
                      {item.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          role="menuitem"
                          onClick={() => setOpenDropdown(null)}
                          className="group flex min-h-[36px] items-center justify-between gap-2.5 rounded-[var(--radius-lg)] px-3 py-2 transition-colors hover:bg-primary-subtle"
                        >
                          <span className="truncate text-sm font-medium text-ink transition-colors group-hover:text-primary">
                            {child.label}
                          </span>
                          <ChevronRight
                            className="h-3.5 w-3.5 shrink-0 text-ink-muted/60 transition-all duration-150 group-hover:translate-x-0.5 group-hover:text-primary"
                            aria-hidden="true"
                          />
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 lg:flex">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={tSearch('buttonLabel')}
            title={tSearch('buttonLabel')}
            data-testid="header-search-trigger"
            className={cn(
              'inline-flex min-h-[40px] items-center gap-2 rounded-[var(--radius-md)] border px-3 text-xs font-medium transition-colors cursor-pointer',
              isTransparent
                ? 'border-on-anchor/25 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:border-accent-warm/65 hover:bg-on-anchor/18'
                : 'border-hairline bg-canvas text-ink-secondary hover:border-primary/40 hover:bg-surface-subtle hover:text-primary'
            )}
          >
            <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="hidden xl:inline">{tSearch('buttonLabel')}</span>
          </button>
          <LocaleSwitcher inverse={isTransparent} />
          <Button
            asChild
            size="sm"
            variant={isTransparent ? 'inverse' : 'primary'}
            className={
              isTransparent
                ? 'border border-accent-warm-border/70 bg-canvas text-cinema hover:bg-accent-warm-subtle'
                : undefined
            }
          >
            <Link href="/book">{t('book')}</Link>
          </Button>
        </div>

        <div className="flex items-center gap-1.5 lg:hidden">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label={tSearch('buttonLabel')}
            className={cn(
              'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] border transition-colors cursor-pointer',
              isTransparent
                ? 'border-on-anchor/25 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:bg-on-anchor/18'
                : 'border-hairline bg-canvas text-ink hover:bg-surface-subtle'
            )}
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>
          <LocaleSwitcher inverse={isTransparent} />
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={mobileOpen ? t('closeMenu') : t('openMenu')}
            onClick={() => setMobileOpen((prev) => !prev)}
            className={cn(
              'inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] border transition-colors cursor-pointer',
              isTransparent
                ? 'border-on-anchor/25 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:bg-on-anchor/18'
                : 'border-hairline bg-canvas text-ink hover:bg-surface-subtle'
            )}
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
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const expanded = mobileExpanded === item.key;

              return (
                <div key={item.key} className="flex flex-col">
                  <div className="flex items-center justify-between gap-2">
                    <Link
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex min-h-[44px] flex-1 items-center rounded-[var(--radius-md)] px-3 text-base font-medium transition-colors',
                        active
                          ? 'bg-primary-subtle text-primary'
                          : 'text-ink hover:bg-surface-subtle'
                      )}
                    >
                      {item.label}
                    </Link>
                    {hasChildren && (
                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`${item.label} — ${t('openSubmenu')}`}
                        onClick={() =>
                          setMobileExpanded((prev) => (prev === item.key ? null : item.key))
                        }
                        className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-md)] text-ink-muted hover:bg-surface-subtle hover:text-primary cursor-pointer"
                      >
                        <ChevronDown
                          className={cn(
                            'h-4 w-4 transition-transform duration-150',
                            expanded && 'rotate-180 text-primary'
                          )}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  {hasChildren && expanded && item.children && (
                    <div className="ml-4 flex flex-col border-l border-hairline pl-3 pb-2">
                      {item.children.map((child) => (
                        <Link
                          key={child.href}
                          href={child.href}
                          onClick={() => setMobileOpen(false)}
                          className="flex min-h-[40px] items-center rounded-[var(--radius-md)] px-2.5 text-sm text-ink-secondary hover:bg-surface-subtle hover:text-primary"
                        >
                          {child.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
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

      <HeaderSearchModal open={searchOpen} onOpenChange={setSearchOpen} searchIndex={searchIndex} />
    </header>
  );
}
