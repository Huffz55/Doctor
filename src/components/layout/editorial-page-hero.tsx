import type { ReactNode } from 'react';
import Image from 'next/image';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { ScrollRevealEditorial } from '@/components/motion/scroll-reveal-media';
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
  imageSrc?: string;
  imageAlt?: string;
  imageAspect?: 'landscape' | 'wide';
  variant?: 'editorial' | 'compact';
  rightSlot?: ReactNode;
  actionsSlot?: ReactNode;
  bottomStrip?: ReactNode;
  contentClassName?: string;
  cinematicReveal?: boolean;
}

export function EditorialPageHero({
  title,
  subtitle,
  eyebrow,
  lead,
  breadcrumbs,
  imageSrc,
  imageAlt = '',
  imageAspect = 'landscape',
  variant = 'editorial',
  rightSlot,
  actionsSlot,
  bottomStrip,
  contentClassName,
  cinematicReveal = false,
}: EditorialPageHeroProps) {
  const isCompact = variant === 'compact';
  const hasRightMedia = !isCompact && Boolean(rightSlot || imageSrc);

  return (
    <section
      data-surface-tone="canvas"
      className="relative w-full border-b border-[var(--border-subtle)] bg-canvas text-ink"
    >
      <div
        className={cn(
          'mx-auto w-full px-4 sm:px-6 lg:px-8',
          contentClassName ?? 'max-w-[1280px]',
          isCompact
            ? 'pt-5 pb-5 sm:pt-6 sm:pb-6 lg:pt-7 lg:pb-7'
            : bottomStrip
              ? 'pt-6 pb-6 sm:pt-8 sm:pb-7 lg:pt-8 lg:pb-8'
              : imageAspect === 'wide'
                ? 'pt-6 pb-6 sm:pt-7 sm:pb-7 lg:pt-8 lg:pb-8'
                : 'pt-7 pb-7 sm:pt-8 sm:pb-9 lg:pt-9 lg:pb-11'
        )}
      >
        {breadcrumbs && breadcrumbs.length > 0 && (
          <EditorialReveal direction="fromLeft" immediate duration={0.4} distance={12}>
            <nav
              aria-label="Breadcrumb"
              className="mb-3 flex flex-wrap items-center gap-1.5 text-xs font-medium text-ink-muted sm:text-[13px]"
            >
              {breadcrumbs.map((crumb, index) => {
                const isLast = index === breadcrumbs.length - 1;
                return (
                  <span
                    key={`${crumb.label}-${index}`}
                    className="inline-flex items-center gap-1.5"
                  >
                    {index > 0 && (
                      <span aria-hidden="true" className="text-border-strong">
                        /
                      </span>
                    )}
                    {crumb.href && !isLast ? (
                      <Link
                        href={crumb.href}
                        className="inline-flex min-h-[32px] items-center text-ink-secondary transition-colors hover:text-primary"
                      >
                        {crumb.label}
                      </Link>
                    ) : (
                      <span
                        className="inline-flex min-h-[32px] items-center text-ink"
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
            hasRightMedia
              ? 'grid grid-cols-1 items-center gap-6 lg:grid-cols-12 lg:gap-10'
              : 'max-w-3xl'
          )}
        >
          {cinematicReveal ? (
            <ScrollRevealEditorial
              className={cn(
                isCompact ? 'space-y-2' : 'space-y-4',
                hasRightMedia && 'lg:col-span-7'
              )}
            >
              <div className={cn(isCompact ? 'space-y-1.5' : 'space-y-2.5')}>
                {eyebrow && (
                  <div className="flex items-center gap-2.5 text-xs font-semibold tracking-[0.09em] text-accent-warm-ink uppercase">
                    <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
                    <span>{eyebrow}</span>
                  </div>
                )}

                <h1
                  className={cn(
                    'font-serif font-medium tracking-[-0.02em] text-cinema',
                    isCompact
                      ? 'text-2xl leading-[1.15] sm:text-3xl lg:text-[2.15rem]'
                      : 'text-3xl leading-[1.12] sm:text-4xl lg:text-[2.65rem]'
                  )}
                >
                  {title}
                </h1>

                {lead && <p className="text-sm font-medium text-primary sm:text-base">{lead}</p>}

                {subtitle && (
                  <p
                    className={cn(
                      'max-w-[62ch] leading-relaxed text-ink-secondary',
                      isCompact ? 'text-sm sm:text-[15px]' : 'text-[15px] sm:text-base'
                    )}
                  >
                    {subtitle}
                  </p>
                )}
              </div>

              {actionsSlot}
            </ScrollRevealEditorial>
          ) : (
            <EditorialReveal
              direction="fromLeft"
              immediate
              duration={0.55}
              distance={16}
              className={cn(
                isCompact ? 'space-y-2' : 'space-y-4',
                hasRightMedia && 'lg:col-span-7'
              )}
            >
              <div className={cn(isCompact ? 'space-y-1.5' : 'space-y-2.5')}>
                {eyebrow && (
                  <div className="flex items-center gap-2.5 text-xs font-semibold tracking-[0.09em] text-accent-warm-ink uppercase">
                    <span className="h-px w-7 bg-accent-warm" aria-hidden="true" />
                    <span>{eyebrow}</span>
                  </div>
                )}

                <h1
                  className={cn(
                    'font-serif font-medium tracking-[-0.02em] text-cinema',
                    isCompact
                      ? 'text-2xl leading-[1.15] sm:text-3xl lg:text-[2.15rem]'
                      : 'text-3xl leading-[1.12] sm:text-4xl lg:text-[2.65rem]'
                  )}
                >
                  {title}
                </h1>

                {lead && <p className="text-sm font-medium text-primary sm:text-base">{lead}</p>}

                {subtitle && (
                  <p
                    className={cn(
                      'max-w-[62ch] leading-relaxed text-ink-secondary',
                      isCompact ? 'text-sm sm:text-[15px]' : 'text-[15px] sm:text-base'
                    )}
                  >
                    {subtitle}
                  </p>
                )}
              </div>

              {actionsSlot}
            </EditorialReveal>
          )}

          {hasRightMedia &&
            (cinematicReveal ? (
              <div className="lg:col-span-5">{rightSlot}</div>
            ) : (
              <EditorialReveal
                direction="fromRight"
                immediate
                delay={0.06}
                duration={0.6}
                distance={18}
                className="lg:col-span-5"
              >
                {rightSlot ?? (
                  <div
                    className={cn(
                      'relative w-full overflow-hidden rounded-sm border border-[var(--border-subtle)] bg-surface-subtle shadow-[0_14px_34px_-22px_rgba(9,34,53,0.28)]',
                      imageAspect === 'wide'
                        ? 'aspect-[16/9] max-h-[190px] sm:max-h-[210px] lg:max-h-[195px]'
                        : 'aspect-[16/10] max-h-[250px] lg:max-h-[265px]'
                    )}
                  >
                    <Image
                      src={imageSrc!}
                      alt={imageAlt}
                      fill
                      priority
                      sizes="(max-width: 1024px) 100vw, 42vw"
                      className="object-cover object-center transition-transform duration-700 ease-out hover:scale-[1.02]"
                    />
                  </div>
                )}
              </EditorialReveal>
            ))}
        </div>
      </div>

      {bottomStrip && (
        <div className="w-full border-t border-[var(--border-subtle)] bg-surface-subtle/55">
          <div className="mx-auto w-full max-w-[1280px] px-4 py-3 sm:px-6 lg:px-8 lg:py-3.5">
            {bottomStrip}
          </div>
        </div>
      )}
    </section>
  );
}
