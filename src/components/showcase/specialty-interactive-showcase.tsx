'use client';

import { useState } from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  HeartHandshake,
  Microscope,
  Scissors,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  type LucideIcon,
} from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { EditorialReveal } from '@/components/motion/editorial-reveal';
import { resolveSpecialtyPhotoBySlug } from '@/lib/media/specialty-photos';
import { cn } from '@/lib/utils';
import type { SpecialtySummaryDTO } from '@/modules/clinical-cms';

const SPECIALTY_ICONS: Record<string, LucideIcon> = {
  stethoscope: Stethoscope,
  microscope: Microscope,
  'shield-check': ShieldCheck,
  scissors: Scissors,
  sparkles: Sparkles,
  'heart-handshake': HeartHandshake,
};

function resolveSpecialtyPhoto(
  item: SpecialtySummaryDTO,
  index: number,
  resolvedPhotos?: Record<string, string>
): string {
  return resolvedPhotos?.[item.slug] ?? resolveSpecialtyPhotoBySlug(item.slug, index);
}

interface SpecialtyInteractiveShowcaseProps {
  specialties: SpecialtySummaryDTO[];
  resolvedPhotos?: Record<string, string>;
  learnMoreLabel: string;
}

export function SpecialtyInteractiveShowcase({
  specialties,
  resolvedPhotos,
  learnMoreLabel,
}: SpecialtyInteractiveShowcaseProps) {
  const [activeIndex, setActiveIndex] = useState(0);

  if (specialties.length === 0) return null;

  const activeSpecialty = specialties[activeIndex] ?? specialties[0]!;
  const ActiveIcon = SPECIALTY_ICONS[activeSpecialty.iconKey] ?? Stethoscope;

  return (
    <>
      {/* Desktop Cadogan-Style Split Interactive Photographic Showcase */}
      <div
        className="hidden lg:grid lg:grid-cols-12 lg:items-start lg:gap-12"
        data-testid="specialties-interactive-showcase"
      >
        {/* Left: Clean Heading-Only Editorial Serif List */}
        <EditorialReveal direction="fromLeft" className="lg:col-span-6">
          <ol className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {specialties.map((item, index) => {
              const isActive = index === activeIndex;
              const Icon = SPECIALTY_ICONS[item.iconKey] ?? Stethoscope;
              return (
                <li key={item.id}>
                  <Link
                    href={`/specialties/${item.slug}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onFocus={() => setActiveIndex(index)}
                    onClick={() => setActiveIndex(index)}
                    data-testid={`specialty-row-${index}`}
                    data-active={isActive ? 'true' : 'false'}
                    className={cn(
                      'group flex items-center justify-between gap-5 py-5 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary',
                      isActive ? 'text-primary' : 'text-ink hover:text-primary'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-4">
                      <span
                        className={cn(
                          'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors duration-200',
                          isActive
                            ? 'border-accent-warm/70 bg-accent-warm-subtle text-primary'
                            : 'border-[var(--border-subtle)] bg-surface-elevated text-ink-muted group-hover:border-accent-warm-border group-hover:text-primary'
                        )}
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </span>

                      <h3
                        className={cn(
                          'truncate font-serif text-[1.55rem] font-medium leading-[1.2] tracking-[-0.015em] transition-colors xl:text-[1.75rem]',
                          isActive ? 'text-primary' : 'text-ink group-hover:text-primary'
                        )}
                      >
                        {item.title}
                      </h3>
                    </div>

                    <span
                      className={cn(
                        'inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-200',
                        isActive
                          ? 'translate-x-0.5 border-accent-warm bg-accent-warm-subtle text-primary'
                          : 'border-[var(--border-subtle)] bg-surface-elevated text-ink-muted group-hover:border-accent-warm-border group-hover:text-primary'
                      )}
                      aria-hidden="true"
                    >
                      <ArrowRight className="h-4 w-4" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </EditorialReveal>

        {/* Right: Sticky Crossfading Clinical Photo Preview */}
        <EditorialReveal
          direction="fromRight"
          delay={0.08}
          className="lg:sticky lg:top-24 lg:col-span-6"
        >
          <div className="overflow-hidden rounded-2xl border border-accent-warm-border/80 bg-surface-elevated shadow-[0_24px_56px_-26px_rgba(9,34,53,0.22)]">
            <div className="relative aspect-[4/3.4] w-full overflow-hidden bg-cinema">
              {specialties.map((item, index) => {
                const isActive = index === activeIndex;
                const photoSrc = resolveSpecialtyPhoto(item, index, resolvedPhotos);
                return (
                  <div
                    key={item.id}
                    aria-hidden={!isActive}
                    className={cn(
                      'absolute inset-0 transition-opacity duration-500 ease-out',
                      isActive ? 'z-10 opacity-100' : 'pointer-events-none z-0 opacity-0'
                    )}
                  >
                    <Image
                      src={photoSrc}
                      alt={item.title}
                      fill
                      loading="eager"
                      sizes="(max-width: 1280px) 48vw, 580px"
                      className={cn(
                        'object-cover transition-transform duration-700 ease-out',
                        photoSrc.includes('/dr-parviz/') ? 'object-top' : 'object-center',
                        isActive ? 'scale-100' : 'scale-[1.03]'
                      )}
                    />
                  </div>
                );
              })}

              <div className="specialty-photo-scrim absolute inset-0 z-20" aria-hidden="true" />

              {/* Bottom Minimal Title + Action Overlay */}
              <div className="absolute inset-x-0 bottom-0 z-30 flex items-end justify-between gap-4 p-6 text-on-anchor xl:p-7">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-on-anchor/25 bg-cinema/75 text-accent-warm backdrop-blur-md"
                    aria-hidden="true"
                  >
                    <ActiveIcon className="h-4.5 w-4.5" />
                  </span>
                  <h3 className="font-serif text-2xl font-medium leading-tight text-on-anchor">
                    {activeSpecialty.title}
                  </h3>
                </div>
                <Link
                  href={`/specialties/${activeSpecialty.slug}`}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-full border border-accent-warm-border/75 bg-canvas px-4 py-2 text-sm font-medium text-cinema transition-colors hover:bg-accent-warm-subtle"
                >
                  <span>{learnMoreLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </EditorialReveal>
      </div>

      {/* Mobile & Tablet: Heading-Only Photo Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:hidden">
        {specialties.map((item, index) => {
          const Icon = SPECIALTY_ICONS[item.iconKey] ?? Stethoscope;
          const photoSrc = resolveSpecialtyPhoto(item, index, resolvedPhotos);
          return (
            <Link
              key={item.id}
              href={`/specialties/${item.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-hairline bg-surface-elevated transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-warm-border hover:shadow-[0_14px_32px_-16px_rgba(9,34,53,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-backdrop">
                <Image
                  src={photoSrc}
                  alt={item.title}
                  fill
                  loading="eager"
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className={cn(
                    'object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]',
                    photoSrc.includes('/dr-parviz/') ? 'object-top' : 'object-center'
                  )}
                />
                <div className="photo-editorial-scrim absolute inset-0" aria-hidden="true" />
                <span
                  className="absolute bottom-3 left-3.5 inline-flex h-8 w-8 items-center justify-center rounded-full border border-on-anchor/25 bg-cinema/82 text-accent-warm backdrop-blur-sm"
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </span>
              </div>

              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <h3 className="font-serif text-xl font-medium text-ink transition-colors group-hover:text-primary">
                  {item.title}
                </h3>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-primary transition-transform duration-200 group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
