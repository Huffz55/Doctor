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
  megaMenu?: boolean;
  megaDescription?: string;
  children?: NavSubItem[];
}

interface SiteHeaderProps {
  doctorName: string;
  enableBeforeAfter: boolean;
  enableSelfCheckTools: boolean;
  specialties: SpecialtySummaryDTO[];
  searchIndex: GlobalSearchIndexDTO;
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
  const [lastMegaKey, setLastMegaKey] = useState<string>('about');
  const [mobileExpanded, setMobileExpanded] = useState<string | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const headerRef = useRef<HTMLElement | null>(null);
  const openedByHoverRef = useRef<string | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpenDropdown(null);
    setMobileOpen(false);
  }

  const cancelCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  };

  const closeDropdown = () => {
    cancelCloseTimer();
    openedByHoverRef.current = null;
    setOpenDropdown(null);
  };

  const openMenu = (key: string, byHover: boolean) => {
    cancelCloseTimer();
    openedByHoverRef.current = byHover ? key : null;
    setOpenDropdown(key);
    setLastMegaKey(key);
  };

  const scheduleClose = () => {
    cancelCloseTimer();
    closeTimerRef.current = setTimeout(() => {
      openedByHoverRef.current = null;
      setOpenDropdown(null);
      closeTimerRef.current = null;
    }, 90);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
        openedByHoverRef.current = null;
        setOpenDropdown(null);
      }
    };
    const onScroll = () => {
      setScrolled(window.scrollY > 36);
    };
    const onPointerDown = (e: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
          closeTimerRef.current = null;
        }
        openedByHoverRef.current = null;
        setOpenDropdown(null);
      }
    };
    onScroll();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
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
      megaMenu: true,
      megaDescription: t('aboutMenuDesc'),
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
      megaMenu: true,
      megaDescription: t('specialtiesMenuDesc'),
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
      megaMenu: true,
      megaDescription: t('guidesMenuDesc'),
      children: [
        { href: '/guides#articles', label: t('guidesArticles') },
        { href: '/guides#media', label: t('guidesMedia') },
        ...(enableSelfCheckTools ? [{ href: '/tools', label: t('guidesTools') }] : []),
      ],
    },
    { key: 'contact', href: '/contact', label: t('contact') },
  ];

  const activeMegaItem =
    navItems.find((item) => item.megaMenu && item.key === openDropdown) ?? null;
  const displayMegaItem =
    activeMegaItem ??
    navItems.find((item) => item.megaMenu && item.key === lastMegaKey) ??
    navItems[0]!;
  const isMegaOpen = Boolean(activeMegaItem);

  return (
    <>
      <div
        aria-hidden="true"
        onClick={closeDropdown}
        className={cn(
          'fixed inset-x-0 top-16 bottom-0 z-20 hidden bg-black/15 transition-opacity duration-200 motion-reduce:transition-none lg:block',
          isMegaOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
      />

      <header
        ref={headerRef}
        data-header-tone="solid"
        className={cn(
          'sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-canvas)]/95 text-ink backdrop-blur-md transition-shadow duration-300',
          scrolled && 'shadow-[0_6px_24px_-14px_rgba(9,34,53,0.12)]'
        )}
      >
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-[var(--radius-md)] focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-on-primary"
        >
          {t('skipToContent')}
        </a>

        <div className="mx-auto flex h-16 w-full max-w-[1280px] items-center justify-between gap-1.5 px-3.5 sm:gap-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="group flex min-w-0 flex-col rounded-[var(--radius-sm)] py-1 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span className="truncate font-serif text-base font-medium leading-tight tracking-tight text-cinema transition-colors group-hover:text-primary min-[375px]:text-lg sm:text-xl">
              {doctorName}
            </span>
            <span
              data-testid="header-brand-subtitle"
              className="truncate text-[9.5px] font-normal leading-tight tracking-normal text-ink-muted min-[410px]:text-[10.5px] sm:text-[11px] sm:tracking-[0.02em]"
            >
              {t('brandSubtitle')}
            </span>
          </Link>

          <nav aria-label="Main navigation" className="hidden h-full items-stretch gap-7 lg:flex">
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
                    onMouseEnter={closeDropdown}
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
              }

              return (
                <div
                  key={item.key}
                  className="flex h-full items-stretch"
                  onMouseEnter={() => openMenu(item.key, true)}
                  onMouseLeave={scheduleClose}
                >
                  <div
                    className={cn(
                      'inline-flex items-center gap-1 border-b-2 transition-colors',
                      active || isOpen
                        ? 'border-primary text-primary'
                        : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink'
                    )}
                  >
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={closeDropdown}
                      className="inline-flex h-full items-center text-sm font-medium outline-none focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-primary"
                    >
                      {item.label}
                    </Link>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      aria-haspopup="menu"
                      aria-label={`${item.label} — ${t('openSubmenu')}`}
                      onClick={() => {
                        if (openDropdown === item.key && openedByHoverRef.current === item.key) {
                          openedByHoverRef.current = null;
                          return;
                        }
                        if (openDropdown === item.key) {
                          closeDropdown();
                        } else {
                          openMenu(item.key, false);
                        }
                      }}
                      className="inline-flex h-7 w-6 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] text-ink-muted transition-colors hover:text-primary"
                    >
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none',
                          isOpen && 'rotate-180 text-primary'
                        )}
                        aria-hidden="true"
                      />
                    </button>
                  </div>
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
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-hairline bg-canvas px-3 text-xs font-medium text-ink-secondary transition-colors hover:border-primary/40 hover:bg-surface-subtle hover:text-primary"
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">{tSearch('buttonLabel')}</span>
            </button>
            <LocaleSwitcher />
            <Button asChild size="sm" variant="primary">
              <Link href="/book">{t('book')}</Link>
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={tSearch('buttonLabel')}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-hairline bg-canvas text-ink transition-colors hover:bg-surface-subtle"
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <LocaleSwitcher />
            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileOpen ? t('closeMenu') : t('openMenu')}
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-md)] border border-hairline bg-canvas text-ink transition-colors hover:bg-surface-subtle"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Unified Full-Width Architectural Mega-Menu Drawer */}
        <div
          role="menu"
          aria-label={displayMegaItem.label}
          aria-hidden={!isMegaOpen}
          inert={!isMegaOpen}
          data-lenis-prevent
          data-testid={`mega-menu-${displayMegaItem.key}`}
          data-state={isMegaOpen ? 'open' : 'closed'}
          onMouseEnter={cancelCloseTimer}
          onMouseLeave={scheduleClose}
          className={cn(
            'absolute inset-x-0 top-full z-40 hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-hairline bg-surface-elevated shadow-[0_24px_48px_-24px_rgba(9,34,53,0.16)] transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none lg:block',
            isMegaOpen
              ? 'opacity-100 translate-y-0 pointer-events-auto'
              : 'opacity-0 -translate-y-2 pointer-events-none'
          )}
        >
          <div className="mx-auto grid w-full max-w-[1280px] grid-cols-[minmax(220px,28%)_1fr] items-start gap-10 px-6 py-8 lg:px-8">
            <div className="border-r border-hairline pr-8">
              <p className="font-serif text-xl font-medium tracking-tight text-cinema">
                {displayMegaItem.label}
              </p>
              {displayMegaItem.megaDescription && (
                <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
                  {displayMegaItem.megaDescription}
                </p>
              )}
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 xl:grid-cols-3">
              {displayMegaItem.children?.map((child) => (
                <Link
                  key={child.href}
                  href={child.href}
                  role="menuitem"
                  tabIndex={isMegaOpen ? undefined : -1}
                  onClick={closeDropdown}
                  className="group flex min-h-[44px] items-center justify-between gap-3 rounded-[var(--radius-lg)] px-3.5 py-2.5 transition-colors duration-150 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                >
                  <span className="text-[15px] font-medium text-ink transition-colors group-hover:text-primary">
                    {child.label}
                  </span>
                  <ChevronRight
                    className="h-4 w-4 shrink-0 text-ink-muted/60 transition-transform duration-150 group-hover:translate-x-[2px] group-hover:text-primary"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </div>
          </div>
        </div>

        {mobileOpen && (
          <div
            id="mobile-nav-drawer"
            data-lenis-prevent
            className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-hairline bg-canvas px-4 pb-6 pt-3 lg:hidden"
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

        <HeaderSearchModal
          open={searchOpen}
          onOpenChange={setSearchOpen}
          searchIndex={searchIndex}
        />
      </header>
    </>
  );
}
