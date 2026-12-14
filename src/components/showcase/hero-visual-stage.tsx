'use client';

import Image from 'next/image';
import { EditorialReveal } from '@/components/motion/editorial-reveal';

interface HeroVisualStageProps {
  portraitSrc: string | null;
  portraitAlt: string;
}

export function HeroVisualStage({ portraitSrc, portraitAlt }: HeroVisualStageProps) {
  return (
    <EditorialReveal
      direction="fromBottom"
      immediate
      duration={0.6}
      distance={14}
      className="mx-auto w-full max-w-[300px] px-2 pb-2 sm:max-w-[336px] lg:ml-auto lg:mr-0 lg:max-w-[320px] xl:max-w-[376px]"
    >
      <div className="group relative transition-transform duration-500 ease-out hover:-translate-y-1">
        {/* Offset champagne architectural hairline silhouette */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-2.5 translate-y-2.5 rounded-tl-[3.1rem] rounded-br-[3.1rem] rounded-tr-xl rounded-bl-xl border border-accent-warm/50 transition-[transform,border-color] duration-700 ease-out group-hover:translate-x-3 group-hover:translate-y-3 group-hover:border-accent-warm/85"
        />

        {/* Sculpted luxury smoked-glass architectural frame */}
        <div className="hero-portrait-frame relative rounded-tl-[3rem] rounded-br-[3rem] rounded-tr-xl rounded-bl-xl p-2 transition-colors duration-500 group-hover:border-accent-warm/60 sm:p-2.5">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-tl-[2.45rem] rounded-br-[2.45rem] rounded-tr-md rounded-bl-md bg-primary-active lg:aspect-auto lg:h-[clamp(278px,46vh,390px)] xl:h-[clamp(320px,50vh,452px)]">
            {portraitSrc ? (
              <Image
                src={portraitSrc}
                alt={portraitAlt}
                fill
                priority
                loading="eager"
                fetchPriority="high"
                sizes="(max-width: 640px) 300px, (max-width: 1280px) 336px, 380px"
                className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-8 text-center">
                <span className="font-serif text-xl text-on-anchor-muted">{portraitAlt}</span>
              </div>
            )}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-tl-[2.45rem] rounded-br-[2.45rem] rounded-tr-md rounded-bl-md ring-1 ring-inset ring-white/15"
            />
          </div>
        </div>
      </div>
    </EditorialReveal>
  );
}
