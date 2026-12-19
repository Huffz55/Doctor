'use client';

import { type FocusEvent, useEffect, useRef, useState } from 'react';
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
  const [pastHero, setPastHero] = useState(false);
  const [solidMode, setSolidMode] = useState(() => pathname !== '/' && pathname !== '');
  const [hiddenByScroll, setHiddenByScroll] = useState(false);
  const [hasKeyboardFocus, setHasKeyboardFocus] = useState(false);
  const [prevPathname, setPrevPathname] = useState(pathname);
  const headerRef = useRef<HTMLElement | null>(null);
  const openedByHoverRef = useRef<string | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollYRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const accumulatedDeltaRef = useRef(0);
  const scrollDirRef = useRef<'up' | 'down' | null>(null);
  const heroThresholdRef = useRef(0);
  const scrolledRef = useRef(false);
  const pastHeroRef = useRef(false);
  const solidModeRef = useRef(pathname !== '/' && pathname !== '');
  const hiddenByScrollRef = useRef(false);
  const scrollRafIdRef = useRef<number | null>(null);
  const resizeRafIdRef = useRef<number | null>(null);

  const isHomeRoute = pathname === '/' || pathname === '';

  if (pathname !== prevPathname) {
    setPrevPathname(pathname);
    setOpenDropdown(null);
    setMobileOpen(false);
    setHiddenByScroll(false);
    setHasKeyboardFocus(false);
    setPastHero(false);
    setSolidMode(!isHomeRoute);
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
    }, 220);
  };

  useEffect(() => {
    const computeHeroThreshold = () => {
      if (!isHomeRoute) return 0;
      const heroEl = document.querySelector<HTMLElement>('[data-testid="hero-section"]');
      const heroHeight = heroEl ? heroEl.offsetHeight : window.innerHeight;
      return Math.max(Math.round(heroHeight * 0.78), 320);
    };

    const setScrolledIfChanged = (next: boolean) => {
      if (scrolledRef.current !== next) {
        scrolledRef.current = next;
        setScrolled(next);
      }
    };

    const setPastHeroIfChanged = (next: boolean) => {
      if (pastHeroRef.current !== next) {
        pastHeroRef.current = next;
        setPastHero(next);
      }
    };

    const setSolidModeIfChanged = (next: boolean) => {
      if (solidModeRef.current !== next) {
        solidModeRef.current = next;
        setSolidMode(next);
      }
    };

    const setHiddenByScrollIfChanged = (next: boolean) => {
      if (hiddenByScrollRef.current !== next) {
        hiddenByScrollRef.current = next;
        setHiddenByScroll(next);
      }
    };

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

    const syncInitialScroll = () => {
      heroThresholdRef.current = computeHeroThreshold();
      const currentY = Math.max(window.scrollY, 0);
      scrollYRef.current = currentY;
      const isScrolled = currentY > 36;
      const isPast = !isHomeRoute || currentY >= heroThresholdRef.current;
      scrolledRef.current = isScrolled;
      pastHeroRef.current = isPast;
      solidModeRef.current = isPast;
      hiddenByScrollRef.current = false;
      setScrolled(isScrolled);
      setPastHero(isPast);
      setSolidMode(isPast);
      setHiddenByScroll(false);
      lastScrollYRef.current = currentY;
      accumulatedDeltaRef.current = 0;
      scrollDirRef.current = null;
    };

    const processScrollFrame = () => {
      scrollRafIdRef.current = null;
      const currentY = Math.max(window.scrollY, 0);
      scrollYRef.current = currentY;
      const heroThreshold = heroThresholdRef.current;
      const isPast = !isHomeRoute || currentY >= heroThreshold;

      setScrolledIfChanged(currentY > 36);
      setPastHeroIfChanged(isPast);

      if (currentY <= 20) {
        setHiddenByScrollIfChanged(false);
        setSolidModeIfChanged(!isHomeRoute);
        lastScrollYRef.current = currentY;
        accumulatedDeltaRef.current = 0;
        scrollDirRef.current = null;
        return;
      }

      // If scrolling back up into Hero while header is visible, smoothly restore transparent mode
      if (isHomeRoute && !isPast && !hiddenByScrollRef.current) {
        setSolidModeIfChanged(false);
      }

      const delta = currentY - lastScrollYRef.current;
      lastScrollYRef.current = currentY;
      if (Math.abs(delta) < 0.5) return;

      const dir: 'up' | 'down' = delta > 0 ? 'down' : 'up';
      if (dir !== scrollDirRef.current) {
        scrollDirRef.current = dir;
        accumulatedDeltaRef.current = Math.abs(delta);
      } else {
        accumulatedDeltaRef.current += Math.abs(delta);
      }

      if (dir === 'down') {
        const downThreshold = isHomeRoute && !isPast ? 36 : 32;
        if (currentY > 40 && accumulatedDeltaRef.current >= downThreshold) {
          setHiddenByScrollIfChanged(true);
          accumulatedDeltaRef.current = 0;
        }
      } else if (accumulatedDeltaRef.current >= 40) {
        setHiddenByScrollIfChanged(false);
        setSolidModeIfChanged(isPast);
        accumulatedDeltaRef.current = 0;
      }
    };

    const onScroll = () => {
      if (scrollRafIdRef.current !== null) return;
      scrollRafIdRef.current = window.requestAnimationFrame(processScrollFrame);
    };

    const processResizeFrame = () => {
      resizeRafIdRef.current = null;
      heroThresholdRef.current = computeHeroThreshold();
      const currentY = Math.max(window.scrollY, 0);
      scrollYRef.current = currentY;
      const isPast = !isHomeRoute || currentY >= heroThresholdRef.current;
      setPastHeroIfChanged(isPast);
      if (!hiddenByScrollRef.current) {
        setSolidModeIfChanged(isPast);
      }
    };

    const onResize = () => {
      if (resizeRafIdRef.current !== null) return;
      resizeRafIdRef.current = window.requestAnimationFrame(processResizeFrame);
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

    syncInitialScroll();
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      if (scrollRafIdRef.current !== null) {
        window.cancelAnimationFrame(scrollRafIdRef.current);
        scrollRafIdRef.current = null;
      }
      if (resizeRafIdRef.current !== null) {
        window.cancelAnimationFrame(resizeRafIdRef.current);
        resizeRafIdRef.current = null;
      }
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [isHomeRoute, pathname]);

  const navItems: NavItemConfig[] = [
    {
      key: 'about',
      href: '/about',
      label: t('about'),
      megaMenu: true,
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
      children: [
        { href: '/guides#articles', label: t('guidesArticles') },
        { href: '/guides#media', label: t('guidesMedia') },
        ...(enableSelfCheckTools ? [{ href: '/tools', label: t('guidesTools') }] : []),
      ],
    },
    { key: 'contact', href: '/contact', label: t('contact') },
  ];

  const megaItems = navItems.filter(
    (item) => item.megaMenu && item.children && item.children.length > 0
  );
  const activeMegaItem = megaItems.find((item) => item.key === openDropdown) ?? null;
  const displayMegaItem =
    activeMegaItem ?? megaItems.find((item) => item.key === lastMegaKey) ?? megaItems[0]!;
  const isMegaOpen = Boolean(activeMegaItem);
  const isOverlayOpen = isMegaOpen || mobileOpen || searchOpen;
  const isOverHero = isHomeRoute && !solidMode && !isOverlayOpen && !(hasKeyboardFocus && pastHero);
  const isHeaderHidden = hiddenByScroll && !isOverlayOpen && !hasKeyboardFocus;

  const handleHeaderFocusCapture = (e: FocusEvent<HTMLElement>) => {
    let isKeyboard = false;
    try {
      isKeyboard = e.target instanceof Element && e.target.matches(':focus-visible');
    } catch {
      isKeyboard = true;
    }
    if (isKeyboard) {
      setHasKeyboardFocus(true);
      hiddenByScrollRef.current = false;
      setHiddenByScroll(false);
    }
  };

  const handleHeaderBlurCapture = (e: FocusEvent<HTMLElement>) => {
    if (!headerRef.current?.contains(e.relatedTarget as Node | null)) {
      setHasKeyboardFocus(false);
    }
  };

  return (
    <>
      <div
        aria-hidden="true"
        data-state={isMegaOpen ? 'open' : 'closed'}
        onClick={closeDropdown}
        className="site-mega-backdrop fixed inset-x-0 top-16 bottom-0 z-20 hidden bg-black/15 motion-reduce:transition-none lg:block"
      />

      <header
        ref={headerRef}
        data-header-tone={isOverHero ? 'transparent' : 'solid'}
        data-header-hidden={isHeaderHidden ? 'true' : 'false'}
        data-header-scrolled={scrolled ? 'true' : 'false'}
        onFocusCapture={handleHeaderFocusCapture}
        onBlurCapture={handleHeaderBlurCapture}
        className="site-header-shell"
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
            className={cn(
              'group flex min-w-0 flex-col rounded-[var(--radius-sm)] py-1 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2',
              isOverHero ? 'focus-visible:outline-on-anchor' : 'focus-visible:outline-primary'
            )}
          >
            <span
              className={cn(
                'truncate font-serif text-base font-medium leading-tight tracking-tight transition-colors duration-300 min-[375px]:text-lg sm:text-xl',
                isOverHero
                  ? 'text-on-anchor group-hover:text-accent-warm-border'
                  : 'text-cinema group-hover:text-primary'
              )}
            >
              {doctorName}
            </span>
            <span
              data-testid="header-brand-subtitle"
              className={cn(
                'truncate text-[9.5px] font-normal leading-tight tracking-normal transition-colors duration-300 min-[410px]:text-[10.5px] sm:text-[11px] sm:tracking-[0.02em]',
                isOverHero ? 'text-on-anchor/80' : 'text-ink-muted'
              )}
            >
              {t('brandSubtitle')}
            </span>
          </Link>

          <nav aria-label="Main navigation" className="hidden h-full items-stretch lg:flex">
            {navItems.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const hasChildren = Boolean(item.children && item.children.length > 0);
              const isOpen = openDropdown === item.key;

              if (!hasChildren) {
                return (
                  <div
                    key={item.key}
                    className="flex h-full items-stretch px-3.5"
                    onMouseEnter={scheduleClose}
                  >
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={closeDropdown}
                      className={cn(
                        'inline-flex items-center whitespace-nowrap border-b-2 text-sm font-medium tracking-normal outline-none transition-colors duration-300 focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-[-6px]',
                        isOverHero
                          ? 'border-transparent text-on-anchor/90 hover:border-on-anchor/65 hover:text-on-anchor focus-visible:outline-on-anchor'
                          : active
                            ? 'border-primary text-primary focus-visible:outline-primary'
                            : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink focus-visible:outline-primary'
                      )}
                    >
                      {item.label}
                    </Link>
                  </div>
                );
              }

              return (
                <div
                  key={item.key}
                  className="flex h-full items-stretch px-3.5"
                  onMouseEnter={() => openMenu(item.key, true)}
                  onMouseLeave={scheduleClose}
                >
                  <div
                    className={cn(
                      'inline-flex items-center gap-1 border-b-2 transition-colors duration-300',
                      isOverHero
                        ? isOpen
                          ? 'border-on-anchor text-on-anchor'
                          : 'border-transparent text-on-anchor/90 hover:border-on-anchor/65 hover:text-on-anchor'
                        : active || isOpen
                          ? 'border-primary text-primary'
                          : 'border-transparent text-ink-secondary hover:border-border-strong hover:text-ink'
                    )}
                  >
                    <Link
                      href={item.href}
                      aria-current={active ? 'page' : undefined}
                      onClick={closeDropdown}
                      className={cn(
                        'inline-flex h-full items-center whitespace-nowrap text-sm font-medium tracking-normal outline-none focus-visible:outline-2 focus-visible:outline-offset-[-6px]',
                        isOverHero
                          ? 'focus-visible:outline-on-anchor'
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
                      className={cn(
                        'inline-flex h-7 w-6 cursor-pointer items-center justify-center rounded-[var(--radius-sm)] transition-colors duration-300',
                        isOverHero
                          ? 'text-on-anchor/75 hover:text-on-anchor focus-visible:outline-on-anchor'
                          : 'text-ink-muted hover:text-primary'
                      )}
                    >
                      <ChevronDown
                        className={cn(
                          'h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
                          isOpen &&
                            (isOverHero ? 'rotate-180 text-on-anchor' : 'rotate-180 text-primary')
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
              className={cn(
                'inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border px-3 text-xs font-medium transition-colors duration-300',
                isOverHero
                  ? 'border-on-anchor/25 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:border-accent-warm/65 hover:bg-on-anchor/18 focus-visible:outline-on-anchor'
                  : 'border-hairline bg-canvas text-ink-secondary hover:border-primary/40 hover:bg-surface-subtle hover:text-primary'
              )}
            >
              <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">{tSearch('buttonLabel')}</span>
            </button>
            <LocaleSwitcher inverse={isOverHero} />
            <Button
              asChild
              size="sm"
              variant={isOverHero ? 'inverse' : 'primary'}
              className={cn(
                'border transition-colors duration-300',
                isOverHero
                  ? 'border-accent-warm-border/75 bg-canvas text-cinema hover:border-accent-warm hover:bg-accent-warm-subtle'
                  : 'border-transparent'
              )}
            >
              <Link href="/book">{t('book')}</Link>
            </Button>
          </div>

          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:hidden">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={tSearch('buttonLabel')}
              className={cn(
                'inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-md)] border transition-colors duration-300',
                isOverHero
                  ? 'border-on-anchor/25 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:border-accent-warm/65 hover:bg-on-anchor/18 focus-visible:outline-on-anchor'
                  : 'border-hairline bg-canvas text-ink hover:bg-surface-subtle'
              )}
            >
              <Search className="h-4 w-4" aria-hidden="true" />
            </button>
            <LocaleSwitcher inverse={isOverHero} />
            <button
              type="button"
              aria-expanded={mobileOpen}
              aria-controls="mobile-nav-drawer"
              aria-label={mobileOpen ? t('closeMenu') : t('openMenu')}
              onClick={() => setMobileOpen((prev) => !prev)}
              className={cn(
                'inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-md)] border transition-colors duration-300',
                isOverHero
                  ? 'border-on-anchor/25 bg-on-anchor/10 text-on-anchor backdrop-blur-md hover:border-accent-warm/65 hover:bg-on-anchor/18 focus-visible:outline-on-anchor'
                  : 'border-hairline bg-canvas text-ink hover:bg-surface-subtle'
              )}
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
          className="site-mega-drawer absolute inset-x-0 top-full z-40 hidden max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-hairline bg-surface-elevated shadow-[0_24px_48px_-24px_rgba(9,34,53,0.16)] motion-reduce:transition-none lg:block"
        >
          <div className="mx-auto grid w-full max-w-[1280px] px-6 py-5 lg:px-8">
            {megaItems.map((megaItem) => {
              const isPanelVisible = isMegaOpen
                ? openDropdown === megaItem.key
                : lastMegaKey === megaItem.key;
              const isPanelInteractive = isMegaOpen && openDropdown === megaItem.key;
              const isFourColGrid = (megaItem.children?.length ?? 0) > 3;

              return (
                <div
                  key={megaItem.key}
                  data-testid={`mega-menu-panel-${megaItem.key}`}
                  data-visible={isPanelVisible ? 'true' : 'false'}
                  aria-hidden={!isPanelInteractive}
                  inert={!isPanelInteractive}
                  className="site-mega-panel col-start-1 row-start-1 grid items-center gap-8 lg:grid-cols-[240px_minmax(0,1fr)] motion-reduce:transition-none"
                >
                  <div className="border-r border-hairline pr-6">
                    <p className="font-serif text-[18px] font-medium leading-snug tracking-tight text-cinema">
                      {megaItem.label}
                    </p>
                  </div>
                  <div
                    className={cn(
                      'grid items-center gap-x-4 gap-y-1.5',
                      isFourColGrid ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
                    )}
                  >
                    {megaItem.children?.map((child) => (
                      <Link
                        key={child.href}
                        href={child.href}
                        role="menuitem"
                        tabIndex={isPanelInteractive ? undefined : -1}
                        onClick={closeDropdown}
                        className="group flex min-w-0 items-center justify-between gap-2 rounded-[var(--radius-lg)] px-3 py-2 text-[14px] leading-snug transition-colors duration-150 hover:bg-surface-subtle focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
                      >
                        <span className="font-medium text-ink transition-colors group-hover:text-primary">
                          {child.label}
                        </span>
                        <ChevronRight
                          className="h-3.5 w-3.5 shrink-0 text-ink-muted/60 transition-transform duration-150 group-hover:translate-x-[2px] group-hover:text-primary"
                          aria-hidden="true"
                        />
                      </Link>
                    ))}
                  </div>
                </div>
              );
            })}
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
      </header>

      <HeaderSearchModal open={searchOpen} onOpenChange={setSearchOpen} searchIndex={searchIndex} />
    </>
  );
}
