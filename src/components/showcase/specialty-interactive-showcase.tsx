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

const SPECIALTY_PHOTOS_BY_SLUG: Record<string, string> = {
  dermatologiya: '/images/showcase/dermoscopy-consultation.jpg',
  trixologiya: '/images/showcase/trichology-hair.jpg',
  venerologiya: '/media/pilot/guide-psoriasis.jpg',
  dermatocerrahiyye: '/images/showcase/dermatology-macro.jpg',
  'lazer-dermatologiyasi': '/media/pilot/device-laser-co2.jpg',
  kosmetologiya: '/images/showcase/acne-skincare.jpg',
};

const FALLBACK_PHOTOS = [
  '/images/showcase/dermoscopy-consultation.jpg',
  '/images/showcase/trichology-hair.jpg',
  '/media/pilot/guide-psoriasis.jpg',
  '/images/showcase/dermatology-macro.jpg',
  '/media/pilot/device-laser-co2.jpg',
  '/images/showcase/acne-skincare.jpg',
];

function resolveSpecialtyPhoto(item: SpecialtySummaryDTO, index: number): string {
  const bySlug = SPECIALTY_PHOTOS_BY_SLUG[item.slug];
  if (bySlug) return bySlug;
  return FALLBACK_PHOTOS[index % FALLBACK_PHOTOS.length]!;
}

interface SpecialtyInteractiveShowcaseProps {
  specialties: SpecialtySummaryDTO[];
  learnMoreLabel: string;
}

export function SpecialtyInteractiveShowcase({
  specialties,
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
        {/* Left: Large Interactive Editorial Serif List (01–06) */}
        <EditorialReveal direction="fromLeft" className="lg:col-span-6">
          <ol className="divide-y divide-[var(--border-subtle)] border-y border-[var(--border-subtle)]">
            {specialties.map((item, index) => {
              const isActive = index === activeIndex;
              const num = String(index + 1).padStart(2, '0');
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
                      'group flex items-start justify-between gap-5 py-6 transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-primary',
                      isActive ? 'text-primary' : 'text-ink hover:text-primary'
                    )}
                  >
                    <div className="flex min-w-0 items-baseline gap-5">
                      <span
                        className={cn(
                          'shrink-0 font-mono text-xs font-medium tracking-wider tabular-nums transition-colors',
                          isActive
                            ? 'text-accent-warm-ink'
                            : 'text-ink-muted group-hover:text-accent-warm-ink'
                        )}
                      >
                        {num}
                      </span>

                      <div className="min-w-0 space-y-1.5">
                        <h3
                          className={cn(
                            'font-serif text-[1.6rem] font-medium leading-[1.2] tracking-[-0.015em] transition-colors xl:text-[1.8rem]',
                            isActive ? 'text-primary' : 'text-ink group-hover:text-primary'
                          )}
                        >
                          {item.title}
                        </h3>
                        <p
                          className={cn(
                            'line-clamp-2 text-sm leading-relaxed transition-colors',
                            isActive ? 'text-ink-secondary' : 'text-ink-muted'
                          )}
                        >
                          {item.shortSummary}
                        </p>
                      </div>
                    </div>

                    <span
                      className={cn(
                        'mt-1.5 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-all duration-200',
                        isActive
                          ? 'border-accent-warm bg-accent-warm-subtle text-primary translate-x-0.5'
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

        {/* Right: Sticky High-Res Crossfading Clinical Photo Preview + Summary Card */}
        <EditorialReveal
          direction="fromRight"
          delay={0.08}
          className="lg:sticky lg:top-24 lg:col-span-6"
        >
          <div className="overflow-hidden rounded-2xl border border-accent-warm-border/80 bg-surface-elevated shadow-[0_24px_56px_-26px_rgba(9,34,53,0.22)]">
            <div className="relative aspect-[4/3.6] w-full overflow-hidden bg-cinema">
              {specialties.map((item, index) => {
                const isActive = index === activeIndex;
                return (
                  <div
                    key={item.id}
                    aria-hidden={!isActive}
                    className={cn(
                      'absolute inset-0 transition-opacity duration-500 ease-out',
                      isActive ? 'z-10 opacity-100' : 'z-0 opacity-0 pointer-events-none'
                    )}
                  >
                    <Image
                      src={resolveSpecialtyPhoto(item, index)}
                      alt={item.title}
                      fill
                      sizes="(max-width: 1280px) 48vw, 580px"
                      className={cn(
                        'object-cover transition-transform duration-700 ease-out',
                        isActive ? 'scale-100' : 'scale-[1.03]'
                      )}
                    />
                  </div>
                );
              })}

              <div className="specialty-photo-scrim absolute inset-0 z-20" aria-hidden="true" />

              {/* Top-left subtle index badge */}
              <div className="absolute left-5 top-5 z-30 inline-flex items-center gap-2 rounded-full border border-on-anchor/25 bg-cinema/80 px-3.5 py-1.5 text-xs font-medium text-on-anchor backdrop-blur-md">
                <ActiveIcon className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
                <span className="font-mono text-accent-warm-border tabular-nums">
                  {String(activeIndex + 1).padStart(2, '0')}
                </span>
              </div>

              {/* Bottom Editorial Summary Overlay */}
              <div className="absolute inset-x-0 bottom-0 z-30 p-6 text-on-anchor xl:p-7">
                <h3 className="font-serif text-2xl font-medium leading-tight text-on-anchor">
                  {activeSpecialty.title}
                </h3>
                <p className="mt-2 max-w-[46ch] text-sm leading-relaxed text-on-anchor/90">
                  {activeSpecialty.shortSummary}
                </p>
                <Link
                  href={`/specialties/${activeSpecialty.slug}`}
                  className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-full border border-accent-warm-border/75 bg-canvas px-4 py-2 text-sm font-medium text-cinema transition-colors hover:bg-accent-warm-subtle"
                >
                  <span>{learnMoreLabel}</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </EditorialReveal>
      </div>

      {/* Mobile & Tablet: Rich Photo-Header Cards */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:hidden">
        {specialties.map((item, index) => {
          const Icon = SPECIALTY_ICONS[item.iconKey] ?? Stethoscope;
          const num = String(index + 1).padStart(2, '0');
          return (
            <Link
              key={item.id}
              href={`/specialties/${item.slug}`}
              className="group flex flex-col overflow-hidden rounded-2xl border border-hairline bg-surface-elevated transition-all duration-200 hover:-translate-y-0.5 hover:border-accent-warm-border hover:shadow-[0_14px_32px_-16px_rgba(9,34,53,0.16)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-surface-backdrop">
                <Image
                  src={resolveSpecialtyPhoto(item, index)}
                  alt={item.title}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <div className="photo-editorial-scrim absolute inset-0" aria-hidden="true" />
                <div className="absolute bottom-3 left-3.5 inline-flex items-center gap-2 rounded-full border border-on-anchor/25 bg-cinema/82 px-2.5 py-1 text-xs font-medium text-on-anchor backdrop-blur-sm">
                  <Icon className="h-3.5 w-3.5 text-accent-warm" aria-hidden="true" />
                  <span className="font-mono text-accent-warm-border tabular-nums">{num}</span>
                </div>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <div className="space-y-2">
                  <h3 className="font-serif text-xl font-medium text-ink transition-colors group-hover:text-primary">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-secondary">{item.shortSummary}</p>
                </div>
                <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary">
                  <span>{learnMoreLabel}</span>
                  <ArrowRight
                    className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </span>
              </div>
            </Link>
          );
        })}
      </div>
    </>
  );
}
