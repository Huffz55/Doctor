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
      className="mx-auto w-full max-w-[310px] sm:max-w-[340px] lg:ml-auto lg:mr-0 lg:max-w-[320px] xl:max-w-[360px]"
    >
      <div className="rounded-sm border border-on-anchor/25 bg-cinema/45 p-2 shadow-[0_28px_64px_-24px_rgba(4,16,26,0.62)] backdrop-blur-xs sm:p-2.5">
        <div className="relative aspect-[4/5] w-full overflow-hidden rounded-sm bg-primary-active lg:aspect-auto lg:h-[clamp(290px,49vh,400px)] xl:h-[clamp(320px,50vh,445px)]">
          {portraitSrc ? (
            <Image
              src={portraitSrc}
              alt={`${doctorName} — ${doctorTitle}`}
              fill
              priority
              loading="eager"
              fetchPriority="high"
              sizes="(max-width: 640px) 320px, (max-width: 1280px) 340px, 360px"
              className="object-cover object-top transition-transform duration-700 ease-out hover:scale-[1.02]"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-8 text-center">
              <span className="font-serif text-2xl text-on-anchor-muted">{doctorName}</span>
            </div>
          )}
        </div>
      </div>
    </EditorialReveal>
  );
}
