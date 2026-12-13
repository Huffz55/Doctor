'use client';

import Image from 'next/image';
import { EditorialReveal } from '@/components/motion/editorial-reveal';

interface HeroVisualStageProps {
  portraitSrc: string | null;
  doctorName: string;
  doctorTitle: string;
}

export function HeroVisualStage({ portraitSrc, doctorName, doctorTitle }: HeroVisualStageProps) {
  return (
    <EditorialReveal
      direction="fromBottom"
      immediate
      duration={0.55}
      distance={12}
      className="mx-auto w-full max-w-[316px] px-2 pb-2 sm:max-w-[348px] lg:ml-auto lg:mr-0 lg:max-w-[328px] xl:max-w-[368px]"
    >
      <div className="group relative">
        {/* Delicate offset antique-gold architectural hairline accent */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 translate-x-2 translate-y-2 rounded-tl-[2.6rem] rounded-br-[2.6rem] rounded-tr-lg rounded-bl-lg border border-accent-warm/40 transition-[transform,border-color] duration-700 ease-out group-hover:translate-x-2.5 group-hover:translate-y-2.5 group-hover:border-accent-warm/75"
        />

        {/* Sculpted organic portrait frame */}
        <div className="relative rounded-tl-[2.5rem] rounded-br-[2.5rem] rounded-tr-md rounded-bl-md border border-on-anchor/25 bg-cinema/50 p-2 shadow-[0_28px_64px_-24px_rgba(4,16,26,0.62)] backdrop-blur-xs transition-colors duration-500 group-hover:border-accent-warm/55 sm:p-2.5">
          <div className="relative aspect-[4/5] w-full overflow-hidden rounded-tl-[2.05rem] rounded-br-[2.05rem] rounded-tr-sm rounded-bl-sm bg-primary-active lg:aspect-auto lg:h-[clamp(290px,49vh,400px)] xl:h-[clamp(320px,50vh,445px)]">
            {portraitSrc ? (
              <Image
                src={portraitSrc}
                alt={`${doctorName} — ${doctorTitle}`}
                fill
                priority
                loading="eager"
                fetchPriority="high"
                sizes="(max-width: 640px) 320px, (max-width: 1280px) 340px, 360px"
                className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-[1.03]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center p-8 text-center">
                <span className="font-serif text-2xl text-on-anchor-muted">{doctorName}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </EditorialReveal>
  );
}
