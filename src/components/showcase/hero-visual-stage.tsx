'use client';

import Image from 'next/image';
import { Clock } from 'lucide-react';
import { EditorialParallaxFrame, EditorialReveal } from '@/components/motion/editorial-reveal';

interface HeroVisualStageProps {
  portraitSrc: string | null;
  doctorName: string;
  doctorTitle: string;
  weekdayHours: string;
  hoursBadge: string;
  stampText: string;
  dermoscopyCardAlt: string;
  clinicCardAlt: string;
}

export function HeroVisualStage({
  portraitSrc,
  doctorName,
  doctorTitle,
  weekdayHours,
  hoursBadge,
  stampText,
  dermoscopyCardAlt,
  clinicCardAlt,
}: HeroVisualStageProps) {
  return (
    <div className="relative mx-auto w-full max-w-[440px] sm:max-w-[500px] lg:ml-auto lg:mr-0 lg:max-w-[540px]">
      {/* Architectural warm-ivory offset backdrop behind the doctor canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-x-3 -bottom-3 top-6 hidden rounded-2xl border border-accent-warm-border/70 bg-surface-subtle sm:block lg:-right-4 lg:left-10"
      />

      {/* Primary Doctor Visual Anchor — MUST remain first <img> inside <main> with object-cover object-top */}
      <EditorialReveal
        direction="fromRight"
        immediate
        duration={0.75}
        distance={22}
        className="relative z-10 sm:ml-10 lg:ml-14"
      >
        <div className="relative aspect-[4/5] max-h-[380px] w-full overflow-hidden rounded-2xl border border-accent-warm-border/80 bg-surface-backdrop shadow-[0_24px_56px_-20px_rgba(8,34,54,0.22)] sm:max-h-[420px] lg:h-[clamp(330px,calc(100svh-14.5rem),450px)] lg:max-h-[450px] xl:h-[clamp(360px,calc(100svh-13.5rem),500px)] xl:max-h-[500px]">
          {portraitSrc ? (
            <Image
              src={portraitSrc}
              alt={`${doctorName} — ${doctorTitle}`}
              fill
              priority
              sizes="(max-width: 640px) 380px, (max-width: 1024px) 460px, 500px"
              className="object-cover object-top transition-transform duration-700 ease-out hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-8 text-center">
              <span className="font-serif text-2xl text-ink-muted">{doctorName}</span>
            </div>
          )}

          {/* Subtle champagne corner accent frame */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-3 rounded-xl border border-canvas/35"
          />

          {/* Compact mobile hours badge */}
          <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-lg border border-hairline bg-canvas/95 px-3 py-1.5 shadow-[0_8px_20px_-8px_rgba(8,34,54,0.2)] sm:hidden">
            <Clock className="h-3.5 w-3.5 shrink-0 text-accent-warm-ink" aria-hidden="true" />
            <div className="leading-tight">
              <p className="text-[10px] font-medium text-ink-muted">{hoursBadge}</p>
              <p className="font-mono text-xs font-medium text-ink tabular-nums">{weekdayHours}</p>
            </div>
          </div>
        </div>
      </EditorialReveal>

      {/* Cadogan-Style Overlapping Card 1 — Glides in from Left (Dermoscopy Suite) */}
      <EditorialReveal
        direction="fromLeft"
        immediate
        delay={0.18}
        duration={0.8}
        distance={34}
        className="pointer-events-auto absolute left-0 top-6 z-20 hidden w-[144px] sm:block xl:w-[164px]"
      >
        <EditorialParallaxFrame offsetY={12}>
          <div className="overflow-hidden rounded-xl border-2 border-canvas bg-canvas shadow-[0_18px_40px_-14px_rgba(8,34,54,0.26)]">
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-surface-subtle">
              <Image
                src="/images/showcase/dermoscopy-consultation.jpg"
                alt={dermoscopyCardAlt}
                fill
                sizes="164px"
                className="object-cover transition-transform duration-500 hover:scale-[1.03]"
              />
            </div>
          </div>
        </EditorialParallaxFrame>
      </EditorialReveal>

      {/* Cadogan-Style Overlapping Card 2 — Glides in from Right (Clinic Interior + Hours) */}
      <EditorialReveal
        direction="fromRight"
        immediate
        delay={0.28}
        duration={0.8}
        distance={30}
        className="pointer-events-auto absolute -bottom-3 left-2 z-20 hidden w-[212px] sm:block xl:left-4 xl:w-[232px]"
      >
        <EditorialParallaxFrame offsetY={-10}>
          <div className="flex items-center gap-3 rounded-xl border border-accent-warm-border bg-canvas/95 p-2 shadow-[0_18px_40px_-14px_rgba(8,34,54,0.22)]">
            <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-surface-subtle">
              <Image
                src="/images/showcase/clinic-reception.jpg"
                alt={clinicCardAlt}
                fill
                sizes="56px"
                className="object-cover"
              />
            </div>
            <div className="min-w-0 pr-1.5 leading-tight">
              <p className="text-[11px] font-medium text-accent-warm-ink">{hoursBadge}</p>
              <p className="mt-0.5 font-mono text-[13px] font-semibold text-ink tabular-nums">
                {weekdayHours}
              </p>
            </div>
          </div>
        </EditorialParallaxFrame>
      </EditorialReveal>

      {/* Derma Medical–Style Floating Circular Clinic Stamp */}
      <EditorialReveal
        direction="none"
        immediate
        delay={0.34}
        duration={0.7}
        className="pointer-events-none absolute -right-1 -top-4 z-20 hidden sm:block lg:-right-2 lg:-top-5"
      >
        <div
          aria-hidden="true"
          className="relative flex h-[108px] w-[108px] items-center justify-center rounded-full border border-accent-warm-border bg-canvas/95 shadow-[0_14px_34px_-12px_rgba(8,34,54,0.22)] xl:h-[118px] xl:w-[118px]"
        >
          <svg
            viewBox="0 0 120 120"
            className="stamp-rotate-slow h-full w-full p-1.5 text-primary"
            aria-hidden="true"
          >
            <defs>
              <path
                id="clinic-stamp-circle"
                d="M 60, 60 m -44, 0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0"
              />
            </defs>
            <text
              fill="currentColor"
              fontSize="8.3"
              fontWeight="600"
              letterSpacing="1.35"
              className="uppercase"
            >
              <textPath href="#clinic-stamp-circle" startOffset="0%">
                {stampText}
              </textPath>
            </text>
          </svg>
          <div className="absolute flex h-11 w-11 items-center justify-center rounded-full border border-accent-warm/60 bg-accent-warm-subtle">
            <span className="font-serif text-sm font-semibold tracking-tight text-primary">
              21K+
            </span>
          </div>
        </div>
      </EditorialReveal>
    </div>
  );
}
