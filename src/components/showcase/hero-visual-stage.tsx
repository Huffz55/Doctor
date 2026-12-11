'use client';

import Image from 'next/image';
import { Clock } from 'lucide-react';
import { EditorialReveal } from '@/components/motion/editorial-reveal';

interface HeroVisualStageProps {
  portraitSrc: string | null;
  doctorName: string;
  doctorTitle: string;
  doctorStats: string;
  weekdayHours: string;
  hoursBadge: string;
  stampText: string;
}

export function HeroVisualStage({
  portraitSrc,
  doctorName,
  doctorTitle,
  doctorStats,
  weekdayHours,
  hoursBadge,
  stampText,
}: HeroVisualStageProps) {
  return (
    <div className="relative mx-auto w-full max-w-[320px] sm:max-w-[340px] lg:ml-auto lg:mr-0 lg:max-w-[330px] xl:max-w-[372px]">
      {/* Rotating subtle circular clinic stamp — delicately anchored to top-right */}
      <EditorialReveal
        direction="none"
        immediate
        delay={0.34}
        duration={0.7}
        className="pointer-events-none absolute -right-2 -top-4 z-20 hidden sm:block xl:-right-4 xl:-top-5"
      >
        <div
          aria-hidden="true"
          className="relative flex h-[92px] w-[92px] items-center justify-center rounded-full border border-accent-warm/45 bg-cinema/88 text-on-anchor shadow-[0_18px_38px_-14px_rgba(0,0,0,0.45)] backdrop-blur-md xl:h-[104px] xl:w-[104px]"
        >
          <svg
            viewBox="0 0 120 120"
            className="stamp-rotate-slow h-full w-full p-1.5 text-accent-warm-border"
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
          <div className="absolute flex h-10 w-10 items-center justify-center rounded-full border border-accent-warm/50 bg-accent-warm/15">
            <span className="font-serif text-xs font-semibold tracking-tight text-accent-warm-border">
              21K+
            </span>
          </div>
        </div>
      </EditorialReveal>

      {/* Floating Editorial Doctor Presence Card — Primary <img> inside <main> with object-cover object-top */}
      <EditorialReveal
        direction="fromRight"
        immediate
        delay={0}
        duration={0.45}
        distance={16}
        className="relative z-10"
      >
        <div className="overflow-hidden rounded-2xl border border-on-anchor/18 bg-cinema/52 p-2 shadow-[0_32px_72px_-22px_rgba(4,16,26,0.68)] backdrop-blur-md sm:p-2.5">
          <div className="relative aspect-[4/4.35] max-h-[300px] w-full overflow-hidden rounded-xl border border-on-anchor/14 bg-primary-active lg:h-[clamp(220px,38vh,300px)] lg:max-h-[310px] xl:h-[clamp(270px,41vh,360px)] xl:max-h-[360px]">
            {portraitSrc ? (
              <Image
                src={portraitSrc}
                alt={`${doctorName} — ${doctorTitle}`}
                fill
                priority
                sizes="(max-width: 640px) 340px, (max-width: 1280px) 360px, 390px"
                className="object-cover object-top transition-transform duration-700 ease-out hover:scale-[1.02]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-8 text-center">
                <span className="font-serif text-2xl text-on-anchor-muted">{doctorName}</span>
              </div>
            )}

            {/* Delicate champagne inner hairline */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-2.5 rounded-lg border border-on-anchor/20"
            />
          </div>

          {/* Refined editorial nameplate */}
          <div className="space-y-1.5 px-2 pb-1 pt-2.5 text-on-anchor">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-serif text-[0.92rem] font-medium leading-snug text-on-anchor sm:text-[0.98rem]">
                  {doctorTitle}
                </p>
                <p className="mt-0.5 text-xs font-medium tracking-[0.02em] text-accent-warm-border">
                  {doctorStats}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-on-anchor/14 pt-2 text-xs">
              <span className="inline-flex items-center gap-1.5 text-on-anchor-muted">
                <Clock className="h-3.5 w-3.5 shrink-0 text-accent-warm" aria-hidden="true" />
                <span>{hoursBadge}</span>
              </span>
              <span className="font-mono font-medium text-on-anchor tabular-nums">
                {weekdayHours}
              </span>
            </div>
          </div>
        </div>
      </EditorialReveal>
    </div>
  );
}
