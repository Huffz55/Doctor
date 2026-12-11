import type { ReactNode } from 'react';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { cn } from '@/lib/utils';

export interface EditorialBreadcrumb {
  label: string;
  href?: string;
}

interface EditorialPageHeroProps {
  title: string;
  subtitle?: string;
  eyebrow?: string;
  lead?: string;
  breadcrumbs?: EditorialBreadcrumb[];
  backgroundImageSrc?: string;
  backgroundImageAlt?: string;
  variant?: 'default' | 'compact';
  rightSlot?: ReactNode;
  actionsSlot?: ReactNode;
  bottomStrip?: ReactNode;
  contentClassName?: string;
}

export function EditorialPageHero({
  title,
  subtitle,
  eyebrow,
  lead,
  breadcrumbs,
  backgroundImageSrc,
  backgroundImageAlt = '',
  variant = 'default',
  rightSlot,
  actionsSlot,
  bottomStrip,
  contentClassName,
}: EditorialPageHeroProps) {
  const isCompact = variant === 'compact';
  const hasRightSlot = Boolean(rightSlot);

  return (
    <section
      data-surface-tone="petrol"
      className={cn(
        'relative isolate w-full overflow-hidden text-on-anchor',
        backgroundImageSrc ? 'bg-cinema' : 'cinema-petrol-band'
      )}
    >
      {/* Foreground Editorial Content (z-10) */}
      <div
        className={cn(
          'relative z-10 mx-auto w-full px-4 sm:px-6 lg:px-8',
          contentClassName ?? 'max-w-[1280px]',
          isCompact
            ? 'pt-24 pb-8 sm:pt-28 sm:pb-10 lg:pt-30 lg:pb-10'
            : bottomStrip
              ? 'pt-24 pb-10 sm:pt-28 sm:pb-12 lg:pt-34 lg:pb-14'
              : 'pt-24 pb-12 sm:pt-28 sm:pb-14 lg:pt-36 lg:pb-16'
        )}
      >
        {breadcrumbs && breadcrumbs.length > 0 && (
          <EditorialReveal direction="fromLeft" immediate duration={0.45} distance={14}>
            <nav
              aria-label="Breadcrumb"
              className="mb-5 flex flex-wrap items-center gap-2 text-xs font-medium text-on-anchor-muted sm:text-sm"
            >
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <span key={`${crumb.label}-${index}`} className="inline-flex items-center gap-2">
                    {index > 0 && (
                      <span aria-hidden="true" className="text-on-anchor/40">
                        /
                      </span>
                    )}
                    {crumb.href && !isLast ? (
                      <Link
                        href={crumb.href}
                        className="inline-flex min-h-[36px] items-center text-on-anchor/82 transition-colors hover:text-accent-warm-border"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        className="inline-flex min-h-[36px] items-center text-on-anchor"
                        aria-current={isLast ? 'page' : undefined}
                      >
                        {crumb.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </nav>
          </EditorialReveal>
        )}

        <div
          className={cn(
            hasRightSlot
              ? 'grid grid-cols-1 items-center gap-10 lg:grid-cols-12 lg:gap-12'
              : 'max-w-3xl'
          )}
        >
          <EditorialReveal
            direction="fromLeft"
            immediate
            duration={0.65}
            distance={20}
            className={cn(isCompact ? 'space-y-3' : 'space-y-5', hasRightSlot && 'lg:col-span-7')}
          >
            <div className={cn(isCompact ? 'space-y-2.5' : 'space-y-3.5')}>
              {eyebrow && (
                <div className="flex items-center gap-3 text-xs font-medium tracking-[0.09em] text-accent-warm-border uppercase">
                  <span className="h-px w-8 bg-accent-warm" aria-hidden="true" />
                  <span>{eyebrow}</span>
                </div>
              )}

              <h1
                className={cn(
                  'font-serif font-medium tracking-[-0.022em] text-on-anchor',
                  isCompact
                    ? 'text-[clamp(1.75rem,2.8vw,2.5rem)] leading-[1.12]'
                    : 'text-[clamp(2rem,3.4vw,3.15rem)] leading-[1.08]'
                )}
              >
                {title}
              </h1>

              {lead && (
                <p className="text-base font-medium text-accent-warm-border sm:text-lg">{lead}</p>
              )}

              {subtitle && (
                <p
                  className={cn(
                    'max-w-[60ch] leading-relaxed text-on-anchor/88',
                    isCompact ? 'text-sm sm:text-[15px]' : 'text-base sm:text-[17px]'
                  )}
                >
                  {subtitle}
                </p>
              )}
            </div>

            {actionsSlot}
          </EditorialReveal>

          {hasRightSlot && (
            <EditorialReveal
              direction="fromRight"
              immediate
              delay={0.08}
              duration={0.7}
              distance={22}
              className="lg:col-span-5"
            >
              {rightSlot}
            </EditorialReveal>
          )}
        </div>
      </div>

      {/* Optional Dark-Glass Hairline Footer Strip (z-10) */}
      {bottomStrip && (
        <div className="relative z-10 w-full border-t border-on-anchor/15 bg-cinema/72 backdrop-blur-md">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-3.5 sm:px-6 lg:px-8 lg:py-4">
            {bottomStrip}
          </div>
        </div>
      )}

      {/* Optional Full-Bleed Local Clinical Photograph + Directional Petrol Scrim (z-0) */}
      {backgroundImageSrc && (
        <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden">
          <Image
            src={backgroundImageSrc}
            alt={backgroundImageAlt}
            fill
            priority
            sizes="100vw"
            className="object-cover object-center opacity-55"
          />
          <div className="hero-cinema-scrim absolute inset-0" aria-hidden="true" />
          <div className="page-hero-top-veil absolute inset-0" aria-hidden="true" />
        </div>
      )}
    </section>
  );
}
